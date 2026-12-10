import { z } from "zod";

/**
 * https://developers.google.com/maps/documentation/address-validation/reference/rest/v1/TopLevel/validateAddress
 */

export const GranularitySchema = z.enum([
	"GRANULARITY_UNSPECIFIED",
	"SUB_PREMISE",
	"PREMISE",
	"PREMISE_PROXIMITY",
	"BLOCK",
	"ROUTE",
	"OTHER",
]);
export type Granularity = z.infer<typeof GranularitySchema>;

export const PossibleNextActionSchema = z.enum([
	"POSSIBLE_NEXT_ACTION_UNSPECIFIED",
	"FIX",
	"CONFIRM_ADD_SUBPREMISES",
	"CONFIRM",
	"ACCEPT",
]);
export type PossibleNextAction = z.infer<typeof PossibleNextActionSchema>;

export const ConfirmationLevelSchema = z.enum([
	"CONFIRMATION_LEVEL_UNSPECIFIED",
	"CONFIRMED",
	"UNCONFIRMED_BUT_PLAUSIBLE",
	"UNCONFIRMED_AND_SUSPICIOUS",
]);
export type ConfirmationLevel = z.infer<typeof ConfirmationLevelSchema>;

export const ComponentTypeSchema = z.enum([
	"street_number",
	"route",
	"subpremise",
	"locality",
	"administrative_area_level_1",
	"postal_code",
	"postal_code_suffix",
	"country",
]);
export type ComponentType = z.infer<typeof ComponentTypeSchema>;

export const ComponentNameSchema = z.object({
	text: z.string(),
	languageCode: z.string().optional(),
});
export type ComponentName = z.infer<typeof ComponentNameSchema>;

export const AddressComponentSchema = z.object({
	componentName: ComponentNameSchema,
	componentType: ComponentTypeSchema,
	confirmationLevel: ConfirmationLevelSchema,
	inferred: z.boolean().optional(),
	spellCorrected: z.boolean().optional(),
	replaced: z.boolean().optional(),
	unexpected: z.boolean().optional(),
});
export type AddressComponent = z.infer<typeof AddressComponentSchema>;

export const VerdictSchema = z.object({
	inputGranularity: GranularitySchema,
	validationGranularity: GranularitySchema,
	geocodeGranularity: GranularitySchema,
	addressComplete: z.boolean().optional(),
	hasInferredComponents: z.boolean().optional(),
	hasUnconfirmedComponents: z.boolean().optional(),
	possibleNextAction: PossibleNextActionSchema,
});
export type Verdict = z.infer<typeof VerdictSchema>;

export const PostalAddressSchema = z.object({
	regionCode: z.string(),
	postalCode: z.string(),
	administrativeArea: z.string(),
	locality: z.string(),
	addressLines: z.array(z.string()),
	languageCode: z.string(),
	sortingCode: z.string().optional(),
	sublocality: z.string().optional(),
});
export type PostalAddress = z.infer<typeof PostalAddressSchema>;

export const AddressResultSchema = z.object({
	formattedAddress: z.string(),
	postalAddress: PostalAddressSchema,
	addressComponents: z.array(AddressComponentSchema),
	missingComponentTypes: z.array(z.string()).optional(),
	unconfirmedComponentTypes: z.array(z.string()).optional(),
	unresolvedTokens: z.array(z.string()).optional(),
});
export type AddressResult = z.infer<typeof AddressResultSchema>;

export const AddressMetadataSchema = z.object({
	business: z.boolean().optional(),
	residential: z.boolean().optional(),
	poBox: z.boolean().optional(),
});
export type AddressMetadata = z.infer<typeof AddressMetadataSchema>;

export const USPSAddressSchema = z.object({
	firstAddressLine: z.string(),
	cityStateZipAddressLine: z.string(),
	city: z.string(),
	state: z.string(),
	zipCode: z.string(),
	zipCodeExtension: z.string().optional(),
});
export type USPSAddress = z.infer<typeof USPSAddressSchema>;

export const EvilBoolSchema = z.enum(["Y", "N"]);
export type EvilBool = z.infer<typeof EvilBoolSchema>;

export const EnhancedDeliveryCodeSchema = z.union([
	EvilBoolSchema,
	z.enum(["S", "D", "R"]),
]);
export type EnhancedDeliveryCode = z.infer<typeof EnhancedDeliveryCodeSchema>;

export const NoStatReasonCodeSchema = z.union([
	z.literal(1),
	z.literal(2),
	z.literal(3),
	z.literal(4),
	z.literal(5),
	z.literal(6),
]);
export type NoStatReasonCode = z.infer<typeof NoStatReasonCodeSchema>;

export const USPSDataSchema = z.object({
	standardizedAddress: USPSAddressSchema,
	errorMessage: z.string().optional(),
	elotFlag: z.string().optional(),
	addressRecordType: z.string().optional(),
	dpvNoStatReasonCode: NoStatReasonCodeSchema.optional(),
	dpvDrop: EvilBoolSchema.optional(),
	dpvThrowback: EvilBoolSchema.optional(),
	dpvNonDeliveryDays: EvilBoolSchema.optional(),
	dpvNoSecureLocation: EvilBoolSchema.optional(),
	dpvPbsa: EvilBoolSchema.optional(),
	dpvDoorNotAccessible: EvilBoolSchema.optional(),
	dpvEnhancedDeliveryCode: EnhancedDeliveryCodeSchema.optional(),
	deliveryPointCode: z.string().optional(),
	deliveryPointCheckDigit: z.string().optional(),
	dpvFootnote: z.string().optional(),
	dpvCmra: z.string().optional(),
	carrierRoute: z.string().optional(),
	carrierRouteIndicator: z.string().optional(),
	dpvConfirmation: z.string().optional(),
	dpvNoStat: z.string().optional(),
	fipsCountyCode: z.string().optional(),
	county: z.string().optional(),
	elotNumber: z.string().optional(),
	postOfficeCity: z.string().optional(),
	postOfficeState: z.string().optional(),
	dpvVacant: z.string().optional(),
	dpvNonDeliveryDaysValues: z.number().optional(),
	pmbDesignator: z.string().optional(),
	pmbNumber: z.string().optional(),
	cassProcessed: z.boolean().optional(),
	defaultAddress: z.string().optional(),
});
export type USPSData = z.infer<typeof USPSDataSchema>;

export const GeocodeSchema = z.object({
	location: z.object({
		latitude: z.number(),
		longitude: z.number(),
	}),
	plusCode: z.object({
		globalCode: z.string(),
	}),
	bounds: z.object({
		low: z.object({
			latitude: z.number(),
			longitude: z.number(),
		}),
		high: z.object({
			latitude: z.number(),
			longitude: z.number(),
		}),
	}),
	featureSizeMeters: z.number(),
	placeId: z.string(),
	placeTypes: z.array(z.string()),
}).catchall(z.unknown());
export type Geocode = z.infer<typeof GeocodeSchema>;

export const ValidateAddressRequestSchema = z.object({
	address: PostalAddressSchema.partial().required({
		addressLines: true,
	}),
	previousResponseId: z.string().optional(),
	enableUspsCass: z.boolean().optional(),
	languageOptions: z.object({
		returnEnglishLatinAddress: z.boolean(),
	}).optional(),
	sessionToken: z.string().optional(),
});
export type ValidateAddressRequest = z.infer<typeof ValidateAddressRequestSchema>;

export const ValidateAddressResponseSchema = z.object({
	result: z.object({
		verdict: VerdictSchema,
		address: AddressResultSchema,
		geocode: GeocodeSchema,
		metadata: AddressMetadataSchema,
		uspsData: USPSDataSchema,
	}),
	responseId: z.string(),
});
export type ValidateAddressResponse = z.infer<typeof ValidateAddressResponseSchema>;

export const ResToClientSchema = z.object({
	address: AddressResultSchema,
	metadata: AddressMetadataSchema,
	uspsData: USPSDataSchema,
	verdict: VerdictSchema,
});
export type ResToClient = z.infer<typeof ResToClientSchema>;

export const AddressQuerySchema = z.object({
	addressLine: z.string(),
	city: z.string(),
	state: z.string(),
	zip: z.string().optional(),
	country: z.string().optional(),
});
export type AddressQuery = z.infer<typeof AddressQuerySchema>;

export const OverrideSchema = z.object({
	query: AddressQuerySchema,
	response: ResToClientSchema,
});
export type Override = z.infer<typeof OverrideSchema>;
