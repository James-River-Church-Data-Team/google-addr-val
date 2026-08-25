/**
 * https://developers.google.com/maps/documentation/address-validation/reference/rest/v1/TopLevel/validateAddress
 */

export type Granularity =
	| "GRANULARITY_UNSPECIFIED"
	| "SUB_PREMISE"
	| "PREMISE"
	| "PREMISE_PROXIMITY"
	| "BLOCK"
	| "ROUTE"
	| "OTHER";

export type PossibleNextAction =
	| "POSSIBLE_NEXT_ACTION_UNSPECIFIED"
	| "FIX"
	| "CONFIRM_ADD_SUBPREMISES"
	| "CONFIRM"
	| "ACCEPT";

export type ConfirmationLevel =
	| "CONFIRMATION_LEVEL_UNSPECIFIED"
	| "CONFIRMED"
	| "UNCONFIRMED_BUT_PLAUSIBLE"
	| "UNCONFIRMED_AND_SUSPICIOUS";

export type ComponentType =
	| "street_number"
	| "route"
	| "subpremise"
	| "locality"
	| "administrative_area_level_1"
	| "postal_code"
	| "postal_code_suffix"
	| "country";

export type ComponentName = {
	text: string;
	languageCode?: string;
};

export type AddressComponent = {
	componentName: ComponentName;
	componentType: ComponentType;
	confirmationLevel: ConfirmationLevel;
	inferred?: boolean;
	spellCorrected?: boolean;
	replaced?: boolean;
	unexpected?: boolean;
};

export type Verdict = {
	inputGranularity: Granularity;
	validationGranularity: Granularity;
	geocodeGranularity: Granularity;
	addressComplete?: boolean;
	hasInferredComponents?: boolean;
	hasUnconfirmedComponents?: boolean;
	possibleNextAction: PossibleNextAction;
};

export type AddressResult = {
	formattedAddress: string;
	postalAddress: PostalAddress;
	addressComponents: AddressComponent[];
	missingComponentTypes?: string[];
	unconfirmedComponentTypes?: string[];
	unresolvedTokens?: string[];
};

export type AddressMetadata = {
	business?: boolean;
	residential?: boolean;
	poBox?: boolean;
};

export type USPSAddress = {
	firstAddressLine: string;
	cityStateZipAddressLine: string;
	city: string;
	state: string;
	zipCode: string;
	zipCodeExtension?: string;
};

export type EvilBool = "Y" | "N";
export type CarrierRoute = "C" | "R" | "H" | "B" | "G";
export type EnhancedDeliveryCode = EvilBool | "S" | "D" | "R";
export type NoStatReasonCode = 1 | 2 | 3 | 4 | 5 | 6;

export type USPSData = {
	standardizedAddress: USPSAddress;
	errorMessage?: string;
	elotFlag?: string;
	addressRecordType?: string;
	dpvNoStatReasonCode?: NoStatReasonCode;
	dpvDrop?: EvilBool;
	dpvThrowback?: EvilBool;
	dpvNonDeliveryDays?: EvilBool;
	dpvNoSecureLocation?: EvilBool;
	dpvPbsa?: EvilBool;
	dpvDoorNotAccessible?: EvilBool;
	dpvEnhancedDeliveryCode?: EnhancedDeliveryCode;
	deliveryPointCode?: string;
	deliveryPointCheckDigit?: string;
	dpvFootnote?: string;
	dpvCmra?: string;
	carrierRoute?: CarrierRoute;
	carrierRouteIndicator?: string;
	dpvConfirmation?: string;
	dpvNoStat?: string;
	fipsCountyCode?: string;
	county?: string;
	elotNumber?: string;
	postOfficeCity?: string;
	postOfficeState?: string;
	dpvVacant?: string;
	dpvNonDeliveryDaysValues?: number;
	pmbDesignator?: string;
	pmbNumber?: string;
	cassProcessed?: boolean;
	defaultAddress?: string;
};

export type Geocode = {
	location: {
		latitude: number;
		longitude: number;
	};
	plusCode: {
		globalCode: string;
	};
	bounds: {
		low: {
			latitude: number;
			longitude: number;
		};
		high: {
			latitude: number;
			longitude: number;
		};
	};
	featureSizeMeters: number;
	placeId: string;
	placeTypes: string[];
	[k: string]: unknown;
};

export type PostalAddress = {
	regionCode: string;
	postalCode: string;
	administrativeArea: string;
	locality: string;
	addressLines: string[];
	languageCode: string;
	sortingCode?: string;
	sublocality?: string;
};

type OptionalExcept<T, K extends keyof T> = Partial<T> & Required<Pick<T, K>>;

export type ValidateAddressRequest = {
	address: OptionalExcept<PostalAddress, "addressLines">;
	previousResponseId?: string;
	enableUspsCass?: boolean;
	languageOptions?: {
		returnEnglishLatinAddress: boolean;
	};
	sessionToken?: string;
};

export type ValidateAddressResponse = {
	result: {
		verdict: Verdict;
		address: AddressResult;
		geocode: Geocode;
		metadata: AddressMetadata;
		uspsData: USPSData;
	};
	responseId: string;
};

export type ResToClient = Pick<
	ValidateAddressResponse["result"],
	"address" | "metadata" | "uspsData" | "verdict"
>;
export type AddressQuery = {
	addressLine: string;
	city: string;
	state: string;
	zip?: string;
	country?: string;
};

export type Override = {
	query: AddressQuery;
	response: ResToClient;
};
