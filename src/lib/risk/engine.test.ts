import { describe, it, expect } from "vitest";
import { evaluateVisit } from "./engine";

describe("evaluateVisit — mock patients", () => {
  it("Sunita Shinde: BP 135/88, Hb 8.2 → Refer", () => {
    const result = evaluateVisit({ bp_systolic: 135, bp_diastolic: 88, hemoglobin: 8.2, gestation_months: 7, symptoms: [] });
    expect(result.level).toBe("Refer");
    expect(result.reasons).toContain("HB_LOW_REFER");
    expect(result.ruleVersion).toBe("1.0");
  });

  it("Anita Pawar: BP 152/104, headache → Urgent", () => {
    const result = evaluateVisit({ bp_systolic: 152, bp_diastolic: 104, hemoglobin: 9.1, symptoms: ["headache"] });
    expect(result.level).toBe("Urgent");
    expect(result.reasons.some((r) => r.startsWith("DANGER_SYMPTOM_HEADACHE"))).toBe(true);
  });

  it("Kavita Kamble: BP 118/76, Hb 11.2 → Normal", () => {
    const result = evaluateVisit({ bp_systolic: 118, bp_diastolic: 76, hemoglobin: 11.2, symptoms: [] });
    expect(result.level).toBe("Normal");
    expect(result.reasons).toHaveLength(0);
  });

  it("Pooja Jadhav: Hb 6.4 → Urgent", () => {
    const result = evaluateVisit({ bp_systolic: 120, bp_diastolic: 78, hemoglobin: 6.4, symptoms: [] });
    expect(result.level).toBe("Urgent");
    expect(result.reasons).toContain("HB_CRITICAL");
  });
});

describe("evaluateVisit — BP boundary values", () => {
  it("BP exactly 140/90 → Refer", () => {
    const result = evaluateVisit({ bp_systolic: 140, bp_diastolic: 90, symptoms: [] });
    expect(result.level).toBe("Refer");
    expect(result.reasons).toContain("BP_ELEVATED");
  });

  it("BP 139/89 → Normal", () => {
    const result = evaluateVisit({ bp_systolic: 139, bp_diastolic: 89, symptoms: [] });
    expect(result.level).toBe("Normal");
  });

  it("BP exactly 160/110 → Urgent", () => {
    const result = evaluateVisit({ bp_systolic: 160, bp_diastolic: 110, symptoms: [] });
    expect(result.level).toBe("Urgent");
    expect(result.reasons).toContain("BP_URGENT");
  });

  it("BP 159/109 → Refer", () => {
    const result = evaluateVisit({ bp_systolic: 159, bp_diastolic: 109, symptoms: [] });
    expect(result.level).toBe("Refer");
  });

  it("Systolic urgent, diastolic normal → Urgent", () => {
    const result = evaluateVisit({ bp_systolic: 165, bp_diastolic: 85, symptoms: [] });
    expect(result.level).toBe("Urgent");
  });

  it("Diastolic urgent, systolic normal → Urgent", () => {
    const result = evaluateVisit({ bp_systolic: 130, bp_diastolic: 115, symptoms: [] });
    expect(result.level).toBe("Urgent");
  });

  it("Systolic refer, diastolic normal → Refer", () => {
    const result = evaluateVisit({ bp_systolic: 142, bp_diastolic: 85, symptoms: [] });
    expect(result.level).toBe("Refer");
  });
});

describe("evaluateVisit — Hb boundary values", () => {
  it("Hb exactly 7.0 → Refer (not Urgent: boundary is < 7)", () => {
    const result = evaluateVisit({ hemoglobin: 7.0, symptoms: [] });
    expect(result.level).toBe("Refer");
    expect(result.reasons).toContain("HB_LOW_REFER");
  });

  it("Hb 6.9 → Urgent", () => {
    const result = evaluateVisit({ hemoglobin: 6.9, symptoms: [] });
    expect(result.level).toBe("Urgent");
    expect(result.reasons).toContain("HB_CRITICAL");
  });

  it("Hb exactly 10.0 → Normal (not < 10)", () => {
    const result = evaluateVisit({ hemoglobin: 10.0, symptoms: [] });
    expect(result.level).toBe("Normal");
  });

  it("Hb 9.9 → Refer", () => {
    const result = evaluateVisit({ hemoglobin: 9.9, symptoms: [] });
    expect(result.level).toBe("Refer");
    expect(result.reasons).toContain("HB_LOW_REFER");
  });

  it("Hb 10.5 → Normal with mild anaemia note", () => {
    const result = evaluateVisit({ hemoglobin: 10.5, symptoms: [] });
    expect(result.level).toBe("Normal");
    expect(result.notes).toContain("MILD_ANAEMIA_ADVISE_IFA");
  });

  it("Hb 11.0 → Normal, no notes", () => {
    const result = evaluateVisit({ hemoglobin: 11.0, symptoms: [] });
    expect(result.level).toBe("Normal");
    expect(result.notes).toBeUndefined();
  });
});

describe("evaluateVisit — danger symptoms", () => {
  it("severe_headache → Urgent", () => {
    const result = evaluateVisit({ symptoms: ["severe_headache"] });
    expect(result.level).toBe("Urgent");
  });

  it("bleeding → Urgent", () => {
    const result = evaluateVisit({ symptoms: ["bleeding"] });
    expect(result.level).toBe("Urgent");
  });

  it("reduced_fetal_movement → Urgent", () => {
    const result = evaluateVisit({ fetal_movement: "reduced", symptoms: [] });
    expect(result.level).toBe("Urgent");
    expect(result.reasons).toContain("DANGER_SYMPTOM_FETAL_MOVEMENT_REDUCED");
  });

  it("headache alone → Urgent", () => {
    const result = evaluateVisit({ bp_systolic: 120, bp_diastolic: 78, symptoms: ["headache"] });
    expect(result.level).toBe("Urgent");
  });

  it("headache + blurred_vision → Urgent", () => {
    const result = evaluateVisit({ symptoms: ["headache", "blurred_vision"] });
    expect(result.level).toBe("Urgent");
  });

  it("empty symptoms + normal BP + good Hb → Normal", () => {
    const result = evaluateVisit({ bp_systolic: 120, bp_diastolic: 76, hemoglobin: 11.5, symptoms: [] });
    expect(result.level).toBe("Normal");
    expect(result.reasons).toHaveLength(0);
  });
});

describe("evaluateVisit — combinations", () => {
  it("BP Urgent AND Hb Critical → Urgent with both reasons", () => {
    const result = evaluateVisit({ bp_systolic: 165, bp_diastolic: 112, hemoglobin: 5.5, symptoms: [] });
    expect(result.level).toBe("Urgent");
    expect(result.reasons).toContain("BP_URGENT");
    expect(result.reasons).toContain("HB_CRITICAL");
  });

  it("BP Refer AND Hb Refer → Refer", () => {
    const result = evaluateVisit({ bp_systolic: 142, bp_diastolic: 92, hemoglobin: 8.5, symptoms: [] });
    expect(result.level).toBe("Refer");
    expect(result.reasons).toContain("BP_ELEVATED");
    expect(result.reasons).toContain("HB_LOW_REFER");
  });

  it("No data provided → Normal", () => {
    const result = evaluateVisit({ symptoms: [] });
    expect(result.level).toBe("Normal");
  });

  it("reasons array deduplicates", () => {
    const result = evaluateVisit({ symptoms: ["severe_headache"] });
    const unique = new Set(result.reasons);
    expect(unique.size).toBe(result.reasons.length);
  });
});
