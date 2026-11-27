import {
  RULE_VERSION,
  BP_THRESHOLDS,
  HB_THRESHOLDS,
  DANGER_SYMPTOMS,
  HEADACHE_DANGER_COMBINATIONS,
} from "./thresholds";

export type RiskLevel = "Normal" | "Refer" | "Urgent";

export interface VisitRecord {
  bp_systolic?: number | null;
  bp_diastolic?: number | null;
  hemoglobin?: number | null;
  gestation_months?: number | null;
  symptoms?: string[];
  fetal_movement?: "reduced" | "normal" | "absent" | null;
}

export interface RiskResult {
  level: RiskLevel;
  reasons: string[];
  ruleVersion: string;
  notes?: string[];
}

/**
 * Evaluate a visit record and return a deterministic risk assessment.
 *
 * Rules evaluated in priority order:
 * 1. Any danger symptom                     → Urgent
 * 2. BP systolic >= 160 OR diastolic >= 110 → Urgent
 * 3. Hb < 7                                 → Urgent
 * 4. BP systolic >= 140 OR diastolic >= 90  → Refer
 * 5. Hb 7 to 9.9                            → Refer
 * 6. Everything else                         → Normal
 *    (Hb 10.0–10.9: Normal + mild anaemia note)
 *
 * The LLM never influences this function.
 * This function is pure and has zero side effects.
 */
export function evaluateVisit(record: VisitRecord): RiskResult {
  const reasons: string[] = [];
  const notes: string[] = [];
  let highestLevel: RiskLevel = "Normal";

  const symptoms = record.symptoms ?? [];
  const fetalMovement = record.fetal_movement;

  // ——————————————————————————————————————
  // 1. DANGER SYMPTOMS → Urgent
  // ——————————————————————————————————————
  for (const symptom of symptoms) {
    const normalised = symptom.toLowerCase().replace(/\s+/g, "_");
    if (DANGER_SYMPTOMS.includes(normalised)) {
      highestLevel = "Urgent";
      const reasonKey = `DANGER_SYMPTOM_${normalised.toUpperCase()}`;
      if (!reasons.includes(reasonKey)) reasons.push(reasonKey);
    }
  }

  // Headache + any danger companion → Urgent
  const hasHeadache = symptoms.some((s) => s.toLowerCase().includes("headache"));
  if (hasHeadache) {
    const hasDangerCompanion = symptoms.some((s) =>
      HEADACHE_DANGER_COMBINATIONS.includes(s.toLowerCase().replace(/\s+/g, "_"))
    );
    if (hasDangerCompanion) {
      highestLevel = "Urgent";
      if (!reasons.some((r) => r.startsWith("DANGER_SYMPTOM_HEADACHE"))) {
        reasons.push("DANGER_SYMPTOM_HEADACHE_WITH_COMPANION");
      }
    } else {
      // Isolated headache is a danger sign
      if (!reasons.some((r) => r.startsWith("DANGER_SYMPTOM_HEADACHE"))) {
        reasons.push("DANGER_SYMPTOM_HEADACHE");
        if (highestLevel === "Normal") highestLevel = "Urgent";
      }
    }
  }

  // Fetal movement
  if (fetalMovement === "reduced" || fetalMovement === "absent") {
    highestLevel = "Urgent";
    const reasonKey = `DANGER_SYMPTOM_FETAL_MOVEMENT_${fetalMovement.toUpperCase()}`;
    if (!reasons.includes(reasonKey)) reasons.push(reasonKey);
  }

  // ——————————————————————————————————————
  // 2. BP → Urgent / Refer
  // ——————————————————————————————————————
  const sys = record.bp_systolic;
  const dia = record.bp_diastolic;

  if (sys != null || dia != null) {
    const sysUrgent = sys != null && sys >= BP_THRESHOLDS.URGENT_SYSTOLIC;
    const diaUrgent = dia != null && dia >= BP_THRESHOLDS.URGENT_DIASTOLIC;

    if (sysUrgent || diaUrgent) {
      highestLevel = "Urgent";
      if (!reasons.includes("BP_URGENT")) reasons.push("BP_URGENT");
    } else {
      const sysRefer = sys != null && sys >= BP_THRESHOLDS.REFER_SYSTOLIC;
      const diaRefer = dia != null && dia >= BP_THRESHOLDS.REFER_DIASTOLIC;
      if (sysRefer || diaRefer) {
        if (highestLevel === "Normal") highestLevel = "Refer";
        if (!reasons.includes("BP_ELEVATED")) reasons.push("BP_ELEVATED");
      }
    }
  }

  // ——————————————————————————————————————
  // 3. Hb → Urgent / Refer
  // ——————————————————————————————————————
  const hb = record.hemoglobin;

  if (hb != null) {
    if (hb < HB_THRESHOLDS.URGENT_MAX) {
      highestLevel = "Urgent";
      if (!reasons.includes("HB_CRITICAL")) reasons.push("HB_CRITICAL");
    } else if (hb < HB_THRESHOLDS.REFER_MAX) {
      if (highestLevel === "Normal") highestLevel = "Refer";
      if (!reasons.includes("HB_LOW_REFER")) reasons.push("HB_LOW_REFER");
    } else if (hb >= HB_THRESHOLDS.MILD_ANAEMIA_MIN && hb <= HB_THRESHOLDS.MILD_ANAEMIA_MAX) {
      notes.push("MILD_ANAEMIA_ADVISE_IFA");
    }
  }

  return {
    level: highestLevel,
    reasons: [...new Set(reasons)],
    ruleVersion: RULE_VERSION,
    notes: notes.length > 0 ? notes : undefined,
  };
}
