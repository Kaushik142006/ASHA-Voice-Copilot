import { z } from "zod";

/**
 * Normalized symptom enum definitions based on MoHFW high-risk pregnancy guidelines.
 */
export const SymptomEnum = z.enum([
  "severe_headache",
  "blurred_vision",
  "bleeding",
  "antepartum_hemorrhage",
  "reduced_fetal_movement",
  "absent_fetal_movement",
  "fits",
  "seizure",
  "eclampsia",
  "severe_vomiting",
  "high_fever",
  "swelling_feet_face",
  "breathlessness",
  "fatigue",
]);
export type SymptomType = z.infer<typeof SymptomEnum>;

export const ExtractedFieldsSchema = z.object({
  name: z.string().nullable().optional(),
  village: z.string().nullable().optional(),
  gestation_months: z.number().int().min(1).max(10).nullable().optional(),
  bp_systolic: z.number().int().min(50).max(260).nullable().optional(),
  bp_diastolic: z.number().int().min(30).max(160).nullable().optional(),
  hemoglobin: z.number().min(2).max(20).nullable().optional(),
  weight: z.number().min(25).max(180).nullable().optional(),
  symptoms: z.array(z.string()).default([]),
  negative_symptoms: z.array(z.string()).optional(),
  uncertain_symptoms: z.array(z.string()).optional(),
  /** Stored form: "English label (her words)". */
  other_complaints: z.array(z.string().max(200)).max(12).optional(),
  /** Extractor output: complaints outside the danger-sign list. */
  complaints: z
    .array(z.object({ en: z.string(), said: z.string() }))
    .optional(),
  reading_sources: z
    .record(z.string(), z.enum(["today", "mcp_card"]))
    .optional(),
  unclear_fields: z.array(z.string()).optional(),
  fetal_movement: z.enum(["reduced", "normal", "absent"]).nullable().optional(),
  raw_name: z.string().nullable().optional(),
  raw_village: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  out_of_range_flags: z.array(z.string()).default([]),
});
export type ExtractedFields = z.infer<typeof ExtractedFieldsSchema>;

export const ConfidenceMapSchema = z.record(
  z.string(),
  z.number().min(0).max(1),
);
export type ConfidenceMap = z.infer<typeof ConfidenceMapSchema>;

export const ExtractionResponseSchema = z.object({
  fields: ExtractedFieldsSchema,
  confidence: ConfidenceMapSchema,
  rawOutput: z.string().optional(),
  missing_required: z.array(z.string()).default([]),
  language: z.string().optional(),
  prompt_version: z.string().default("1.0"),
});
export type ExtractionResponse = z.infer<typeof ExtractionResponseSchema>;
