import { evaluateVisit as evaluateExisting } from "@/lib/risk";
import type { RiskResult, VisitInput } from "./types";
export function toStructured(input: VisitInput) {
  return {
    gestation_months: input.gestation,
    bp_systolic: input.systolic,
    bp_diastolic: input.diastolic,
    hemoglobin: input.hb,
    symptoms: Object.entries(input.symptoms)
      .filter(([, v]) => v === "present")
      .map(([k]) =>
        k === "convulsions"
          ? "fits"
          : k === "unconsciousness"
            ? "unconscious"
            : k,
      ),
    negative_symptoms: Object.entries(input.symptoms)
      .filter(([, v]) => v === "absent")
      .map(([k]) => k),
    uncertain_symptoms: Object.entries(input.symptoms)
      .filter(([, v]) => v === "uncertain")
      .map(([k]) => k),
    other_complaints: (input.complaints ?? []).map((c) =>
      c.en && c.en.toLowerCase() !== c.said.toLowerCase()
        ? `${c.en} (${c.said})`
        : c.said || c.en,
    ),
    reading_sources: input.sources,
    unclear_fields: input.unclear,
    out_of_range_flags: [],
  };
}
export function evaluateVisit(input: VisitInput): RiskResult {
  const result = evaluateExisting(toStructured(input));
  const fields = ["gestation", "systolic", "diastolic", "hb"] as const;
  const fieldNames = {
    gestation_months: "gestation",
    bp_systolic: "systolic",
    bp_diastolic: "diastolic",
    hemoglobin: "hb",
  } as const;
  const invalid = (result.invalidFields ?? []).map(
    (field) => fieldNames[field as keyof typeof fieldNames],
  );
  return {
    level:
      result.level === "Urgent"
        ? "red"
        : result.level === "Refer"
          ? "amber"
          : "none",
    reasons: result.reasons.map((r) =>
      r.startsWith("BP_")
        ? "high_bp"
        : r.startsWith("HB_")
          ? "low_hb"
          : r.includes("FITS") || r.includes("SEIZURE")
            ? "convulsions"
            : r.includes("UNCONSCIOUS")
              ? "unconsciousness"
              : r.includes("HEADACHE")
                ? "severe_headache"
                : r.includes("FETAL_MOVEMENT")
                  ? "reduced_fetal_movement"
                  : r.replace("DANGER_SYMPTOM_", "").toLowerCase(),
    ),
    missing: fields.filter((f) => input[f] === null),
    invalid,
    incomplete:
      !!result.incomplete ||
      invalid.length > 0 ||
      input.unclear.length > 0 ||
      Object.values(input.symptoms).includes("uncertain") ||
      input.symptoms.face_hands_swelling === "present",
  };
}

const LEVEL_RANK = { none: 0, amber: 1, red: 2 } as const;
/**
 * Symptoms marked "uncertain" that would raise the risk level if present.
 * Derived from the rule engine, so it never drifts from the rules. These must be
 * answered yes/no before a visit can be confirmed (B23).
 */
export function uncertainDangerSymptoms(input: VisitInput) {
  const base =
    LEVEL_RANK[
      evaluateVisit({
        ...input,
        symptoms: Object.fromEntries(
          Object.entries(input.symptoms).map(([k, v]) => [
            k,
            v === "uncertain" ? "absent" : v,
          ]),
        ),
      }).level
    ];
  return (
    Object.entries(input.symptoms) as [keyof VisitInput["symptoms"], string][]
  )
    .filter(([, v]) => v === "uncertain")
    .map(([s]) => s)
    .filter(
      (s) =>
        LEVEL_RANK[
          evaluateVisit({
            ...input,
            symptoms: { ...input.symptoms, [s]: "present" },
          }).level
        ] > base,
    );
}
