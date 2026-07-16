// ==UserScript==
// @name         Google Maps Address Validation - Common
// @namespace    https://github.com/nate-kean/
// @version      2026.5.21
// @description  Library used between the Add/Edit page and the View page.
// @author       Nate Kean
// @match        https://jamesriver.fellowshiponego.com/members/add*
// @match        https://jamesriver.fellowshiponego.com/members/edit/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=fellowshiponego.com
// @grant        none
// @license      MIT
// ==/UserScript==

// @ts-check


const DEBUG_STRICT_VERDICTS = true;
const DEBUG_ENABLE_CACHE = false;


document.head.insertAdjacentHTML("beforeend", `
	<style id="jrc-address-validator-css">
		.address-panel > .panel-heading {
			background-color: unset !important;

			& > .panel-title {
				padding-right: 50px;
				display: flex;
				justify-content: space-between;
			}
		}

		.address-panel > .panel-heading:has(.panel-title) {
			width: 50% !important;
		}

		button.jrc-address-validation-indicator {
			float: right;
			width:  32px;
			height: 32px;
			text-align: center;
			padding: 0;
			border: none;
			margin-top: -4px;

			& > i {
				margin-top: 3px;
				font-size: 16px;
				font-weight: 600;
			}

			& > i.fa-check {
				color: #00c853;
			}
			& > i.fa-exclamation {
				color: #ff8f00;
				background-color: hsla(0, 0%, 100%, .1);
				border-radius: 6px;
				transition: background-color 100ms;
			}
			& > i.fa-times {
				color: #c84040;
				/* This icon is just smaller than the others for some reason */
				font-size: 20px;
			}
		}

		.address-2-header > .jrc-address-validation-indicator {
			margin-right: 20px;
		}

		#addresslabel1_chosen {
			scroll-margin-top: 104px;
		}

		body > .tooltip > .tooltip-inner {
			max-width: 260px !important;
		}
	</style>
`);


/**
 * @typedef {Object} Address
 * @property {string} addressLine
 * @property {string} city
 * @property {string} state
 * @property {string} zip
 * @property {string} country
 */



/**
 * @typedef {{
 * 		code: typeof Validator.Code.MATCH;
 * 		address: Address;
 * 	}
 * 	| {
 * 		code: typeof Validator.Code.CORRECTION;
 * 		addrHTML: string;
 * 		note: string | null;  // non-empty
 * 		correctionCount: number;  // non-zero
 * 		address: Address;
 * 	}
 * 	| {
 * 		code: typeof Validator.Code.WARNING;
 * 		note: string;  // non-empty
 * 	}
 * 	| { code: typeof Validator.Code.NOT_FOUND }
 * 	| { code: typeof Validator.Code.FOREIGN }
 * 	| {
 * 		code: typeof Validator.Code.VAL_ERROR;
 * 		note: string;  // non-empty
 * 	}
 * 	| {
 * 		code: typeof Validator.Code.PROG_ERROR;
 * 		note: string;  // non-empty
 * 	}
 * 	| { code: typeof Validator.Code.LOADING }
 * 	| { code: typeof Validator.Code.EMPTY }
 * 	| {
 * 		code: typeof Validator.Code.NOT_IMPL;
 * 		note: string;  // non-empty
 * 	}
 *  | {
 * 		code: typeof Validator.Code.CHECK_FAILED;
 * 		note: string;  // non-empty
 * }
 * 	| { code: typeof Validator.Code.MARKED_INVALID }
 * 	| { code: typeof Validator.Code.RATE_LIMITED }} ValResult
 */


/**
 * @typedef {{
 * 		code: typeof Validator.ValidateCode.SUCCESS;
 * 		result: ValResult;
 * } | {
 * 		code: typeof Validator.ValidateCode.CANCELLED;
 * }} ValResultResult
 */


/**
 * @param {number} ms
 * @returns {Promise<void>}
 */
function delay(ms) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}


/**
 * @param {string} str
 * @returns {string}
 */
function toTitleCase(str) {
	str = str
		.replace(/\w\S*/g, text => {
			return text.charAt(0).toUpperCase()
				+ text.substring(1).toLowerCase();
		})
		// Special case for repeated letters: e.g.,
		// "CC" remains all caps
		.replace(/\b(.)\1+\b/gi, text => text.toUpperCase())
		// Other acronyms we know about:
		// - "PO" Box
		// - "PMB" -- Private Mail Box
		// - "US" as in "US Highway 160"
		// - Diagonal cardinal directions
		.replace(
			/\b((PO)|(PMB)|(US)|(NW)|(NE)|(SW)|(SE))\b/gi,
			text => text.toUpperCase()
		)
		// Any word with a number in it is probably a code that should be
		// all caps: e.g., "123B"
		.replace(/\b\w*?\d+\w*?\b/gi, text => text.toUpperCase())
		// Except for ordinal numerals, which still need to go "1st, 2nd, 3rd"
		.replace(/\b\d+(?:st|nd|rd|th)\b/gi, text => text.toLowerCase())
		// Special case for McNames
		.replace(/\bmc\w/i, text => {
			return text[0].toUpperCase() + text[1] + text[2].toUpperCase();
		});
	return str;
}


/**
 * @template {Element} [El=Element]
 * @param {Element | Document} el
 * @param {string} selector
 * @param {{ logError: boolean }} options
 * @returns {El}
 */
function tryQuerySelector(el, selector, options={ logError: true }) {
	/** @type {El?} */
	const maybeEl = el.querySelector(selector);
	if (maybeEl === null) {
		if (options.logError) console.error(el);
		throw new Error(`Failed to find '${selector}' in given element`);
	}
	return maybeEl;
}


class Validator {
	static Code = Object.freeze({
		__proto__: null,
		MATCH: 0,
		CORRECTION: 1,
		WARNING: 2,
		NOT_FOUND: 3,
		FOREIGN: 4,
		VAL_ERROR: 5,
		PROG_ERROR: 6,
		LOADING: 7,
		EMPTY: 8,
		NOT_IMPL: 9,
		CHECK_FAILED: 10,
		MARKED_INVALID: 11,
		RATE_LIMITED: 12,
	});

	// Here lies Nate's sanity
	static ValidateCode = Object.freeze({
		__proto__: null,
		SUCCESS: 100,
		CANCELLED: 101,
	});

	// static #API_ROOT = "https://addrval.onrender.com";
	static #API_ROOT = "http://127.0.0.1:10000";

	static #DEFAULT_BACKOFF = 4000;
	static #backoff = Validator.#DEFAULT_BACKOFF;

	/** @type {AbortController?} */
	#abortController;

	/** @type {ValResult?} */
	#lastResult;

	constructor() {
		this.#lastResult = null;
		this.#abortController = null;
	}

	/**
	 * Call when there is a new address to validate.
	 * @param {Readonly<Indicator>} indicator
	 * @param {Readonly<Address>} address
	 * @param {Readonly<ValResult>?} heuristic
	 * @returns {Promise<void>}
	 */
	async onNewAddressQuery(indicator, address, heuristic=null) {
		// Any address request currently going is now stale, so cancel it
		this.#abortController?.abort();

		// rrrrrrrrrrrrrrgggggghhhhhhh. rrrrrrrrrrrrrrrrrggggggggggggghhhhhhhhh!
		if (heuristic !== null) {
			indicator.onValidationResult(heuristic);
			return;
		}

		// Check if autofill was clicked
		// (last thing we suggested is what's in the address panel now)
		if (
			this.#lastResult !== null
			&& this.#lastResult.code === Validator.Code.CORRECTION
			&& this.#lastResult.address.addressLine === address.addressLine
			&& this.#lastResult.address.city === address.city
			&& this.#lastResult.address.state === address.state
			&& this.#lastResult.address.zip === address.zip
		) {
			// Last address matches the new queried one perfectly; we can
			// skip asking Google Maps about it.
			if (this.#lastResult.note === null) {
				// Google Maps didn't have any other problems with it:
				// it's a match!
				console.debug(" ** Correction used; availed MATCH");
				indicator.onValidationResult({
					code: Validator.Code.MATCH,
					address: this.#lastResult.address,
				});
			} else {
				// Google Maps still left a note; include it.
				console.debug(" ** Correction used; availed WARNING");
				indicator.onValidationResult({
					code: Validator.Code.WARNING,
					note: this.#lastResult.note,
				});
			}
			return;
		}

		// Check cache. Maybe this address has been checked in this browser
		// before
		const cached = Validator.#getFromCache(address);
		if (cached !== null) {
			this.#lastResult = cached;
			indicator.onValidationResult(cached);
			console.debug(
				` ** Retrieved from cache: ${JSON.stringify(cached)}`,
			);
			return;
		}

		const result = await this.#validate(address);
		this.#abortController = null;
		console.debug(` ** Fetched new: ${JSON.stringify(result)}`);
		if (result === Validator.ValidateCode.CANCELLED) return;
		Validator.#sendToCache(address, result);
		this.#lastResult = result;
		indicator.onValidationResult(result);
	}

	/**
	 * @param {Readonly<Address>} address
	 * @returns {Promise<ValResult | typeof Validator.ValidateCode.CANCELLED>}
	 */
	async #validate(address) {
		const query = { ...address };

		const earlyResult = Validator.#clientSideChecks(address);
		if (earlyResult !== null) return earlyResult;

		await Validator.#pickUpTimeout();

		// Normalize and format the address to prepare to send to Google Maps
		query.addressLine = toTitleCase(query.addressLine);

		// TODO: Vestige from the USPS version; revisit.
		// query.addressLine = query.addressLine.replaceAll("#", "apartment ");

		query.city = toTitleCase(query.city);
		const patch = Validator.preflightPatches(address);

		let response;
		try {
			this.#abortController = new AbortController();
			response = await fetch(
				`${Validator.#API_ROOT}/?${new URLSearchParams(query)}`, {
					signal: this.#abortController.signal,
				},
			);
		} catch (err) {
			if (err instanceof DOMException && err.name === "AbortError") {
				return Validator.ValidateCode.CANCELLED;
			}
			let note;
			if (err instanceof Error) {
				console.error(err);
				note = err.message;
			} else {
				note = String(err);
			}
			return { code: Validator.Code.PROG_ERROR, note };
		}

		let { result, json } = await this.#parseStatus(response, address);
		if (result !== null) return result;

		json = json ?? await response.json();
		console.debug(json);
		// @ts-ignore -- i know its unknown but i dont want to validate it
		return Validator.#makeCorrectionResult(json, address, patch);
	}

	static async #pickUpTimeout() {
		// Handle being timed out on a previous page
		const prevBackoffDateStr = window.localStorage.getItem("jrc retry");
		if (prevBackoffDateStr === null) return;
		const prevBackoffDate = new Date(prevBackoffDateStr);
		const prelimBackoffMS =
			prevBackoffDate.getMilliseconds() - new Date().getMilliseconds();
		await delay(prelimBackoffMS);
		window.localStorage.removeItem("jrc retry");
	}

	/**
	 * @param {Readonly<Response>} response
	 * @param {Readonly<Address>} address
	 * @returns {Promise<{
	 * 		result: ValResult | typeof Validator.ValidateCode.CANCELLED | null,
	 * 		json: unknown?
	 * }>}
	 */
	async #parseStatus(response, address) {
		console.debug(` ** HTTP ${response.status}`);
		switch (response.status) {
			case 200:
				const json = await response.json();
				return { result: null, json };
			case 400: {
				try { console.error(await response.json()); }
				catch (_) { console.error(response) }
				return {
					result: {
						code: Validator.Code.PROG_ERROR,
						note: "Google Maps rejected the content of the request",
					},
					json: null,
				};
			}
			case 404:
				return {
					result: { code: Validator.Code.NOT_FOUND },
					json: null,
				};
			case 429:
				return {
					result: { code: Validator.Code.RATE_LIMITED },
					json: null,
				};
			default:
				if (response.status >= 500) return {
					result: await Validator.#retry(
						() => this.#validate(address)
					),
					json: null,
				};
				try { console.error(await response.json()); }
				catch (_) { console.error(response) }
				return {
					result: {
						code: Validator.Code.PROG_ERROR,
						note: `Maps returned error code ${response.status}`,
					},
					json: null,
				};
		}
	}

	/**
	 * @param {unknown} a
	 * @param {unknown} b
	 * @returns {boolean}
	 */
	static #deepCompare(a, b) {
		// Handle identical references and identical primitive values
		if (a === b) return true;

		// Handle null values and non-object types safely
		if (
			a === null || b === null
			|| typeof a !== 'object' || typeof b !== 'object'
		) {
			return false;
		}

		// Get enumerable property keys for both targets
		const keysA = Object.keys(a);
		const keysB = Object.keys(b);

		const recordA = /** @type {Record<string, unknown>} */ (a);
		const recordB = /** @type {Record<string, unknown>} */ (b);

		// Return false if property counts diverge
		if (keysA.length !== keysB.length) return false;

		// Ensure every key exists in both objects and evaluate nested content
		for (const key of keysA) {
			if (
				!keysB.includes(key)
				|| !Validator.#deepCompare(recordA[key], recordB[key])
			) {
				return false;
			}
		}

		return true;
	}

	/**
	 * @param {Readonly<import("../server").ResToClient>} json
	 * @param {Readonly<Address>} query
	 * @param {Readonly<Partial<Address>>} patch
	 * @returns {ValResult}
	 */
	static #makeCorrectionResult(json, query, patch) {
		let note = "";
		let correctionCount = 0;

		if (DEBUG_STRICT_VERDICTS) {
			console.debug("Verdict:", json.verdict);
			const knownVerdicts = [
				{
					addressComplete: true,
					geocodeGranularity: 'PREMISE',
					hasUnconfirmedComponents: true,
					inputGranularity: 'SUB_PREMISE',
					possibleNextAction: 'ACCEPT',
					validationGranularity: 'PREMISE',
				}, {
					addressComplete: true,
					geocodeGranularity: "PREMISE",
					inputGranularity: "SUB_PREMISE",
					possibleNextAction: "ACCEPT",
					validationGranularity: "SUB_PREMISE",
				}, {
					addressComplete: true,
					geocodeGranularity: "PREMISE",
					hasReplacedComponents: true,
					inputGranularity: "PREMISE",
					possibleNextAction: "CONFIRM",
					validationGranularity: "PREMISE",
				}, {
					addressComplete: true,
					geocodeGranularity: "PREMISE",
					hasInferredComponents: true,
					inputGranularity: "PREMISE",
					possibleNextAction: "ACCEPT",
					validationGranularity: "PREMISE",
				}, {
					addressComplete: true,
					geocodeGranularity: "PREMISE",
					inputGranularity: "PREMISE",
					possibleNextAction: "ACCEPT",
					validationGranularity: "PREMISE",
				}, {
					addressComplete: true,
					geocodeGranularity: "ROUTE",
					hasUnconfirmedComponents: true,
					inputGranularity: "PREMISE",
					possibleNextAction: "ACCEPT",
					validationGranularity: "ROUTE",
				}, {
					addressComplete: true,
					geocodeGranularity: "OTHER",
					hasUnconfirmedComponents: true,
					inputGranularity: "PREMISE",
					possibleNextAction: "FIX",
					validationGranularity: "OTHER",
				},
			];
			let isKnown = false;
			for (const knownVerdict of knownVerdicts) {
				if (Validator.#deepCompare(knownVerdict, json.verdict)) {
					isKnown = true;
					break;
				}
			}
			if (!isKnown) {
				console.debug("⚠️ Unrecognized");
				return {
					code: Validator.Code.NOT_IMPL,
					note: "Unrecognized verdict",
				};
			}
		}

		let missingAptNo = false;
		switch (json.verdict.possibleNextAction) {
			case "ACCEPT":
			case "CONFIRM":
				break;
			case "CONFIRM_ADD_SUBPREMISES":
				note =
					"Missing or incorrectly-formatted apartment, suite, or " +
					"box number.";
				correctionCount++;
				missingAptNo = true;
				break;
			case "FIX":
				return { code: Validator.Code.NOT_FOUND };
			default:
				return {
					code: Validator.Code.NOT_IMPL,
					note: `possibleNextAction ${json.verdict.possibleNextAction} not implemented`,
				};
		}

		switch (json.verdict.validationGranularity) {
			case "PREMISE":
			case "SUB_PREMISE":
				break;
			case "ROUTE":
				return { code: Validator.Code.NOT_FOUND };
			default:
				return {
					code: Validator.Code.NOT_IMPL,
					note: `possibleNextAction ${json.verdict.possibleNextAction} not implemented`,
				};
		}
		
		// Remove bogus apartment numbers
		const canonAddressLines = [...json.address.postalAddress.addressLines];
		if (json.address.unconfirmedComponentTypes?.includes("subpremise")) {
			correctionCount++;
			if (json.address.postalAddress.addressLines.length === 1) {
				for (const component of json.address.addressComponents) {
					if (component.componentType === "subpremise") {
						canonAddressLines[0] = json.address.postalAddress
							.addressLines[0].replace(
								" " + component.componentName.text,
								"",
							);
						break;
					}
				}
			} else {
				canonAddressLines.pop();
			}
		}

		/** @type {Readonly<Address>} */
		const canon = {
			addressLine: canonAddressLines.join(" "),
			city: json.address.postalAddress.locality,
			state: json.address.postalAddress.administrativeArea,
			// We omit the Plus-Four on addresses with missing apt numbers.
			zip: missingAptNo
				? json.uspsData.standardizedAddress.zipCode + "-"
				: json.address.postalAddress.postalCode,
			country: json.address.postalAddress.regionCode,
		};
		let addrHTML = "";
		if (
			canon.addressLine === query.addressLine
			&& !("addressLine" in patch)
		) {
			addrHTML += query.addressLine;
		} else {
			addrHTML += `<strong>${canon.addressLine}</strong>`;
			correctionCount++;
		}
		addrHTML += "<br>";
		if (canon.city === query.city && !("city" in patch)) {
			addrHTML += query.city;
		} else {
			addrHTML += `<strong>${canon.city}</strong>`;
			correctionCount++;
		}
		addrHTML += ", ";
		if (canon.state === query.state && !("state" in patch)) {
			addrHTML += query.state;
		} else {
			addrHTML += `<strong>${canon.state}</strong>`;
			correctionCount++;
		}
		addrHTML += " ";
		if (canon.zip === query.zip && !("zip" in patch)) {
			// addrHTML += canon.zip;  // it was this originally but i dont think thats right
			addrHTML += query.zip;
		} else {
			addrHTML += `<strong>${canon.zip}</strong>`;
			correctionCount++;
		}
		switch (correctionCount) {
			case 0:
				return { code: Validator.Code.MATCH, address: canon };
			case 1:
				if (missingAptNo) {
					return { code: Validator.Code.WARNING, note };
				}
			// [explicit fallthrough]
			default:
				return {
					code: Validator.Code.CORRECTION,
					addrHTML,
					note: note || null,  // Please no empty strings here
					correctionCount: correctionCount,
					address: canon,
				};
		}
	}

	/**
	 * Do some trivial checks that we don't need the API for clientside.
	 * @param {Readonly<Address>} address
	 * @returns {{ code: typeof Validator.Code.EMPTY }
	 * 		| { code: typeof Validator.Code.FOREIGN }
	 * 		| null}
	 */
	static #clientSideChecks({ addressLine: addressLine, city, state, zip, country }) {
		// Missing required field
		if (!addressLine || !city || !state) {
			return { code: Validator.Code.EMPTY };
		}

		// Non-US country code (except blank is fine)
		if (country.length > 0 && country.toUpperCase() !== "US") {
			return { code: Validator.Code.FOREIGN };
		}

		return null;
	}

	/**
	 * Change these things on the request before it goes out.
	 * TODO: the way this system is implemented makes these NOT show as
	 * corrections in the pop-up, but they should.
	 * @param {Readonly<Address>} address
	 * @returns {Partial<Address>}
	 */
	static preflightPatches({ addressLine: addressLine, city, state, zip, country }) {
		/** @type {Partial<Address>} */
		const patch = {};

		// State abbreviation not capitalized
		const stateUpper = state.toUpperCase();
		if (state !== stateUpper) {
			patch.state = stateUpper;
		}

		// Country code not capitalized
		const countryUpper = country.toUpperCase();
		if (country.length === 2 && country !== "US") {
			patch.country = countryUpper;
		}

		if (["USA", "UNITED STATES"].includes(countryUpper)) {
			patch.country = "US";
		}

		return patch;
	}

	/**
	 * @param {Readonly<Address>} address
	 * @returns {string}
	 */
	static #serializeAddress(address) {
		return `jrc addr ${JSON.stringify(address)}`;
	}

	/**
	 * @param {Readonly<Address>} address
	 * @returns {ValResult?}
	 */
	static #getFromCache(address) {
		if (!DEBUG_ENABLE_CACHE) {
			console.debug(" ** Get: cache is disabled");
			return null;
		}

		const key = Validator.#serializeAddress(address);
		const value = window.localStorage.getItem(key);
		if (value === null) {
			console.debug(" ** Cache miss:", key);
			return null;
		}
		console.debug(" ** Cache hit:", key);
		return JSON.parse(value);
	}

	/**
	 * @param {Readonly<Address>} address
	 * @param {Readonly<ValResult>} result
	 * @returns {void}
	 */
	static #sendToCache(address, result) {
		if (!DEBUG_ENABLE_CACHE) {
			console.debug(" ** Set: cache is disabled");
			return;
		}
		if (
			result.code === Validator.Code.PROG_ERROR
			|| result.code === Validator.Code.NOT_IMPL
			|| result.code === Validator.Code.RATE_LIMITED
		) return;
		const key = Validator.#serializeAddress(address);
		const value = JSON.stringify(result);
		window.localStorage.setItem(key, value);
	}

	/**
	 * Exponential backoff retry
	 * @template T
	 * @param {() => Promise<T>} callback
	 * @returns {Promise<T>}
	 */
	static async #retry(callback) {
		const timeoutDate = new Date();
		timeoutDate.setMilliseconds(
			timeoutDate.getMilliseconds() + Validator.#backoff,
		);
		window.localStorage.setItem("jrc retry", timeoutDate.toISOString());
		await delay(Validator.#backoff);
		Validator.#backoff **= 2;
		console.debug(Validator.#backoff);
		const promise = callback();
		Validator.#backoff = Validator.#DEFAULT_BACKOFF;
		window.localStorage.removeItem("jrc retry");
		return await promise;
	}
}


class Indicator {
	#icon;
	#isOnTypingCooldown;
	#buttonJQ;

	/**
	 * @param {Node} parent
	 */
	constructor(parent) {
		/** @type {ValResult} */
		this.status = { code: Validator.Code.LOADING };
		this.#isOnTypingCooldown = false;

		/** @type {HTMLButtonElement} */
		this.button = document.createElement("button");
		this.button.classList.add("jrc-address-validation-indicator");
		this.button.setAttribute("data-toggle", "tooltip");
		this.button.setAttribute("data-placement", "auto");
		this.button.setAttribute("data-html", "true");
		this.button.setAttribute("data-container", "body");
		this.button.type = "button";
		this.button.disabled = true;
		this.#buttonJQ = $(this.button).tooltip();

		this.#icon = document.createElement("i");
		this.#setIcon("fal", "fa-spinner-third", "fa-spin");
		this.button.appendChild(this.#icon);

		parent.appendChild(this.button);
	}

	/**
	 * @param {Readonly<ValResult>} result
	 * @returns {void}
	 */
	onValidationResult(result) {
		// The user had kept typing, so this result is now stale and should not
		// be displayed!
		if (this.#isOnTypingCooldown) return;

		let tooltipContent = "";

		this.#icon.classList.remove("fa-spinner-third", "fa-spin");
		this.button.disabled = true;
		switch (result.code) {
			case Validator.Code.LOADING:
				this.#setIcon("fa-spinner-third", "fa-spin");
				tooltipContent = "";
				break;
			case Validator.Code.MATCH:
				this.#setIcon("fa-check");
				tooltipContent = "Verified valid";
				break;
			case Validator.Code.CORRECTION: {
				this.#setIcon("fa-exclamation");
				const s = result.correctionCount > 1 ? "s" : "";
				tooltipContent =
					`Correction${s} suggested:<br>` +
					`${result.addrHTML}`;
				if (result.note !== null) {
					tooltipContent += `<br>${result.note}`;
				}
				this.button.disabled = false;
				break;
			}
			case Validator.Code.WARNING:
				this.#setIcon("fa-exclamation");
				tooltipContent = `Warning:<br>${result.note}`;
				break;
			case Validator.Code.NOT_FOUND:
				this.#setIcon("fa-times");
				tooltipContent =
					"Address not found";
				break;
			case Validator.Code.FOREIGN:
				this.#setIcon("fa-circle");
				tooltipContent =
					"Validation skipped: incompatible country";
				break;
			case Validator.Code.EMPTY:
				this.#setIcon("fa-circle");
				tooltipContent = "";
				break;
			case Validator.Code.VAL_ERROR:
				this.#setIcon("fa-times");
				tooltipContent = result.note;
				break;
			case Validator.Code.PROG_ERROR:
				this.#setIcon("fa-times");
				tooltipContent = `ERROR: ${result.note}. Contact Nate`;
				break;
			case Validator.Code.NOT_IMPL:
				this.#setIcon("fa-times");
				tooltipContent = `ERROR: ${result.note}. Contact Nate`;
				break;
			case Validator.Code.CHECK_FAILED:
				this.#setIcon("fa-times");
				tooltipContent = result.note;
				break;
			case Validator.Code.MARKED_INVALID:
				this.#setIcon("fa-circle");
				tooltipContent =
					"Validation skipped: Address Validation flag is " +
					'set to "INVALID ADDRESS"';
				break;
			case Validator.Code.RATE_LIMITED:
				this.#setIcon("fa-times");
				tooltipContent =
					"TEMPORARY FAILURE: exceeded service's rate limit. " +
					"Please try again later.";
				break;
			default:
				this.#setIcon("fa-times");
				tooltipContent = "PLUGIN ERROR: contact Nate";
				console.error("Unexpected result code in:", result);
				break;
		}
		const mapsIconHTML = `
			<span
				style="
					position: relative;
					overflow: hidden;
					width: 12px;
					display: inline-block;
					line-height: 1;
					margin-bottom: -1px;
					border-radius: 50%;
				"
				><i
					class="fal fa-search-location"
					style="opacity: 0;"
				></i
				><i
					class="fal fa-search-location"
					style="
						position: absolute;
						left: -6px;
						top: -4px;
						font-size: 23pt;
						font-weight: unset;
					"
				></i
			></span>&nbsp;
		`;
		this.button.setAttribute("data-original-title", mapsIconHTML + tooltipContent);
		// Refresh the tooltip otherwise it will keep showing the old info
		if (this.#buttonJQ.is(":hover")) this.#buttonJQ.tooltip("show");
		this.status = result;
	}

	/**
	 * Set an icon class while removing all the other icon classes.
	 * @param  {...string} classNames
	 */
	#setIcon(...classNames) {
		this.#icon.classList.remove(
			"fa-spinner-third", "fa-spin",
			"fa-check",
			"fa-exclamation",
			"fa-times",
			"fa-circle",
		);
		this.#icon.classList.add(...classNames);
	}

	onTypingStart() {
		this.#isOnTypingCooldown = true;
		this.#setIcon("fa-spinner-third", "fa-spin");
		this.button.removeAttribute("data-original-title");
		this.button.disabled = true;
	}

	onTypingEnd() {
		this.#isOnTypingCooldown = false;
	}

	onEmptyField() {
		this.#isOnTypingCooldown = false;
		this.#setIcon("fa-circle");
	}
}
