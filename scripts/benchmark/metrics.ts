export type NumericFields = {
  systolic: number | null;
  diastolic: number | null;
  hb: number | null;
  months: number | null;
};
export type Signs = {
  expected: string[];
  actual: string[];
  expectedNegated: string[];
  actualNegated: string[];
};
const nativeDigits: Record<string, string> = {
  ...Object.fromEntries([...`०१२३४५६७८९`].map((d, i) => [d, String(i)])),
  ...Object.fromEntries([...`೦೧೨೩೪೫೬೭೮೯`].map((d, i) => [d, String(i)])),
  ...Object.fromEntries([...`௦௧௨௩௪௫௬௭௮௯`].map((d, i) => [d, String(i)])),
};
export function normalizeText(s: string) {
  return s
    .normalize("NFC")
    .replace(/[०-९೦-೯௦-௯]/g, (c) => nativeDigits[c] ?? c)
    .toLocaleLowerCase()
    .replace(/[.,!?;:'"“”‘’()[\]{}،؛।॥]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}
export function editDistance<T>(a: T[], b: T[]) {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array<number>(b.length + 1).fill(0),
  );
  for (let i = 0; i <= a.length; i++) d[i][0] = i;
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
  return d[a.length][b.length];
}
export function wer(ref: string, hyp: string) {
  const a = normalizeText(ref).split(" ").filter(Boolean),
    b = normalizeText(hyp).split(" ").filter(Boolean);
  return a.length ? editDistance(a, b) / a.length : b.length ? 1 : 0;
}
export function cer(ref: string, hyp: string) {
  const a = [...normalizeText(ref).replace(/\s/g, "")],
    b = [...normalizeText(hyp).replace(/\s/g, "")];
  return a.length ? editDistance(a, b) / a.length : b.length ? 1 : 0;
}
export function fieldExact(expected: NumericFields, actual: NumericFields) {
  return Object.fromEntries(
    (["systolic", "diastolic", "hb", "months"] as const).map((k) => [
      k,
      expected[k] === actual[k],
    ]),
  ) as Record<keyof NumericFields, boolean>;
}
export function signScores(rows: Signs[]) {
  const signs = [...new Set(rows.flatMap((r) => r.expected.concat(r.actual)))];
  const perSign = Object.fromEntries(
    signs.map((s) => {
      const tp = rows.filter(
          (r) => r.expected.includes(s) && r.actual.includes(s),
        ).length,
        fp = rows.filter(
          (r) => !r.expected.includes(s) && r.actual.includes(s),
        ).length,
        fn = rows.filter(
          (r) => r.expected.includes(s) && !r.actual.includes(s),
        ).length;
      return [
        s,
        {
          tp,
          fp,
          fn,
          recall: tp + fn ? tp / (tp + fn) : null,
          precision: tp + fp ? tp / (tp + fp) : null,
        },
      ];
    }),
  );
  const tp = Object.values(perSign).reduce((n, x) => n + x.tp, 0),
    fp = Object.values(perSign).reduce((n, x) => n + x.fp, 0),
    fn = Object.values(perSign).reduce((n, x) => n + x.fn, 0);
  const eligible = Object.values(perSign).filter((x) => x.recall !== null);
  return {
    perSign,
    micro: {
      tp,
      fp,
      fn,
      recall: tp + fn ? tp / (tp + fn) : null,
      precision: tp + fp ? tp / (tp + fp) : null,
    },
    macro: {
      recall: eligible.length
        ? eligible.reduce((n, x) => n + x.recall!, 0) / eligible.length
        : null,
      precision: eligible.length
        ? eligible.reduce((n, x) => n + (x.precision ?? 0), 0) / eligible.length
        : null,
    },
    negation: negationScores(rows),
  };
}
export function negationScores(rows: Signs[]) {
  let tp = 0,
    fp = 0,
    fn = 0;
  for (const r of rows) {
    for (const s of r.expectedNegated) {
      if (r.actualNegated.includes(s)) tp++;
      else fn++;
    }
    for (const s of r.actualNegated) if (!r.expectedNegated.includes(s)) fp++;
  }
  return {
    tp,
    fp,
    fn,
    recall: tp + fn ? tp / (tp + fn) : null,
    precision: tp + fp ? tp / (tp + fp) : null,
    criticalMisses: fn,
  };
}
export function urgentScores(rows: { expected: boolean; actual: boolean }[]) {
  const tp = rows.filter((r) => r.expected && r.actual).length,
    fn = rows.filter((r) => r.expected && !r.actual).length,
    fp = rows.filter((r) => !r.expected && r.actual).length,
    normal = rows.filter((r) => !r.expected).length;
  return {
    tp,
    fn,
    fp,
    urgentRecall: tp + fn ? tp / (tp + fn) : null,
    falseAlarmRate: normal ? fp / normal : null,
  };
}
export function percentile(values: number[], p: number) {
  if (!values.length) return null;
  const a = [...values].sort((x, y) => x - y);
  return a[Math.max(0, Math.ceil(p * a.length) - 1)];
}
export function latencyStats(ms: number[]) {
  return { p50: percentile(ms, 0.5), p95: percentile(ms, 0.95) };
}
export function costPerVisit(
  sttInrPerMinute: number | "unknown",
  ttsInrPerThousandChars: number | "unknown",
  readbackChars: number,
  speechSeconds = 45,
) {
  const stt =
      typeof sttInrPerMinute === "number"
        ? (sttInrPerMinute * speechSeconds) / 60
        : "unknown",
    tts =
      typeof ttsInrPerThousandChars === "number"
        ? (ttsInrPerThousandChars * readbackChars) / 1000
        : "unknown";
  return {
    sttInr: stt,
    ttsInr: tts,
    totalInr:
      typeof stt === "number" && typeof tts === "number"
        ? stt + tts
        : "unknown",
  };
}
export function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function bootstrapCI<T>(
  rows: T[],
  speaker: (r: T) => string,
  metric: (sample: T[]) => number | null,
  seed = 20261129,
  resamples = 10_000,
) {
  const groups = new Map<string, T[]>();
  for (const r of rows) {
    const k = speaker(r);
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const gs = [...groups.values()];
  if (!gs.length) return { low: null, high: null, estimate: null };
  const estimate = metric(rows),
    rand = seededRandom(seed),
    vals: number[] = [];
  for (let b = 0; b < resamples; b++) {
    const sample: T[] = [];
    for (let i = 0; i < gs.length; i++)
      sample.push(...gs[Math.floor(rand() * gs.length)]);
    const x = metric(sample);
    if (x !== null && Number.isFinite(x)) vals.push(x);
  }
  return {
    low: percentile(vals, 0.025),
    high: percentile(vals, 0.975),
    estimate,
    resamples: vals.length,
    seed,
  };
}
export function safetyGate(
  recall: number | null,
  criticalNegationMisses: number,
  threshold = 0.9,
) {
  return {
    pass:
      recall !== null && recall >= threshold && criticalNegationMisses === 0,
    threshold,
    criticalNegationMisses,
  };
}
export function weightedScore(input: {
  safety: number | null;
  field: number | null;
  latency: number | null;
  cost: number | null;
  coverage: number | null;
}) {
  const weights = {
    safety: 0.4,
    field: 0.25,
    latency: 0.15,
    cost: 0.1,
    coverage: 0.1,
  };
  const entries = Object.entries(weights) as [keyof typeof weights, number][];
  if (entries.some(([k]) => input[k] === null)) return null;
  return entries.reduce((n, [k, w]) => n + input[k]! * w, 0);
}
