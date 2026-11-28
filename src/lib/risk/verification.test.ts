import { describe, it, expect } from "vitest";
import { ruleVerificationMatrix, verificationCases } from "./verification";
import { evaluateVisit } from "./engine";
import { RULE_VERSION } from "./thresholds";
describe("rule matrix traceability", () => {
  for (const c of verificationCases)
    it(c.id, () => {
      const result = evaluateVisit(c.input);
      expect(result.level).toBe(c.level);
      if (c.incomplete !== undefined)
        expect(result.incomplete).toBe(c.incomplete);
      if (c.note) expect(result.notes).toContain(c.note);
      for (const reason of c.reasons ?? [])
        expect(result.reasons).toContain(reason);
    });
  it("links every row to runnable case IDs and never invents clinical sign-off", () => {
    const ids = new Set(verificationCases.map((c) => c.id)),
      rows = ruleVerificationMatrix();
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
    for (const row of rows) {
      expect(row.tests.length).toBeGreaterThan(0);
      for (const id of row.tests) expect(ids.has(id)).toBe(true);
      expect(row.ruleVersion).toBe(RULE_VERSION);
      expect(row.reviewer).toBeNull();
      expect(row.reviewedAt).toBeNull();
    }
  });
});
