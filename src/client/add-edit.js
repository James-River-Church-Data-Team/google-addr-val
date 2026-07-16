// ==UserScript==
// @name         Google Maps Address Validation - Add/Edit Page
// @namespace    https://github.com/nate-kean/
// @version      2026.5.21
// @description  Integrate Google Maps address validation and autofill into the Address fields.
// @author       Nate Kean
// @match        https://jamesriver.fellowshiponego.com/members/add*
// @match        https://jamesriver.fellowshiponego.com/members/edit/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=fellowshiponego.com
// @grant        none
// @license      MIT
// @require      https://update.greasyfork.org/scripts/555040/1831236/Google Maps%20Address%20Validation%20-%20Common.js
// ==/UserScript==

// @ts-check

/**
 * Entry point for the program.
 * Holds the Add/Edit-page-specific logic for capturing addresses.
 */

/**
 * @typedef {Object} Fields
 * @property {HTMLTextAreaElement} addressLine
 * @property {HTMLInputElement} city
 * @property {HTMLInputElement} state
 * @property {HTMLInputElement} zip
 * @property {HTMLInputElement} country
 */


class AddEditPageController {
	static #TYPING_WAIT_TIME_MS = 1_000;
	// ASCII letters or the delete keys
	static #ALLOWED_KEYS = /^([\x20-\x7E])|(Backspace)|(Delete)$/;

	/** @type {(keyof Fields)[]} */
	static #REQUIRED_FIELD_NAMES = ["addressLine", "city", "state"];

	#panel;
	#heading;
	#validator;
	#indicator;
	/** @type {ReturnType<typeof setTimeout> | undefined} */
	#timeout = undefined;
	/** @type {Fields} */
	#fields;
	/** @type {HTMLSelectElement} */
	#flagSelect;
	/** @type {string[]} */
	#addressLines = [];

	/**
	 * @param {string} id
	 * @param {string} panelSelector
	 * @param {string} headingSelector
	 */
	constructor(id, panelSelector, headingSelector) {
		this.#panel = tryQuerySelector(document, panelSelector);
		this.#heading = tryQuerySelector(document, headingSelector);
		this.#validator = new Validator();
		this.#indicator = new Indicator(this.#heading);
		this.#flagSelect = this.#getFlagSelect();

		// "Starts with" selectors because the IDs are all "id" and "id2"
		// between the two address panels
		this.#fields = {
			// Want to pass these as type parameters but casting is the best I
			// can do without converting this whole thing to .ts
			addressLine:
				/** @type {HTMLTextAreaElement} */
				(tryQuerySelector(this.#panel, 'textarea[id^="address"')),
			city:
				/** @type {HTMLInputElement} */
				(tryQuerySelector(this.#panel, 'input[id^="city"')),
			state:
				/** @type {HTMLInputElement} */
				(tryQuerySelector(this.#panel, 'input[id^="state"')),
			zip:
				/** @type {HTMLInputElement} */
				(tryQuerySelector(this.#panel, 'input[id^="zipcode"')),
			country:
				/** @type {HTMLInputElement} */
				(tryQuerySelector(this.#panel, 'input[id^="country"')),
		};

		// Fill the address if the indicator is clicked
		this.#indicator.button.addEventListener(
			"click",
			this.#fillPanel.bind(this),
			{ passive: true },
		);
		// Listen for keyboard input in this controller's address panel
		// @ts-ignore -- My TypeScript doesn't know keyup is a KeyboardEvent???
		this.#panel.addEventListener(
			"keyup",
			this.#onKeypress.bind(this),
			{ passive: true },
		);
		// Re-process the address if the Address Validation field changes.
		// This <select>'s jQuery brainworms make it fire through this instead
		// of the vanilla "change" event.
		$(this.#flagSelect)
			.chosen()
			.on("change", this.#processQuery.bind(this));

		this.#processQuery();
		this.#tryAutofill(id);
	}

	/**
	 * @returns {HTMLSelectElement}
	 */
	#getFlagSelect() {
		// Workaround for issue in TypeScript:
		// https://github.com/microsoft/TypeScript/issues/27387#issuecomment-1925609832
		/** @type {ReturnType<typeof tryQuerySelector<HTMLSelectElement>> | undefined} */
		let select;
		for (const formGroup of document.querySelectorAll(".form-group")) {
			if (
				formGroup.querySelector("label")?.textContent.trim()
				!== "Address Validation"
			) {
				continue;
			}
			// Would pass HTMLSelectElement as a type parameter here if JSDoc
			// allowed it (microsoft/TypeScript#27387)
			select = tryQuerySelector(formGroup, "select");
			select.addEventListener("change", this.#processQuery.bind(this));
		}
		if (select === undefined) throw new Error("It's over");
		return select;
	}

	#fillPanel() {
		if (this.#indicator.status.code !== Validator.Code.CORRECTION) return;
		const address = this.#indicator.status.address;
		if (this.#flagSelect.value === "") {
			this.#fields.addressLine.value = address.addressLine;
		} else {
			this.#fields.addressLine.value =
				`${this.#addressLines[0]}\n${address.addressLine}`;
		}
		this.#fields.city.value = address.city;
		this.#fields.state.value = address.state;
		this.#fields.zip.value = address.zip;
		// If Google Maps recognizes an address, we can safely assume the country is US
		this.#fields.country.value = "US";

		// Trigger F1 Primary address cascade
		this.#fields.country.dispatchEvent(new Event("input"));
		// Update the indicator
		this.#processQuery();
	}

	#processQuery() {
		const address = this.#getEnteredAddress();
		const heuristic = this.#doHeuristics(address);
		address.addressLine = this.#normalizeAddressLineQuery(
			address.addressLine
		);
		this.#indicator.onTypingEnd();
		this.#validator.onNewAddressQuery(this.#indicator, address, heuristic);
	}

	/**
	 * @param {Readonly<KeyboardEvent>} evt
	 * @returns {Promise<void>}
	 */
	async #onKeypress(evt) {
		if (!AddEditPageController.#ALLOWED_KEYS.test(evt.key)) return;
		console.debug(" ** Cooldown reset");
		clearTimeout(this.#timeout);
		this.#indicator.onTypingStart();
		for (const fieldName of AddEditPageController.#REQUIRED_FIELD_NAMES) {
			if (this.#fields[fieldName].value.trim().length === 0) {
				this.#indicator.onEmptyField();
				return;
			}
		}
		this.#timeout = setTimeout(
			this.#processQuery.bind(this),
			AddEditPageController.#TYPING_WAIT_TIME_MS,
		);
	}

	/**
	 * @returns {Address}
	 */
	#getEnteredAddress() {
		return {
			addressLine: this.#fields.addressLine.value.trim(),
			city:        this.#fields.city.value.trim(),
			state:       this.#fields.state.value.trim(),
			zip:         this.#fields.zip.value.trim(),
			country:     this.#fields.country.value.trim(),
		};
	}

	/**
	 * @param {string} addressLine
	 * @returns {string[]}
	 */
	static #makeAddrLines(addressLine) {
		// Trim lines and remove blank lines.
		return addressLine
			.split("\n")
			.map(line => line.trim())
			.filter(line => line.length > 0);
	}

	/**
	 * @param {string} addressLine
	 * @returns {string}
	 */
	#normalizeAddressLineQuery(addressLine) {
		this.#addressLines =
			AddEditPageController.#makeAddrLines(addressLine);
		if (this.#flagSelect.value === "") {
			return this.#addressLines.join(" ");
		} else {
			return this.#addressLines.toSpliced(0, 1).join(" ");
		}
	}

	/**
	 * @param {string} id
	 */
	#tryAutofill(id) {
		const url = new URL(window.location.href);
		const request = url.searchParams.get("autofill-addr");
		if (request === null) return;
		if (request !== id) return;
		url.searchParams.delete("autofill-addr");
		// Remove ?autofill-addr from the URL in your history so that this does
		// not trigger again if you go back to this page
		window.history.replaceState(null, "", url);
		this.#fillPanel();
	}

	/**
	 * @param {Readonly<Address>} address
	 * @returns {ValResult?}
	 */
	#doHeuristics(address) {
		switch (this.#flagSelect.value) {
		case "":
			// There should not be an allcaps firstline
			if (AddEditPageController.#hasAllCapsFirstLine(address)) {
				return {
					code: Validator.Code.CHECK_FAILED,
					note: (
						"Address's first line is in all caps, but the "
						+ "Address Validation flag is not set."
					),
				};
			}
			return null;
		case "INVALID ADDRESS":
			// There should be an allcaps firstline
			// And beyond that we should not bother validating the address
			if (!AddEditPageController.#hasAllCapsFirstLine(address)) {
				return {
					code: Validator.Code.CHECK_FAILED,
					note: (
						"The Address Validation flag is set, but this "
						+ "address's first line isn't all caps."
					),
				};
			}
			return { code: Validator.Code.MARKED_INVALID };
		default:
			// There should be an allcaps firstline
			if (!AddEditPageController.#hasAllCapsFirstLine(address)) {
				return {
					code: Validator.Code.CHECK_FAILED,
					note: (
						"The Address Validation flag is set, but this "
						+ "address's first line isn't all caps."
					),
				};
			}
			return null;
		}
	}

	/**
	 * @param {Readonly<Address>} address
	 * @returns {boolean}
	 */
	static #hasAllCapsFirstLine(address) {
		const lines = AddEditPageController.#makeAddrLines(
			address.addressLine,
		);
		return lines.length > 0 && lines[0] === lines[0].toUpperCase();
	}
}


(async () => {
	console.log("Google Maps Address Validator");
	new AddEditPageController(
		"1",
		".address-left-col",
		".address-panel > .panel-heading > .panel-title",
	);
	new AddEditPageController(
		"2",
		".address-right-col",
		".address-2-header",
	);
})();
