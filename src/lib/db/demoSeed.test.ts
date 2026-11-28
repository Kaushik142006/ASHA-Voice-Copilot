import { expect, it } from "vitest";
import { makeDemoSeed, fieldPatients } from "./demoSeed";
import { SnapshotSchema } from "./repository";
import { evaluateVisit } from "@/lib/risk";
it("has one valid fictional relational dataset with computed risks and empty confidence", () => {
  const now = new Date("2026-11-28T12:00:00Z"),
    s = SnapshotSchema.parse(makeDemoSeed(now));
  expect(s.beneficiaries).toHaveLength(25);
  expect(s.ashas).toHaveLength(4);
  expect(s.villages).toHaveLength(5);
  const counts = { Normal: 0, Refer: 0, Urgent: 0 };
  for (const v of s.visits) {
    const p = s.beneficiaries.find((b) => b.id === v.beneficiary_id)!;
    expect(v.asha_id).toBe(p.asha_id);
    expect(v.risk_level).toBe(evaluateVisit(v.structured).level);
    expect(v.risk_reasons).toEqual(evaluateVisit(v.structured).reasons);
    expect(v.field_confidence).toEqual({});
    expect(new Date(v.visit_date).getTime()).toBeLessThanOrEqual(now.getTime());
    expect(new Date(v.visit_date).getTime()).toBeGreaterThan(
      now.getTime() - 60 * 86400000,
    );
    counts[v.risk_level!]++;
  }
  expect(counts).toEqual({ Normal: 70, Refer: 20, Urgent: 10 });
  expect(fieldPatients(s).map((p) => p.id)).toEqual(
    s.beneficiaries.map((p) => p.id),
  );
  for (const alert of s.alerts)
    expect(s.visits.find((v) => v.id === alert.visit_id)?.risk_level).toBe(
      alert.level,
    );
});
it("moves dates with the requested day instead of embedding calendar dates", () => {
  const a = makeDemoSeed(new Date("2026-11-28T12:00:00Z")),
    b = makeDemoSeed(new Date("2026-11-29T12:00:00Z"));
  expect(
    new Date(b.visits[0].visit_date).getTime() -
      new Date(a.visits[0].visit_date).getTime(),
  ).toBe(86400000);
});
