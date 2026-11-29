import { describe, it, expect } from "vitest";
import {
  normalizeText,
  editDistance,
  wer,
  cer,
  fieldExact,
  signScores,
  urgentScores,
  percentile,
  latencyStats,
  costPerVisit,
  seededRandom,
  bootstrapCI,
  safetyGate,
  weightedScore,
} from "../../scripts/benchmark/metrics";
import { evaluateVisit } from "../../src/lib/risk/engine";
import { extractReadings } from "../../src/lib/field/voice";
const signs = (
  expected: string[],
  actual: string[],
  expectedNegated: string[] = [],
  actualNegated: string[] = [],
) => ({ expected, actual, expectedNegated, actualNegated });
describe("benchmark normalization and edit metrics", () => {
  it("NFC composes Kannada characters", () =>
    expect(normalizeText("ಕನ್ನಡ")).toBe("ಕನ್ನಡ"));
  it("converts Devanagari digits", () =>
    expect(normalizeText("१२३")).toBe("123"));
  it("converts Kannada digits", () => expect(normalizeText("೧೨೩")).toBe("123"));
  it("converts Tamil digits", () => expect(normalizeText("௧௨௩")).toBe("123"));
  it("strips punctuation", () =>
    expect(normalizeText("BP, 120/80!")).toBe("bp 120/80"));
  it("edit distance exact", () => expect(editDistance(["a"], ["a"])).toBe(0));
  it("edit distance substitution", () =>
    expect(editDistance(["a"], ["b"])).toBe(1));
  it("edit distance insertion", () =>
    expect(editDistance(["a"], ["a", "b"])).toBe(1));
  it("edit distance deletion", () =>
    expect(editDistance(["a", "b"], ["a"])).toBe(1));
  it("WER exact is zero", () => expect(wer("BP 120/80", "BP 120/80")).toBe(0));
  it("WER substitution ratio", () =>
    expect(wer("one two", "one three")).toBe(0.5));
  it("WER empty ref", () => expect(wer("", "word")).toBe(1));
  it("CER exact is zero", () => expect(cer("ಕನ್ನಡ", "ಕನ್ನಡ")).toBe(0));
  it("CER counts characters after NFC", () =>
    expect(cer("abc", "adc")).toBeCloseTo(1 / 3));
});
describe("field, sign and risk scoring", () => {
  it("all numeric fields exact", () =>
    expect(
      Object.values(
        fieldExact(
          { systolic: 120, diastolic: 80, hb: 11, months: 6 },
          { systolic: 120, diastolic: 80, hb: 11, months: 6 },
        ),
      ).every(Boolean),
    ).toBe(true));
  it("detects one mismatched Hb", () =>
    expect(
      fieldExact(
        { systolic: 120, diastolic: 80, hb: 11, months: 6 },
        { systolic: 120, diastolic: 80, hb: 9, months: 6 },
      ).hb,
    ).toBe(false));
  it("per-sign recall and precision", () => {
    const x = signScores([
      signs(["bleeding"], ["bleeding"]),
      signs(["bleeding"], []),
      signs([], ["bleeding"]),
    ]);
    expect(x.perSign.bleeding.recall).toBe(0.5);
    expect(x.perSign.bleeding.precision).toBe(0.5);
  });
  it("macro averages active signs", () => {
    const x = signScores([signs(["bleeding", "fits"], ["bleeding"])]);
    expect(x.macro.recall).toBe(0.5);
  });
  it("micro aggregates true positives", () =>
    expect(signScores([signs(["bleeding"], ["bleeding"])]).micro.recall).toBe(
      1,
    ));
  it("negation miss is counted", () =>
    expect(
      signScores([signs([], [], ["bleeding"], [])]).negation.criticalMisses,
    ).toBe(1));
  it("negation true positive counted", () =>
    expect(
      signScores([signs([], [], ["bleeding"], ["bleeding"])]).negation.recall,
    ).toBe(1));
  it("urgent recall and false alarm", () =>
    expect(
      urgentScores([
        { expected: true, actual: true },
        { expected: true, actual: false },
        { expected: false, actual: true },
      ]),
    ).toMatchObject({ urgentRecall: 0.5, falseAlarmRate: 1 }));
  it("p50/p95 use nearest rank", () =>
    expect(latencyStats([1, 2, 3, 4]).p95).toBe(4));
  it("empty latency has null percentiles", () =>
    expect(percentile([], 0.5)).toBeNull());
  it("Sarvam visit cost uses published rates", () =>
    expect(costPerVisit(0.49, 3, 48)).toMatchObject({
      sttInr: 0.3675,
      ttsInr: 0.144,
      totalInr: 0.5115,
    }));
  it("unknown STT price remains unknown", () =>
    expect(costPerVisit("unknown", 3, 48).totalInr).toBe("unknown"));
  it("unknown TTS price remains unknown", () =>
    expect(costPerVisit(0.49, "unknown", 48).totalInr).toBe("unknown"));
  it("seeded random repeats", () => {
    const a = seededRandom(5),
      b = seededRandom(5);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it("speaker bootstrap is deterministic", () => {
    const rows = [
      { s: "a", v: 1 },
      { s: "a", v: 1 },
      { s: "b", v: 0 },
    ];
    const m = (r: typeof rows) => r.reduce((n, x) => n + x.v, 0) / r.length;
    expect(bootstrapCI(rows, (r) => r.s, m, 7, 200)).toEqual(
      bootstrapCI(rows, (r) => r.s, m, 7, 200),
    );
  });
  it("safety gate fails below threshold", () =>
    expect(safetyGate(0.89, 0).pass).toBe(false));
  it("safety gate fails any critical negation miss", () =>
    expect(safetyGate(1, 1).pass).toBe(false));
  it("safety gate passes recall threshold and negation", () =>
    expect(safetyGate(0.95, 0, 0.9).pass).toBe(true));
  it("weighted score uses 40/25/15/10/10", () =>
    expect(
      weightedScore({ safety: 1, field: 1, latency: 1, cost: 1, coverage: 1 }),
    ).toBe(1));
  it("weighted score refuses unknown rather than zero", () =>
    expect(
      weightedScore({
        safety: 1,
        field: 1,
        latency: 1,
        cost: null,
        coverage: 1,
      }),
    ).toBeNull());
  it("uses app extractor for negation", () =>
    expect(extractReadings("bleeding nahi hai").patch.symptoms?.bleeding).toBe(
      "absent",
    ));
  it("uses app deterministic risk rules for urgent BP", () =>
    expect(
      evaluateVisit({
        bp_systolic: 160,
        bp_diastolic: 110,
        hemoglobin: 11,
        gestation_months: 7,
      }).level,
    ).toBe("Urgent"));
  it("app rule treats low Hb as urgent", () =>
    expect(
      evaluateVisit({
        bp_systolic: 120,
        bp_diastolic: 80,
        hemoglobin: 6,
        gestation_months: 7,
      }).level,
    ).toBe("Urgent"));
});
