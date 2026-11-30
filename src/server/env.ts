import { Override } from "../types.js";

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

const errors: (Error | unknown)[] = [];

function parseStringOrStringArrayEnvVar(
	name: string,
	required: boolean,
): string[] | null {
	if (process.env[name] === undefined) {
		if (required) {
			errors.push(new Error(`Missing env var ${name}`));
			return null;
		} else {
			return [];
		}
	}
	let data: unknown;
	try {
		data = JSON.parse(process.env[name]);
	} catch (err) {
		errors.push(err);
		return null;
	}
	if (typeof data !== "object" || data === null) {
		errors.push(
			new Error(
				`Env var ${name} must be a string or an array of strings`,
			),
		);
		return null;
	}
	const array = data instanceof Array ? data : [data];
	for (const el of array) {
		if (typeof el !== "string") {
			errors.push(
				new Error(
					`Env var ${name} must be a string or an array of strings`,
				),
			);
			return null;
		}
	}
	return array;
}

export const ALLOWED_IPS = parseStringOrStringArrayEnvVar(
	"ALLOWED_IPS",
	false,
)!;
export const ALLOWED_ORIGINS = parseStringOrStringArrayEnvVar(
	"ALLOWED_ORIGINS",
	true,
)!;

export const GOOGLE_MAPS_KEY = process.env.GOOGLE_MAPS_KEY!;
if (GOOGLE_MAPS_KEY === undefined) {
	errors.push(new Error("Missing env var GOOGLE_MAPS_KEY"));
}

export const CACHE_DIR = process.env.CACHE_DIR!;
if (CACHE_DIR === undefined) {
	errors.push(new Error("Missing env var CACHE_PATH"));
}

export const OVERRIDES: Override[] = await (async () => {
	try {
		// @ts-expect-error what if i dont WANT to create a declaration file and its fine
		const { OVERRIDES } = await import("../../overrides.js");
		return OVERRIDES;
	} catch (err) {
		if (
			err instanceof Error &&
			"code" in err &&
			err.code === "ERR_MODULE_NOT_FOUND"
		) {
			return [];
		} else {
			return errors.push(err);
		}
	}
})();

if (errors.length > 0) {
	const up = new AggregateError(errors);
	for (const err of errors) console.error(err);
	throw up;
}
