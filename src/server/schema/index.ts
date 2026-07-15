import type { JTDDataType } from "ajv/dist/core.js";

import Ajv from "ajv";
import { schemaDataResFromGoogle } from "./res-from-google.js";

const ajv = new Ajv.Ajv();

export type ResFromGoogle = JTDDataType<typeof schemaDataResFromGoogle>;

export const validateResFromGoogle = ajv.compile<ResFromGoogle>(
  schemaDataResFromGoogle,
);
