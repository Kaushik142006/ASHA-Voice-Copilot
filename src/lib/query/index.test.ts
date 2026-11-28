import { describe, expect, it } from "vitest";
import {
  QueryFilterSchema,
  answerFromRows,
  parseQueryRules,
  runQuery,
  type QueryableVisit,
} from "./index";

const ctx = {
  patients: ["Sunita Shinde", "Anita Pawar", "Priya Shinde"],
  villages: ["Rampur", "Shirur"],
};
const now = Date.parse("2026-11-28T12:00:00Z");
const visit = (
  o: Partial<QueryableVisit> & { id: string },
): QueryableVisit => ({
  patient_name: "Sunita Shinde",
  village_name: "Rampur",
  asha_name: "Rupali Patil",
  visit_date: "2026-11-28T08:00:00Z",
  risk_level: "Normal",
  risk_reasons: [],
  structured: { symptoms: [] },
  ...o,
});
const visits = [
  visit({
    id: "1",
    risk_level: "Refer",
    structured: {
      bp_systolic: 135,
      bp_diastolic: 88,
      hemoglobin: 8.2,
      symptoms: [],
    },
  }),
  visit({
    id: "2",
    patient_name: "Anita Pawar",
    risk_level: "Urgent",
    structured: {
      bp_systolic: 152,
      bp_diastolic: 104,
      symptoms: ["severe_headache"],
    },
  }),
  visit({
    id: "3",
    patient_name: "Priya Shinde",
    village_name: "Shirur",
    visit_date: "2026-10-01T08:00:00Z",
    structured: {
      bp_systolic: 118,
      bp_diastolic: 76,
      hemoglobin: 11.5,
      symptoms: [],
    },
  }),
];

describe("rule-based query parser", () => {
  it("matches a patient by first name only when unique", () => {
    expect(parseQueryRules("Sunita's last visit", ctx).patient).toBe(
      "Sunita Shinde",
    );
    expect(parseQueryRules("Shinde family visits", ctx).patient).toBeNull();
  });
  it("reads levels, villages, thresholds and time", () => {
    expect(
      parseQueryRules("Urgent cases in Shirur this week", ctx),
    ).toMatchObject({
      village: "Shirur",
      levels: ["Urgent"],
      since_days: 7,
    });
    expect(parseQueryRules("BP above 140", ctx).bp_systolic_min).toBe(140);
    expect(parseQueryRules("hb below 9", ctx).hb_max).toBe(9);
  });
});

describe("deterministic query execution", () => {
  const f = (o: object) => QueryFilterSchema.parse(o);
  it("filters by threshold and symptom", () => {
    expect(
      runQuery(f({ bp_systolic_min: 140 }), visits, [], now).map(
        (r) => r.visit_id,
      ),
    ).toEqual(["2"]);
    expect(
      runQuery(f({ symptom: "severe_headache" }), visits, [], now),
    ).toHaveLength(1);
    expect(runQuery(f({ since_days: 7 }), visits, [], now)).toHaveLength(2);
  });
  it("never widens an unknown name into all visits", () => {
    const filter = f({ unmatched_name: "Priyanka" });
    expect(runQuery(filter, visits, [], now)).toEqual([]);
    expect(answerFromRows(filter, [])).toContain("Priyanka");
  });
  it("builds the answer only from stored rows", () => {
    const filter = f({ intent: "patient_history", patient: "Sunita Shinde" });
    const answer = answerFromRows(filter, runQuery(filter, visits, [], now));
    expect(answer).toContain("BP 135/88");
    expect(answer).toContain("Hb 8.2");
    expect(answer).toContain("Refer");
  });
});
