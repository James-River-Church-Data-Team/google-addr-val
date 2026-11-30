import type { Request } from "express";
import {
	AddressQuery,
	ResToClient,
	ValidateAddressResponse,
} from "../types.js";

import util from "node:util";
import express from "express";
import val from "express-validator";
import { backOff } from "exponential-backoff";
import cacache from "cacache";
import {
	ALLOWED_ORIGINS,
	ALLOWED_IPS,
	CACHE_COUNT,
	ENABLE_METRICS,
	GOOGLE_MAPS_KEY,
	PORT,
	CACHE_DIR,
} from "./env.js";
// @ts-expect-error what if i dont WANT to create a declaration file and its fine
import { OVERRIDES } from "../../overrides.js";

const MINUTE = 60 * 1_000;

const app = express();

const mapsHits: Date[] = [];

const apiURL =
	"https://addressvalidation.googleapis.com/" +
	`v1:validateAddress?key=${GOOGLE_MAPS_KEY}`;

// Terrible thing
export type ExpressRequest = Request<
	Record<string, any> | undefined,
	ResToClient,
	any,
	Record<string, any> | undefined
>;

export class ShouldRetry extends Error {}

export function retryPolicy(req: ExpressRequest) {
	return (err: unknown) => !req.closed && err instanceof ShouldRetry;
}

function cap(arr: Date[], now: Date): void {
	// Remove hits older than one hour
	while (arr.length > 0 && now.getTime() - arr[0].getTime() > MINUTE * 60) {
		arr.shift();
	}
}

app.get(
	"/",
	// Firewall
	// Doing it this way cheapens how much infrastructure we need on a platform
	// like render, but really the box should handle this and not the individual
	// programs. If we move to a VPS or we self-host, just configure ufw
	(req, _, next) => {
		console.log(`Request from ${req.socket.remoteAddress}`);
		if (
			req.socket.remoteAddress === undefined ||
			(ALLOWED_IPS.length > 0 &&
				!ALLOWED_IPS.includes(req.socket.remoteAddress))
		) {
			console.log(" ** Rejected");
			return;
		}
		next();
	},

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

	// Set CORS headers
	(req, res, next) => {
		if (
			req.headers.origin !== undefined &&
			ALLOWED_ORIGINS.includes(req.headers.origin)
		) {
			res.header("Access-Control-Allow-Origin", req.headers.origin);
		}
		res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
		// I *believe* we just need the default allowlist
		// res.header("Access-Control-Allow-Headers", "*");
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
		const query = req.query as AddressQuery;
		const queryString = JSON.stringify({
			streetAddress: query.addressLine,
			city: query.city,
			state: query.state,
		});

		// Short-circuit from cache
		try {
			const cachedResponse = JSON.parse(
				(await cacache.get(CACHE_DIR, queryString)).data.toString(),
			);
			res.json(cachedResponse);
			console.log(" ** Cache hit:");
			console.debug(cachedResponse);
			console.log(" ** ✔ Resent cached response");
			return; // no next()
		} catch (err) {
			if (
				err instanceof SyntaxError ||
				(typeof err === "object" &&
					err !== null &&
					"code" in err &&
					err.code === "ENOENT")
			) {
				console.log(" ** Cache miss; requesting from Google Maps");
			} else {
				throw err;
			}
		}

		// Forward the request to Google Maps
		const mapsRes = await backOff(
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
					throw new Error(" ** Google Maps: Received Unauthorized");
				}
				return response;
			},
			{ retry: retryPolicy(req) },
		);

		// Parse the response from Google Maps.
		// And we're going to trust Google here to give us the data structure
		// the documentation says they will
		const mapsBodyFull = (await mapsRes.json()) as ValidateAddressResponse;
		// console.debug(mapsBodyFull);

		// Pick only the parts of the (kind of big) response that the client is
		// going to need
		// TODO: that
		const mapsBody: ResToClient = {
			address: mapsBodyFull.result.address,
			metadata: mapsBodyFull.result.metadata,
			uspsData: mapsBodyFull.result.uspsData,
			verdict: mapsBodyFull.result.verdict,
		};
		console.debug(mapsBody);

		// Respond back to the user with Google Maps's response
		res.json(mapsBody);
		console.log(" ** ✔ Sent response");

		// Cache the Google Maps response if 2xx or 400
		if (
			(mapsRes.status >= 200 && mapsRes.status < 300) ||
			// If an address is invalid, it's not going to become valid in
			// two hours
			mapsRes.status === 400
		) {
			cacache.put(CACHE_DIR, queryString, JSON.stringify(mapsBody));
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

app.listen(PORT, "0.0.0.0", () => console.log(`Listening on port ${PORT}`));
