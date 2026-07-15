export const schemaDataResFromGoogle = {
	$schema: "http://json-schema.org/draft-07/schema#",
	title: "Generated schema for Root",
	type: "object",
	properties: {
		result: {
			type: "object",
			properties: {
				verdict: {
					type: "object",
					properties: {
						inputGranularity: {
							type: "string",
						},
						validationGranularity: {
							type: "string",
						},
						geocodeGranularity: {
							type: "string",
						},
						addressComplete: {
							type: "boolean",
						},
						hasInferredComponents: {
							type: "boolean",
						},
						possibleNextAction: {
							type: "string",
						},
					},
					required: [
						"inputGranularity",
						"validationGranularity",
						"geocodeGranularity",
						"addressComplete",
						// "hasInferredComponents",
						"possibleNextAction",
					],
					additionalProperties: false,
				},
				address: {
					type: "object",
					properties: {
						formattedAddress: {
							type: "string",
						},
						postalAddress: {
							type: "object",
							properties: {
								regionCode: {
									type: "string",
								},
								languageCode: {
									type: "string",
								},
								postalCode: {
									type: "string",
								},
								administrativeArea: {
									type: "string",
								},
								locality: {
									type: "string",
								},
								addressLines: {
									type: "array",
									items: {
										type: "string",
									},
								},
							},
							required: [
								"regionCode",
								"languageCode",
								"postalCode",
								"administrativeArea",
								"locality",
								"addressLines",
							],
							additionalProperties: false,
						},
						addressComponents: {
							type: "array",
							items: {
								type: "object",
								properties: {
									componentName: {
										type: "object",
										properties: {
											text: {
												type: "string",
											},
											languageCode: {
												type: "string",
											},
										},
										required: ["text"],
										additionalProperties: false,
									},
									componentType: {
										type: "string",
									},
									confirmationLevel: {
										type: "string",
									},
									inferred: {
										type: "boolean",
									},
								},
								required: [
									"componentName",
									"componentType",
									"confirmationLevel",
								],
								additionalProperties: false,
							},
						},
					},
					required: [
						"formattedAddress",
						"postalAddress",
						"addressComponents",
					],
					additionalProperties: false,
				},
				geocode: {
					type: "object",
					properties: {
						location: {
							type: "object",
							properties: {
								latitude: {
									type: "number",
								},
								longitude: {
									type: "number",
								},
							},
							required: ["latitude", "longitude"],
							additionalProperties: false,
						},
						plusCode: {
							type: "object",
							properties: {
								globalCode: {
									type: "string",
								},
							},
							required: ["globalCode"],
							additionalProperties: false,
						},
						bounds: {
							type: "object",
							properties: {
								low: {
									type: "object",
									properties: {
										latitude: {
											type: "number",
										},
										longitude: {
											type: "number",
										},
									},
									required: ["latitude", "longitude"],
									additionalProperties: false,
								},
								high: {
									type: "object",
									properties: {
										latitude: {
											type: "number",
										},
										longitude: {
											type: "number",
										},
									},
									required: ["latitude", "longitude"],
									additionalProperties: false,
								},
							},
							required: ["low", "high"],
							additionalProperties: false,
						},
						featureSizeMeters: {
							type: "number",
						},
						placeId: {
							type: "string",
						},
						placeTypes: {
							type: "array",
							items: {
								type: "string",
							},
						},
					},
					required: [
						"location",
						"plusCode",
						"bounds",
						"featureSizeMeters",
						"placeId",
						"placeTypes",
					],
				},
				metadata: {
					type: "object",
					properties: {
						business: {
							type: "boolean",
						},
						residential: {
							type: "boolean",
						},
						poBox: {
							type: "boolean",
						},
					},
					required: [
						"business",
						"residential",
						// "poBox"
					],
					additionalProperties: false,
				},
				uspsData: {
					type: "object",
					properties: {
						standardizedAddress: {
							type: "object",
							properties: {
								firstAddressLine: {
									type: "string",
								},
								cityStateZipAddressLine: {
									type: "string",
								},
								city: {
									type: "string",
								},
								state: {
									type: "string",
								},
								zipCode: {
									type: "string",
								},
								zipCodeExtension: {
									type: "string",
								},
							},
							required: [
								"firstAddressLine",
								"cityStateZipAddressLine",
								"city",
								"state",
								"zipCode",
								"zipCodeExtension",
							],
							additionalProperties: false,
						},
						deliveryPointCode: {
							type: "string",
						},
						deliveryPointCheckDigit: {
							type: "string",
						},
						dpvConfirmation: {
							type: "string",
						},
						dpvFootnote: {
							type: "string",
						},
						dpvCmra: {
							type: "string",
						},
						dpvVacant: {
							type: "string",
						},
						dpvNoStat: {
							type: "string",
						},
						carrierRoute: {
							type: "string",
						},
						carrierRouteIndicator: {
							type: "string",
						},
						postOfficeCity: {
							type: "string",
						},
						postOfficeState: {
							type: "string",
						},
						fipsCountyCode: {
							type: "string",
						},
						county: {
							type: "string",
						},
						elotNumber: {
							type: "string",
						},
						elotFlag: {
							type: "string",
						},
						addressRecordType: {
							type: "string",
						},
						dpvNoStatReasonCode: {
							type: "number",
						},
						dpvDrop: {
							type: "string",
						},
						dpvThrowback: {
							type: "string",
						},
						dpvNonDeliveryDays: {
							type: "string",
						},
						dpvNoSecureLocation: {
							type: "string",
						},
						dpvPbsa: {
							type: "string",
						},
						dpvDoorNotAccessible: {
							type: "string",
						},
						dpvEnhancedDeliveryCode: {
							type: "string",
						},
					},
					required: [
						"standardizedAddress",
						"deliveryPointCode",
						"deliveryPointCheckDigit",
						"dpvConfirmation",
						"dpvFootnote",
						"dpvCmra",
						"dpvVacant",
						"dpvNoStat",
						"carrierRoute",
						"carrierRouteIndicator",
						"postOfficeCity",
						"postOfficeState",
						"fipsCountyCode",
						"county",
						"elotNumber",
						"elotFlag",
						"addressRecordType",
						// "dpvNoStatReasonCode",
						"dpvDrop",
						"dpvThrowback",
						"dpvNonDeliveryDays",
						"dpvNoSecureLocation",
						"dpvPbsa",
						"dpvDoorNotAccessible",
						"dpvEnhancedDeliveryCode",
					],
					additionalProperties: false,
				},
			},
			required: ["verdict", "address", "geocode", "metadata", "uspsData"],
			additionalProperties: false,
		},
		responseId: {
			type: "string",
		},
	},
	required: ["result", "responseId"],
	additionalProperties: false,
};
