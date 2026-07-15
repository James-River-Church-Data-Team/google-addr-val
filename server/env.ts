export const PORT =
	process.env.PORT !== undefined ? parseInt(process.env.PORT) : 10_000;

const avgResSize = 4_000; // 4KB
const cacheSize = 50_000_000; // 50MB
export const CACHE_COUNT =
	process.env.CACHE_COUNT !== undefined
		? parseInt(process.env.CACHE_COUNT)
		: Math.round(cacheSize / avgResSize);

export const ENABLE_METRICS =
	process.env.ENABLE_METRICS !== undefined
		? Boolean(process.env.ENABLE_METRICS)
		: false;

const errors: Error[] = [];
export const ALLOWED_IPS: string[] = (() => {
	if (process.env.ALLOWED_IPS === undefined) return [];
	let arr: unknown;
	try {
		arr = JSON.parse(process.env.ALLOWED_IPS);
	} catch (err) {
		if (err instanceof Error) {
			errors.push(err);
		} else if (typeof err === "string") {
			errors.push(new Error(err));
		} else {
			errors.push(
				new Error(
					"Env var ALLOWED_IPS: JSON.parse() catastrophic failure"
				),
			);
		}
		return [];
	}
	if (!(arr instanceof Array)) {
		errors.push(
			new Error("Env var ALLOWED_IPS must be a JSON array of strings"),
		);
		return [];
	}
	for (let i = 0; i < arr.length; i++) {
		if (typeof arr[i] !== "string") {
			errors.push(
				new Error(
					`Env var ALLOWED_IPS: entry at index ${i} is not a string`
				),
			);
		}
	}
	return arr;
})();

if (process.env.GOOGLE_MAPS_KEY === undefined || process.env.GOOGLE_MAPS_KEY.length === 0) {
	errors.push(new Error("Missing env var GOOGLE_MAPS_KEY"));
}

if (process.env.ALLOW_ORIGIN === undefined) {
	errors.push(new Error("Missing env var ALLOW_ORIGIN"));
}

if (errors.length > 0) {
	const up = new AggregateError(errors);
	for (const err of errors) console.error(err);
	throw up;
}

export const GOOGLE_MAPS_KEY = process.env.GOOGLE_MAPS_KEY!;
export const ALLOW_ORIGIN = process.env.ALLOW_ORIGIN!;
