// Audit metadata only. This module neither changes thresholds nor asserts clinical approval.
import {
  BP_THRESHOLDS as BP,
  HB_THRESHOLDS as HB,
  DANGER_SYMPTOMS,
  HEADACHE_DANGER_COMBINATIONS,
  RULE_VERSION,
} from "./thresholds";
import type { VisitRecord, RiskLevel } from "./engine";
const guideline =
  "https://nhm.gov.in/images/pdf/programmes/maternal-health/guidelines/sba_guidelines_for_skilled_attendance_at_birth.pdf";
const source = (section: string, pdfPage: number, printedPage: number) => ({
  title: "MoHFW ANC / Skilled Attendance at Birth (April 2010)",
  url: `${guideline}#page=${pdfPage}`,
  section,
  pdfPage,
  printedPage,
});
export interface RuleVerification {
  id: string;
  group: "bp" | "hb" | "danger" | "movement" | "headache" | "priority";
  condition: string;
  output: RiskLevel | "Advisory" | "Incomplete";
  source: ReturnType<typeof source> | null;
  mapping: "reference" | "gap" | "software";
  note:
    | "bpNote"
    | "sysNote"
    | "hbNote"
    | "headacheNote"
    | "movementNote"
    | "softwareNote";
  reviewer: null;
  reviewedAt: null;
  tests: string[];
  ruleVersion: string;
}
const row = (
  id: string,
  group: RuleVerification["group"],
  condition: string,
  output: RuleVerification["output"],
  ref: RuleVerification["source"],
  mapping: RuleVerification["mapping"],
  note: RuleVerification["note"],
  tests: string[],
): RuleVerification => ({
  id,
  group,
  condition,
  output,
  source: ref,
  mapping,
  note,
  tests,
  reviewer: null,
  reviewedAt: null,
  ruleVersion: RULE_VERSION,
});
export function ruleVerificationMatrix(): RuleVerification[] {
  return [
    row(
      "BP_URGENT_SYS",
      "bp",
      `bp_systolic ≥ ${BP.URGENT_SYSTOLIC} mmHg`,
      "Urgent",
      source("Blood pressure", 31, 18),
      "gap",
      "sysNote",
      ["BP-U-SYS-160", "BP-U-SYS-159"],
    ),
    row(
      "BP_URGENT_DIA",
      "bp",
      `bp_diastolic ≥ ${BP.URGENT_DIASTOLIC} mmHg`,
      "Urgent",
      source("Table 2, E2", 50, 37),
      "reference",
      "bpNote",
      ["BP-U-DIA-110", "BP-U-DIA-109"],
    ),
    row(
      "BP_REFER_SYS",
      "bp",
      `bp_systolic ≥ ${BP.REFER_SYSTOLIC} mmHg; Urgent overrides`,
      "Refer",
      source("Blood pressure", 31, 18),
      "reference",
      "bpNote",
      ["BP-R-SYS-140", "BP-R-SYS-139"],
    ),
    row(
      "BP_REFER_DIA",
      "bp",
      `bp_diastolic ≥ ${BP.REFER_DIASTOLIC} mmHg; Urgent overrides`,
      "Refer",
      source("Blood pressure", 31, 18),
      "reference",
      "bpNote",
      ["BP-R-DIA-90", "BP-R-DIA-89"],
    ),
    row(
      "HB_URGENT",
      "hb",
      `0 < hemoglobin < ${HB.URGENT_MAX} g/dL`,
      "Urgent",
      source("Box 7", 42, 29),
      "reference",
      "softwareNote",
      ["HB-U-6.9", "HB-R-7.0"],
    ),
    row(
      "HB_REFER",
      "hb",
      `${HB.REFER_MIN} ≤ hemoglobin < ${HB.REFER_MAX} g/dL`,
      "Refer",
      source("Box 6", 37, 24),
      "gap",
      "hbNote",
      ["HB-R-7.0", "HB-R-9.9", "HB-N-10.0"],
    ),
    row(
      "HB_MILD_NOTE",
      "hb",
      `${HB.MILD_ANAEMIA_MIN} ≤ hemoglobin ≤ ${HB.MILD_ANAEMIA_MAX} g/dL; no other flag`,
      "Advisory",
      source("Box 6", 37, 24),
      "gap",
      "hbNote",
      ["HB-MILD-10.5"],
    ),
    ...DANGER_SYMPTOMS.map((s) =>
      row(
        `SYMPTOM_${s}`,
        "danger",
        `symptoms contains ${s}`,
        "Urgent",
        source("Box 7", 42, 29),
        s.includes("headache") || s === "blurred_vision" ? "gap" : "reference",
        s.includes("headache") || s === "blurred_vision"
          ? "headacheNote"
          : "softwareNote",
        [`SYM-${s}`],
      ),
    ),
    ...(["reduced", "absent"] as const).map((s) =>
      row(
        `MOVEMENT_${s}`,
        "movement",
        `fetal_movement = ${s}`,
        "Urgent",
        source("Foetal movements; Box 7", 36, 23),
        "reference",
        "movementNote",
        [`MOVE-${s}`],
      ),
    ),
    row(
      "HEADACHE_SUBSTRING",
      "headache",
      "symptoms contains any string matching “headache”",
      "Urgent",
      source("Box 7", 42, 29),
      "gap",
      "headacheNote",
      ["HEADACHE-ALONE"],
    ),
    ...HEADACHE_DANGER_COMBINATIONS.map((s) =>
      row(
        `HEADACHE_WITH_${s}`,
        "headache",
        `headache + ${s}`,
        "Urgent",
        source("Box 7", 42, 29),
        "reference",
        "headacheNote",
        [`HEADACHE-${s}`],
      ),
    ),
    row(
      "PRIORITY",
      "priority",
      "Urgent > Refer > Normal; all reasons retained",
      "Urgent",
      null,
      "software",
      "softwareNote",
      ["PRIORITY-ALL-REASONS"],
    ),
    row(
      "INCOMPLETE",
      "priority",
      "required reading missing / invalid → incomplete = true",
      "Incomplete",
      null,
      "software",
      "softwareNote",
      ["INCOMPLETE-MISSING", "INCOMPLETE-INVALID"],
    ),
    row(
      "NO_FLAG",
      "priority",
      "no matching flag; incomplete may still be true",
      "Normal",
      null,
      "software",
      "softwareNote",
      ["NO-FLAG"],
    ),
  ];
}
export interface VerificationCase {
  id: string;
  input: VisitRecord;
  level: RiskLevel;
  incomplete?: boolean;
  note?: string;
  reasons?: string[];
}
const base: VisitRecord = {
  bp_systolic: 118,
  bp_diastolic: 76,
  hemoglobin: 11.5,
  gestation_months: 7,
  symptoms: [],
};
const test = (
  id: string,
  input: Partial<VisitRecord>,
  level: RiskLevel,
  extra: Partial<VerificationCase> = {},
): VerificationCase => ({ id, input: { ...base, ...input }, level, ...extra });
export const verificationCases: VerificationCase[] = [
  test("BP-U-SYS-160", { bp_systolic: 160 }, "Urgent"),
  test("BP-U-SYS-159", { bp_systolic: 159 }, "Refer"),
  test("BP-U-DIA-110", { bp_diastolic: 110 }, "Urgent"),
  test("BP-U-DIA-109", { bp_diastolic: 109 }, "Refer"),
  test("BP-R-SYS-140", { bp_systolic: 140 }, "Refer"),
  test("BP-R-SYS-139", { bp_systolic: 139 }, "Normal"),
  test("BP-R-DIA-90", { bp_diastolic: 90 }, "Refer"),
  test("BP-R-DIA-89", { bp_diastolic: 89 }, "Normal"),
  test("HB-U-6.9", { hemoglobin: 6.9 }, "Urgent"),
  test("HB-R-7.0", { hemoglobin: 7 }, "Refer"),
  test("HB-R-9.9", { hemoglobin: 9.9 }, "Refer"),
  test("HB-N-10.0", { hemoglobin: 10 }, "Normal"),
  test("HB-MILD-10.5", { hemoglobin: 10.5 }, "Normal", {
    note: "MILD_ANAEMIA_ADVISE_IFA",
  }),
  ...DANGER_SYMPTOMS.map((s) => test(`SYM-${s}`, { symptoms: [s] }, "Urgent")),
  ...(["reduced", "absent"] as const).map((s) =>
    test(`MOVE-${s}`, { fetal_movement: s }, "Urgent"),
  ),
  test("HEADACHE-ALONE", { symptoms: ["headache"] }, "Urgent"),
  ...HEADACHE_DANGER_COMBINATIONS.map((s) =>
    test(`HEADACHE-${s}`, { symptoms: ["headache", s] }, "Urgent"),
  ),
  test(
    "PRIORITY-ALL-REASONS",
    { bp_systolic: 165, hemoglobin: 6.2, symptoms: ["bleeding"] },
    "Urgent",
    { reasons: ["BP_URGENT", "HB_CRITICAL", "DANGER_SYMPTOM_BLEEDING"] },
  ),
  test("INCOMPLETE-MISSING", { hemoglobin: null }, "Normal", {
    incomplete: true,
  }),
  test("INCOMPLETE-INVALID", { bp_systolic: 69 }, "Normal", {
    incomplete: true,
  }),
  test("NO-FLAG", {}, "Normal", { incomplete: false }),
];
