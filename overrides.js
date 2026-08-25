// @ts-check

/**
 * @type {import("./src/types").Override[]}
 */
export const OVERRIDES = [
	{
		query: {
			addressLine: "1711 S Pennsylvania Ave",
			city: "Joplin",
			state: "MO",
			zip: "64804-0767",
			country: "US",
		},
		response: {
			address: {
				formattedAddress:
					"1711 South Pennsylvania Avenue, Joplin, MO 64804-0767, USA",
				postalAddress: {
					regionCode: "US",
					languageCode: "en",
					postalCode: "64804-0767",
					administrativeArea: "MO",
					locality: "Joplin",
					addressLines: ["1711 S Pennsylvania Ave"],
				},
				addressComponents: [
					{
						componentName: {
							text: "1711",
						},
						componentType: "street_number",
						confirmationLevel: "CONFIRMED",
					},
					{
						componentName: {
							text: "South Pennsylvania Avenue",
							languageCode: "en",
						},
						componentType: "route",
						confirmationLevel: "CONFIRMED",
					},
					{
						componentName: {
							text: "Joplin",
							languageCode: "en",
						},
						componentType: "locality",
						confirmationLevel: "CONFIRMED",
					},
					{
						componentName: {
							text: "MO",
							languageCode: "en",
						},
						componentType: "administrative_area_level_1",
						confirmationLevel: "CONFIRMED",
					},
					{
						componentName: {
							text: "64804",
						},
						componentType: "postal_code",
						confirmationLevel: "CONFIRMED",
					},
					{
						componentName: {
							text: "0767",
							languageCode: "en",
						},
						componentType: "postal_code_suffix",
						confirmationLevel: "CONFIRMED",
					},
					{
						componentName: {
							text: "USA",
							languageCode: "en",
						},
						componentType: "country",
						confirmationLevel: "CONFIRMED",
					},
				],
			},
			metadata: {
				business: false,
				poBox: false,
				residential: true,
			},
			uspsData: {
				standardizedAddress: {
					firstAddressLine: "1711 PENNSYLVANIA AVE",
					cityStateZipAddressLine: "JOPLIN MO 64804-0767",
					city: "JOPLIN",
					state: "MO",
					zipCode: "64804",
					zipCodeExtension: "0767",
				},
			},
			verdict: {
				inputGranularity: "PREMISE",
				validationGranularity: "PREMISE",
				geocodeGranularity: "PREMISE",
				addressComplete: true,
				possibleNextAction: "ACCEPT",
			},
		},
	},
	// New neighborhood; Google tries to change to S Orchard Crest Ave, which
	// is simply somewhere else
	{
		query: {
			addressLine: "870 S Orchard Way",
			city: "Springfield",
			state: "MO",
			zip: "65802-0028",
			country: "US",
		},
		response: {
			address: {
				formattedAddress:
					"870 South Orchard Crest Way, Springfield, MO 65802-0028, USA",
				postalAddress: {
					regionCode: "US",
					languageCode: "en",
					postalCode: "65802-0028",
					administrativeArea: "MO",
					locality: "Springfield",
					addressLines: ["870 S Orchard Way"],
				},
				addressComponents: [
					{
						componentName: {
							text: "870",
						},
						componentType: "street_number",
						confirmationLevel: "CONFIRMED",
					},
					{
						componentName: {
							text: "South Orchard Way",
							languageCode: "en",
						},
						componentType: "route",
						confirmationLevel: "CONFIRMED",
					},
					{
						componentName: {
							text: "Springfield",
							languageCode: "en",
						},
						componentType: "locality",
						confirmationLevel: "CONFIRMED",
					},
					{
						componentName: {
							text: "MO",
							languageCode: "en",
						},
						componentType: "administrative_area_level_1",
						confirmationLevel: "CONFIRMED",
					},
					{
						componentName: {
							text: "65802",
						},
						componentType: "postal_code",
						confirmationLevel: "CONFIRMED",
					},
					{
						componentName: {
							text: "0028",
							languageCode: "en",
						},
						componentType: "postal_code_suffix",
						confirmationLevel: "CONFIRMED",
					},
					{
						componentName: {
							text: "USA",
							languageCode: "en",
						},
						componentType: "country",
						confirmationLevel: "CONFIRMED",
					},
				],
			},
			metadata: {
				business: false,
				residential: true,
			},
			uspsData: {
				standardizedAddress: {
					firstAddressLine: "870 S ORCHARD WAY",
					cityStateZipAddressLine: "SPRINGFIELD MO 65802-0028",
					city: "SPRINGFIELD",
					state: "MO",
					zipCode: "65802",
				},
				dpvFootnote: "A1",
				postOfficeCity: "SPRINGFIELD",
				postOfficeState: "MO",
			},
			verdict: {
				inputGranularity: "PREMISE",
				validationGranularity: "PREMISE",
				geocodeGranularity: "PREMISE",
				addressComplete: true,
				possibleNextAction: "ACCEPT",
			},
		},
	},
];
