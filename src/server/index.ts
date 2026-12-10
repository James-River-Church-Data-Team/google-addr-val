import type { Request } from "express";
import type {
	AddressQuery,
	ResToClient,
} from "../types.js";
import { ValidateAddressResponseSchema } from "../types.js";

import util from "node:util";
import express from "express";
import val from "express-validator";
import * as ebo from "exponential-backoff";
import { SqliteCache } from "cache-sqlite-lru-ttl";
import cors from "cors";

import {
	ALLOWED_ORIGINS,
	ALLOWED_IPS,
	CACHE_COUNT,
	CACHE_PATH,
	CACHE_TTL,
	ENABLE_METRICS,
	GOOGLE_MAPS_KEY,
	PORT,
} from "./env.js";
// @ts-expect-error what if i dont WANT to create a declaration file and its fine
import { OVERRIDES } from "../../overrides.js";

const MINUTE = 60 * 1_000;

const app = express();

const mapsHits: Date[] = [];
const inFlightRequests = new Map<string, Promise<Response>>();
const cache = new SqliteCache<ResToClient | number>({
	database: CACHE_PATH,
	maxItems: CACHE_COUNT,
	defaultTtlMs: CACHE_TTL,
	compress: true,
});

const apiURL =
	"https://addressvalidation.googleapis.com/" +
	`v1:validateAddress?key=${GOOGLE_MAPS_KEY}`;

export type IncomingRequest = Request<
	unknown,
	ResToClient,
	AddressQuery,
	unknown
>;

export class ShouldRetry extends Error {}

export function retryPolicy(req: IncomingRequest) {
	return (err: unknown) => !req.closed && err instanceof ShouldRetry;
}

function cap(arr: Date[], now: Date): void {
	// Remove hits older than one hour
	while (arr.length > 0 && now.getTime() - arr[0].getTime() > 60 * MINUTE) {
		arr.shift();
	}
}

// Promise Coalescing:
// Let concurrent handler instances share the same call to the Maps API
// https://share.google/aimode/5ZLmBB9mlL2XJwITY
// Call the action if it isn't in the record, store its Promise in the record.
// If the same query is already in the record, skip running the action again
// and return the Promise from the first time.
// Result: there will only ever be one instance of the action for a given key
// in flight at once. Requests deduplicated
async function coalesce(
	cacheKey: string,
	action: () => Promise<Response>,
): Promise<Response> {
	const existingPromise = inFlightRequests.get(cacheKey);
	if (existingPromise !== undefined) return existingPromise;
	const wrappedPromise = (async () => {
		try {
			return await action();
		} finally {
			inFlightRequests.delete(cacheKey);
		}
	})();
	inFlightRequests.set(cacheKey, wrappedPromise);
	return wrappedPromise;
}


app.use(
	// Firewall
	// Doing it this way cheapens how much infrastructure we need on a platform
	// like render, but really the box should handle this and not the individual
	// programs. If we move to a VPS or we self-host, just configure ufw
	(req, res, next) => {
		console.log(`Request from ${req.socket.remoteAddress}`);
		if (
			req.socket.remoteAddress === undefined ||
			(ALLOWED_IPS.length > 0 &&
				!ALLOWED_IPS.includes(req.socket.remoteAddress))
		) {
			console.log(" ** Rejected");
			res.destroy();
			return;
		}
		next();
	},

	// Set CORS headers
	cors({
		origin: ALLOWED_ORIGINS,
		methods: "GET,OPTIONS",
	}),
);

app.get(
	"/",
	// Logging that needs to be done even on invalid queries
	(req, _, next) => {
		if (req.query === undefined || Object.keys(req.query).length > 0) {
			console.log(" ** Query:");
			console.log(req.query);
		} else {
			console.log(" ** Query: [empty]");
		}
		next();
	},

	// Validate query params
	val.query("addressLine").notEmpty(),
	val.query("city").notEmpty(),
	val.query("state").notEmpty(),
	(req, res, next) => {
		const err = val.validationResult(req);
		if (!err.isEmpty()) {
			console.log(" ** Invalid query");
			res.status(400).json(err.mapped());
			return;
		}
		next();
	},

	// Query-Response overrides for when Google Maps is wrong
	(req, res, next) => {
		for (const override of OVERRIDES) {
			if (
				util.isDeepStrictEqual(req.query, override.query, {
					skipPrototype: true,
				})
			) {
				res.json(override.response);
				console.log(" ** Override hit:");
				console.debug(override.response);
				console.log(" ** ✔ Sent overridden response");
				return; // override found and applied; end here
			}
		}
		next(); // no override for this query; move on
	},

	async (req, res, next) => {
		// Serialize query for our own purposes
		const query = req.query as AddressQuery; // fine because it's validated
		const queryString = JSON.stringify({
			streetAddress: query.addressLine,
			city: query.city,
			state: query.state,
		});

		// Short-circuit from cache
		const cachedResponse = await cache.get(queryString);
		if (cachedResponse !== undefined) {
			if (typeof cachedResponse === "number") {
				res.sendStatus(cachedResponse);
			} else {
				res.json(cachedResponse);
			}
			console.log(" ** Cache hit:");
			console.debug(cachedResponse);
			console.log(" ** ✔ Resent cached response");
			return; // no next()
		}
		console.log(" ** Cache miss; requesting from Google Maps");

		// Forward the request to Google Maps.
		// - Promise-Coalesced for efficiency on the Maps API
		// - Wrapped in a retry policy for stability
		const mapsRes = await coalesce(queryString, () =>
			ebo.backOff(
				async () => {
					const addressLines = [
						query.addressLine,
						query.city,
						query.state,
					];
					if (query.zip !== undefined) addressLines.push(query.zip);
					const response = await fetch(apiURL, {
						method: "POST",
						body: JSON.stringify({
							address: {
								regionCode: query.country ?? "US",
								addressLines: addressLines,
							},
						}),
					});
					if (response.status === 401) {
						// Unauthorized
						throw new Error(
							" ** Google Maps: Received Unauthorized. " +
								"Token still valid?",
						);
					}
					return response;
				},
				{ retry: retryPolicy(req) },
			),
		);

		// Parse the response from Google Maps.
		// We used to trust Google here to give us the data structure the
		// documentation says it will, but then things started coming in
		// undefined that really shouldn't have been, and so now we verify it
		const validation = ValidateAddressResponseSchema.safeParse(
			await mapsRes.json(),
		);
		let mapsBody: ResToClient | number;
		if (validation.success) {
			const mapsBodyFull = validation.data;
			// Pick only the parts of the (kind of big) response that the client
			// is going to need
			// TODO: that
			mapsBody = {
				address: mapsBodyFull.result.address,
				metadata: mapsBodyFull.result.metadata,
				uspsData: mapsBodyFull.result.uspsData,
				verdict: mapsBodyFull.result.verdict,
			} satisfies ResToClient;
			console.debug(mapsBody);

			// Respond back to the user with Google Maps's response
			res.json(mapsBody);
			console.log(" ** ✔ Sent response");
		} else {
			console.error(" ** Google Maps returned an invalid response");
			mapsBody = 502;
			res.sendStatus(mapsBody);
		}

		// Cache the Google Maps response if 2xx or 400
		if (
			(mapsRes.status >= 200 && mapsRes.status < 300) ||
			// If an address is invalid, it's not going to become valid in
			// two hours
			mapsRes.status === 400
		) {
			await cache.set(queryString, mapsBody);
			console.log(" ** Stored to cache");
		} else {
			console.log(" ** Response was not 2xx or 400; not caching");
		}

		next();
	},

	// Log rate of Google Maps requests
	(_, __, next) => {
		const now = new Date();
		mapsHits.push(now);
		cap(mapsHits, now);
		next();
	},
);

if (ENABLE_METRICS) {
	setInterval(() => {
		cap(mapsHits, new Date());
		console.log(`Google Maps requests per hour: ${mapsHits.length}`);
	}, 15 * MINUTE);
}

if (OVERRIDES.length > 0) {
	console.log(`Overrides file found: ${OVERRIDES.length} entries`);
}

async function onExit() {
	await cache.close();
	process.exit(0);
}
process.on("SIGINT", onExit);
process.on("SIGTERM", onExit);
app.listen(PORT, "0.0.0.0", () => console.log(`Listening on port ${PORT}`));
