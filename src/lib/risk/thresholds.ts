/**
 * ASHA Voice Copilot — Risk Engine Thresholds
 *
 * ⚠️  IMPORTANT: These thresholds are for demonstration purposes only.
 *     Verify ALL values against current MoHFW/PMSMA guidelines before
 *     any clinical use. The rule_version must be bumped on every change.
 *
 * Sources to verify:
 * - Ministry of Health & Family Welfare (MoHFW) ANC guidelines
 * - Pradhan Mantri Surakshit Matritva Abhiyan (PMSMA) criteria
 * - WHO recommendations for antenatal care
 */

export const RULE_VERSION = "1.0";

export const BP_THRESHOLDS = {
  /** Urgent if systolic >= this */
  URGENT_SYSTOLIC: 160,
  /** Urgent if diastolic >= this */
  URGENT_DIASTOLIC: 110,
  /** Refer if systolic >= this (and < URGENT) */
  REFER_SYSTOLIC: 140,
  /** Refer if diastolic >= this (and < URGENT) */
  REFER_DIASTOLIC: 90,
} as const;

export const HB_THRESHOLDS = {
  /** Urgent if Hb < this (severe anaemia) */
  URGENT_MAX: 7.0,
  /** Refer if Hb >= this AND < REFER_MAX */
  REFER_MIN: 7.0,
  /** Refer if Hb < this */
  REFER_MAX: 10.0,
  /** Note: Hb 10.0–10.9 is Normal but needs monitoring */
  MILD_ANAEMIA_MIN: 10.0,
  MILD_ANAEMIA_MAX: 10.9,
} as const;

/** Symptoms that trigger Urgent regardless of BP/Hb */
export const DANGER_SYMPTOMS: readonly string[] = [
  "severe_headache",
  "headache_blurred_vision",
  "blurred_vision",
  "bleeding",
  "antepartum_hemorrhage",
  "reduced_fetal_movement",
  "absent_fetal_movement",
  "fits",
  "seizure",
  "eclampsia",
  "unconscious",
];

/** Symptoms used together with headache that elevate to Urgent */
export const HEADACHE_DANGER_COMBINATIONS: readonly string[] = [
  "blurred_vision",
  "visual_disturbance",
  "fits",
  "seizure",
];
