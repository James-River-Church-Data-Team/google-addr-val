import express from "express";
import val from "express-validator";
import { backOff } from "exponential-backoff";
import LRUMap_module from "lru_map";
import { retryPolicy } from "./common.js";
import {
	ResFromGoogle as ResFromGoogleFull,
	validateResFromGoogle,
} from "./schema/index.js";
import {
	ALLOW_ORIGIN,
	ALLOWED_IPS,
	CACHE_COUNT,
	ENABLE_METRICS,
	GOOGLE_MAPS_KEY,
	PORT,
} from "./env.js";

const { LRUMap } = LRUMap_module;

const MINUTE = 60 * 1_000;

type ResFromGoogle = {
	result: Pick<
		ResFromGoogleFull["result"],
		"address" | "metadata" | "uspsData" | "verdict"
	>;
};

const app = express();
const cache = new LRUMap<string, ResFromGoogle>(CACHE_COUNT);

const mapsHits: Date[] = [];

const apiURL = `https://addressvalidation.googleapis.com/v1:validateAddress?key=${GOOGLE_MAPS_KEY}`;

interface AddressQuery {
	addressLine: string;
	city: string;
	state: string;
	zip?: string;
	country?: string;
}


function cap(arr: any[], now: Date): void {
	// Remove hits older than one hour
	while (
		mapsHits.length > 0 &&
		now.getTime() - mapsHits[0].getTime() > MINUTE * 60
	) {
		mapsHits.shift();
	}
}


app.get(
	"/",
	// Firewall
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
	(_, res, next) => {
		res.header("Access-Control-Allow-Origin", ALLOW_ORIGIN);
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

	async (req, res) => {
		// Serialize query for our own purposes
		const query = req.query as AddressQuery;
		const queryString = JSON.stringify({
			streetAddress: query.addressLine,
			city: query.city,
			state: query.state,
		});

		// Short-circuit from cache
		const cachedResponse = cache.get(queryString);
		if (cachedResponse !== undefined) {
			console.log(" ** Cache hit:");
			console.debug(cachedResponse);
			res.json(cachedResponse);
			console.log(" ** ✔ Resent cached response");
			return;
		}
		console.log(" ** Cache miss; requesting from Google Maps");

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

		// Parse the response from Google Maps
		const mapsBodyFull = await mapsRes.json();
		console.debug(mapsBodyFull);

		// Make sure the Google Maps response looks as we expect
		const isValid = validateResFromGoogle(mapsBodyFull);
		if (!isValid) {
			console.error(" ** Unrecognized response from Google Maps");
			console.debug(validateResFromGoogle.errors);
			res.sendStatus(502); // Bad Gateway
			return;
		}

		// Pick only the parts of the (kind of big) response that the client is
		// going to need
		// TODO: that
		const mapsBody: ResFromGoogle = {
			result: {
				address: mapsBodyFull.result.address,
				metadata: mapsBodyFull.result.metadata,
				uspsData: mapsBodyFull.result.uspsData,
				verdict: mapsBodyFull.result.verdict,
			},
		};
		console.debug(mapsBody);

		// Cache the Google Maps response if 2xx or 400
		if (
			(mapsRes.status >= 200 && mapsRes.status < 300) ||
			// If an address is invalid, it's not going to become valid in
			// two hours
			mapsRes.status === 400
		) {
			cache.set(queryString, mapsBody);
			console.log(" ** Stored to cache");
		} else {
			console.log(" ** Response was not 2xx or 400; not caching");
		}

		// Respond back to the user with Google Maps's response
		res.json(mapsBody);
		console.log(" ** ✔ Sent response");

		// Metrics logging
		const now = new Date();
		mapsHits.push(now);
		cap(mapsHits, now);
	},
);

if (ENABLE_METRICS) {
	setInterval(() => {
		cap(mapsHits, new Date());
		console.log(`Google Maps requests per hour: ${mapsHits.length}`);
	}, MINUTE * 15);
}

app.listen(PORT, "0.0.0.0", () => console.log(`Listening on port ${PORT}`));
