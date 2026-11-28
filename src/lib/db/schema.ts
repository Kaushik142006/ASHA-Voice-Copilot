import { z } from "zod";

// ============================================================
// ENUMS
// ============================================================
export const RiskLevelSchema = z.enum(["Normal", "Refer", "Urgent"]);
export type RiskLevel = z.infer<typeof RiskLevelSchema>;

export const UserRoleSchema = z.enum(["asha", "anm", "mo", "admin"]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const LanguageSchema = z.enum(["en", "hi", "mr", "kn", "ta"]);
export type Language = z.infer<typeof LanguageSchema>;

export const AlertStatusSchema = z.enum([
  "new",
  "acknowledged",
  "referred",
  "closed",
]);
export type AlertStatus = z.infer<typeof AlertStatusSchema>;

// ============================================================
// STRUCTURED VISIT DATA (extracted from voice)
// ============================================================
export const StructuredVisitSchema = z.object({
  bp_systolic: z.number().int().min(60).max(250).nullable().optional(),
  bp_diastolic: z.number().int().min(40).max(150).nullable().optional(),
  hemoglobin: z.number().min(2).max(20).nullable().optional(),
  gestation_months: z.number().int().min(1).max(10).nullable().optional(),
  weight: z.number().min(30).max(150).nullable().optional(),
  symptoms: z.array(z.string()).default([]),
  negative_symptoms: z.array(z.string()).optional(),
  uncertain_symptoms: z.array(z.string()).optional(),
  /** Problems outside the danger-sign list, as said (with an English label). Not used by the rules. */
  other_complaints: z.array(z.string().max(200)).max(12).optional(),
  reading_sources: z
    .record(z.string(), z.enum(["today", "mcp_card"]))
    .optional(),
  unclear_fields: z.array(z.string()).optional(),
  fetal_movement: z.enum(["reduced", "normal", "absent"]).nullable().optional(),
  oedema: z.boolean().nullable().optional(),
});
export type StructuredVisit = z.infer<typeof StructuredVisitSchema>;

// ============================================================
// MODELS
// ============================================================
export const FacilitySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  type: z.string(),
  district: z.string().nullable().optional(),
  state: z.string(),
  created_at: z.string(),
});
export type Facility = z.infer<typeof FacilitySchema>;

export const VillageSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  district: z.string().nullable().optional(),
  lat: z.number().nullable().optional(),
  lng: z.number().nullable().optional(),
  facility_id: z.string().uuid().nullable().optional(),
  created_at: z.string(),
});
export type Village = z.infer<typeof VillageSchema>;

export const ProfileSchema = z.object({
  id: z.string().uuid(),
  full_name: z.string(),
  role: UserRoleSchema,
  language: LanguageSchema,
  district: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  facility_id: z.string().uuid().nullable().optional(),
  village_id: z.string().uuid().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const AshaSchema = z.object({
  id: z.string().uuid(),
  profile_id: z.string().uuid().nullable().optional(),
  full_name: z.string(),
  language: LanguageSchema,
  village_id: z.string().uuid().nullable().optional(),
  facility_id: z.string().uuid().nullable().optional(),
  phone: z.string().nullable().optional(),
  anm_id: z.string().uuid().nullable().optional(),
  created_at: z.string(),
});
export type Asha = z.infer<typeof AshaSchema>;

export const BeneficiarySchema = z.object({
  id: z.string().uuid(),
  full_name: z.string(),
  household: z.string().nullable().optional(),
  native_names: z.record(LanguageSchema, z.string()).optional(),
  gestation_months: z.number().int().nullable().optional(),
  demo_consent: z.boolean().optional(),
  age: z.number().int().nullable().optional(),
  village_id: z.string().uuid().nullable().optional(),
  asha_id: z.string().uuid().nullable().optional(),
  phone: z.string().nullable().optional(),
  lmp: z.string().nullable().optional(),
  expected_dob: z.string().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type Beneficiary = z.infer<typeof BeneficiarySchema>;

export const VisitSchema = z.object({
  id: z.string().uuid(),
  client_id: z.string().uuid(),
  beneficiary_id: z.string().uuid().nullable().optional(),
  asha_id: z.string().uuid().nullable().optional(),
  visit_date: z.string(),
  raw_transcript: z.string().nullable().optional(),
  language: LanguageSchema,
  audio_path: z.string().nullable().optional(),
  structured: StructuredVisitSchema,
  field_confidence: z.record(z.string(), z.number()).default({}),
  corrections: z
    .record(
      z.string(),
      z.object({ original: z.unknown(), corrected: z.unknown() }),
    )
    .nullable()
    .optional(),
  confirmed_at: z.string().nullable().optional(),
  risk_level: RiskLevelSchema.nullable().optional(),
  assessment_incomplete: z.boolean().optional(),
  risk_reasons: z.array(z.string()).default([]),
  rule_version: z.string().default("1.0"),
  created_at: z.string(),
  synced_at: z.string().nullable().optional(),
});
export type Visit = z.infer<typeof VisitSchema>;

export const AlertSchema = z.object({
  id: z.string().uuid(),
  visit_id: z.string().uuid(),
  level: z.enum(["Refer", "Urgent"]),
  status: AlertStatusSchema,
  acknowledged_by: z.string().uuid().nullable().optional(),
  acknowledged_at: z.string().nullable().optional(),
  escalate_at: z.string().nullable().optional(),
  escalated_at: z.string().nullable().optional(),
  delivery_status: z
    .enum(["not_configured", "pending", "sent", "failed", "unknown"])
    .optional(),
  delivery_attempted_at: z.string().nullable().optional(),
  delivery_error: z.string().nullable().optional(),
  delivery_message_id: z.string().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type Alert = z.infer<typeof AlertSchema>;

export const AuditLogSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid().nullable().optional(),
  action: z.string(),
  table_name: z.string(),
  record_id: z.string().uuid().nullable().optional(),
  details: z.unknown().optional(),
  old_data: z.unknown().nullable().optional(),
  new_data: z.unknown().nullable().optional(),
  created_at: z.string(),
});
export type AuditLog = z.infer<typeof AuditLogSchema>;

// ============================================================
// MOCK DATA (shared across the whole app)
// ============================================================
export const MOCK_FACILITY_ID = "a0000000-0000-0000-0000-000000000001";
export const MOCK_ANM_ID = "c0000000-0000-0000-0000-000000000001";

export const MOCK_ASHAS: Asha[] = [
  {
    id: "d0000000-0000-0000-0000-000000000001",
    profile_id: "c0000000-0000-0000-0000-000000000002",
    full_name: "Rupali Patil",
    language: "mr",
    village_id: "b0000000-0000-0000-0000-000000000001",
    facility_id: MOCK_FACILITY_ID,
    anm_id: MOCK_ANM_ID,
    created_at: new Date().toISOString(),
  },
  {
    id: "d0000000-0000-0000-0000-000000000002",
    profile_id: "c0000000-0000-0000-0000-000000000003",
    full_name: "Lakshmi Gowda",
    language: "kn",
    village_id: "b0000000-0000-0000-0000-000000000002",
    facility_id: MOCK_FACILITY_ID,
    anm_id: MOCK_ANM_ID,
    created_at: new Date().toISOString(),
  },
  {
    id: "d0000000-0000-0000-0000-000000000003",
    profile_id: "c0000000-0000-0000-0000-000000000004",
    full_name: "Meena Devi",
    language: "hi",
    village_id: "b0000000-0000-0000-0000-000000000003",
    facility_id: MOCK_FACILITY_ID,
    anm_id: MOCK_ANM_ID,
    created_at: new Date().toISOString(),
  },
  {
    id: "d0000000-0000-0000-0000-000000000004",
    profile_id: "c0000000-0000-0000-0000-000000000005",
    full_name: "Selvi Murugan",
    language: "ta",
    village_id: "b0000000-0000-0000-0000-000000000004",
    facility_id: MOCK_FACILITY_ID,
    anm_id: MOCK_ANM_ID,
    created_at: new Date().toISOString(),
  },
];

export const MOCK_VILLAGES = [
  {
    id: "b0000000-0000-0000-0000-000000000001",
    name: "Rampur",
    lat: 18.5204,
    lng: 73.8567,
  },
  {
    id: "b0000000-0000-0000-0000-000000000002",
    name: "Shirur",
    lat: 18.8266,
    lng: 74.3661,
  },
  {
    id: "b0000000-0000-0000-0000-000000000003",
    name: "Wadgaon",
    lat: 18.683,
    lng: 73.7697,
  },
  {
    id: "b0000000-0000-0000-0000-000000000004",
    name: "Nimgaon",
    lat: 18.9105,
    lng: 74.1123,
  },
  {
    id: "b0000000-0000-0000-0000-000000000005",
    name: "Kharda",
    lat: 18.7441,
    lng: 73.9284,
  },
];
