#!/usr/bin/env npx tsx
import fs from "node:fs/promises";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { extractReadings } from "../../src/lib/field/voice";
import { evaluateVisit } from "../../src/lib/risk/engine";
import {
  bootstrapCI,
  cer,
  costPerVisit,
  fieldExact,
  latencyStats,
  signScores,
  urgentScores,
  wer,
} from "./metrics";
import { normalizeWavBuffer, secretSafe } from "./providers/shared";
import { prisma } from "./providers/prisma";
import { saaras } from "./providers/saaras";
import { timbre } from "./providers/timbre";
import { bulbul } from "./providers/bulbul";
import type {
  Adapter,
  Lang,
  ClipInput,
  ProviderResult,
} from "./providers/types";

type Expected = {
  systolic: number | null;
  diastolic: number | null;
  hb: number | null;
  months: number | null;
  danger_signs: string[];
  negated_signs: string[];
};
type Script = {
  id: string;
  lang: Lang;
  text: string;
  expected: Expected;
  is_urgent: boolean;
};
type Scored = {
  clip: string;
  tts_provider: string;
  stt_provider: string;
  lang: Lang;
  speaker_id: string;
  failed: boolean;
  timeout?: boolean;
  error?: string;
  wer?: number;
  cer?: number;
  fields?: ReturnType<typeof fieldExact>;
  expected_danger?: string[];
  actual_danger?: string[];
  expected_negated?: string[];
  actual_negated?: string[];
  risk_level?: string;
  urgent_expected: boolean;
  urgent_actual?: boolean;
  latency_ms?: number;
};

const langs: Lang[] = ["hi", "mr", "kn", "ta"];
const sttProviders = [prisma, saaras];
const ttsProviders = [timbre, bulbul];
const seed = Number(value("--seed", "20261129"));
const limit = Number(value("--limit", "0")) || Infinity;
const selectedLangs = value("--langs", "hi,mr,kn,ta").split(",") as Lang[];
const allowCloudUpload = process.argv.includes("--allow-cloud-upload");

function value(name: string, fallback: string) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : fallback;
}
function loadDotEnv() {
  for (const file of [".env.local", ".env"]) {
    try {
      const contents = require("node:fs").readFileSync(file, "utf8");
      for (const line of contents.split(/\r?\n/)) {
        const match = line.match(
          /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/,
        );
        if (match && !process.env[match[1]])
          process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
      }
    } catch {}
  }
}
function csv(rows: Record<string, unknown>[]) {
  const keys = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const cell = (value: unknown) =>
    JSON.stringify(
      value && typeof value === "object"
        ? JSON.stringify(value)
        : (value ?? ""),
    );
  return (
    [
      keys.map((key) => cell(key)).join(","),
      ...rows.map((row) => keys.map((key) => cell(row[key])).join(",")),
    ].join("\n") + "\n"
  );
}
function safeFailure(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if ((error as { timeout?: boolean } | null)?.timeout) return "timeout";
  if (/^Prisma request failed \(\d{3}\)$/.test(message)) return message;
  if (message === "Prisma expects the app’s mono 16 kHz WAV") return message;
  if (/^HTTP \d{3}$/.test(message)) return message;
  if (/fetch failed/i.test(message)) return "network failure (fetch failed)";
  return "provider request failed";
}
async function withRetry(
  adapter: Adapter,
  input: ClipInput,
): Promise<ProviderResult> {
  let lastError: unknown;
  const started = performance.now();
  for (let attempt = 0; attempt < 2; attempt++) {
    let timer: NodeJS.Timeout | undefined;
    try {
      const result = await Promise.race([
        adapter.run(input),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () =>
              reject(Object.assign(new Error("timeout"), { timeout: true })),
            25_000,
          );
        }),
      ]);
      return {
        ...result,
        latencyMs: performance.now() - started,
        firstAudioByteMs: result.firstAudioByteMs,
      };
    } catch (error) {
      lastError = error;
      if (attempt === 0)
        await new Promise((resolve) => setTimeout(resolve, 250));
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  throw lastError;
}
function names(signs: string[]) {
  const aliases: Record<string, string> = {
    headache: "severe_headache",
    fits: "convulsions",
    seizure: "convulsions",
  };
  return [...new Set(signs.map((sign) => aliases[sign] ?? sign))];
}
function extract(text: string) {
  const { patch } = extractReadings(text);
  const symptoms = patch.symptoms ?? {};
  const danger = Object.entries(symptoms)
    .filter(([, status]) => status === "present")
    .map(([name]) => name);
  const negated = Object.entries(symptoms)
    .filter(([, status]) => status === "absent")
    .map(([name]) => name);
  const fetal = Object.entries(symptoms).find(
    ([name]) => name.includes("fetal") && name.includes("movement"),
  )?.[1];
  return {
    fields: {
      systolic: patch.systolic ?? null,
      diastolic: patch.diastolic ?? null,
      hb: patch.hb ?? null,
      months: patch.gestation ?? null,
    },
    danger,
    negated,
    fetal:
      fetal === "present" ? "reduced" : fetal === "absent" ? "absent" : null,
  } as const;
}
function readback(script: Script) {
  const e = script.expected;
  const text: Record<Lang, string> = {
    hi: `गर्भावस्था ${e.months} महीने, BP ${e.systolic} बाय ${e.diastolic}, हीमोग्लोबिन ${e.hb}.`,
    mr: `गर्भधारणा ${e.months} महिने, BP ${e.systolic} बाय ${e.diastolic}, हिमोग्लोबिन ${e.hb}.`,
    kn: `ಗರ್ಭಧಾರಣೆ ${e.months} ತಿಂಗಳು, ಬಿಪಿ ${e.systolic} ಬೈ ${e.diastolic}, ಹಿಮೋಗ್ಲೋಬಿನ್ ${e.hb}.`,
    ta: `கர்ப்பம் ${e.months} மாதம், BP ${e.systolic} பை ${e.diastolic}, ஹீமோகுளோபின் ${e.hb}.`,
  };
  return text[script.lang];
}
async function readScripts() {
  const scripts: Script[] = [];
  for (const lang of selectedLangs) {
    const rows = (await fs.readFile(`evaluation/scripts/${lang}.jsonl`, "utf8"))
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Script);
    if (rows.length !== 40)
      throw new Error(
        `Expected 40 fictional ${lang} scripts; found ${rows.length}`,
      );
    scripts.push(...rows);
  }
  const limited = limit === Infinity ? scripts : scripts.slice(0, limit);
  if (!limited.length) throw new Error("No fictional scripts selected");
  return limited;
}
function mean(values: (number | undefined)[]) {
  const valid = values.filter(
    (n): n is number => n !== undefined && Number.isFinite(n),
  );
  return valid.length
    ? valid.reduce((sum, value) => sum + value, 0) / valid.length
    : null;
}
function ci(rows: Scored[], metric: (sample: Scored[]) => number | null) {
  return bootstrapCI(rows, (row) => row.clip, metric, seed, 10_000);
}
function rowSigns(rows: Scored[]) {
  return rows.map((row) => ({
    expected: row.expected_danger ?? [],
    actual: row.actual_danger ?? [],
    expectedNegated: row.expected_negated ?? [],
    actualNegated: row.actual_negated ?? [],
  }));
}
function summarize(rows: Scored[], ttsId: string, sttId: string, lang: Lang) {
  const attempted = rows.filter(
    (row) =>
      row.tts_provider === ttsId &&
      row.stt_provider === sttId &&
      row.lang === lang,
  );
  const good = attempted.filter((row) => !row.failed);
  const signs = signScores(rowSigns(good));
  const urgent = urgentScores(
    good.map((row) => ({
      expected: row.urgent_expected,
      actual: row.urgent_actual ?? false,
    })),
  );
  const fields = ["systolic", "diastolic", "hb", "months"] as const;
  const fieldAccuracy = Object.fromEntries(
    fields.map((field) => [
      field,
      mean(good.map((row) => (row.fields?.[field] ? 1 : 0))),
    ]),
  );
  const fieldMean = mean(
    good.map(
      (row) => Object.values(row.fields ?? {}).filter(Boolean).length / 4,
    ),
  );
  const werCI = ci(good, (sample) => mean(sample.map((row) => row.wer)));
  const cerCI = ci(good, (sample) => mean(sample.map((row) => row.cer)));
  const fieldCI = ci(good, (sample) =>
    mean(
      sample.map(
        (row) => Object.values(row.fields ?? {}).filter(Boolean).length / 4,
      ),
    ),
  );
  const dangerCI = ci(
    good,
    (sample) => signScores(rowSigns(sample)).micro.recall,
  );
  const urgentCI = ci(
    good,
    (sample) =>
      urgentScores(
        sample.map((row) => ({
          expected: row.urgent_expected,
          actual: row.urgent_actual ?? false,
        })),
      ).urgentRecall,
  );
  const recall = signs.micro.recall;
  return {
    attempted: attempted.length,
    successful: good.length,
    failures: attempted.filter((row) => row.failed).length,
    timeouts: attempted.filter((row) => row.timeout).length,
    failure_rate: attempted.length
      ? attempted.filter((row) => row.failed).length / attempted.length
      : null,
    wer: mean(good.map((row) => row.wer)),
    wer_ci_95: { low: werCI.low, high: werCI.high },
    cer: mean(good.map((row) => row.cer)),
    cer_ci_95: { low: cerCI.low, high: cerCI.high },
    field_exact: fieldAccuracy,
    field_accuracy_mean: fieldMean,
    field_accuracy_ci_95: { low: fieldCI.low, high: fieldCI.high },
    danger_signs: signs,
    danger_recall_ci_95: { low: dangerCI.low, high: dangerCI.high },
    urgent,
    urgent_recall_ci_95: { low: urgentCI.low, high: urgentCI.high },
    latency_ms: latencyStats(good.map((row) => row.latency_ms ?? 0)),
    safety_gate: {
      pass:
        recall !== null && recall >= 0.9 && signs.negation.criticalMisses === 0,
      recall_threshold: 0.9,
      critical_negation_misses: signs.negation.criticalMisses,
    },
  };
}
function fmt(value: number | null | undefined, digits = 3) {
  return value === null || value === undefined
    ? "unknown"
    : value.toFixed(digits);
}

export async function runSyntheticMatrix() {
  loadDotEnv();
  if (!allowCloudUpload)
    throw new Error(
      "Synthetic provider calls require --allow-cloud-upload; only generated fictional scripts are sent.",
    );
  const scripts = await readScripts();
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dir = path.join("evaluation/results", stamp);
  await fs.mkdir(path.join(dir, "raw"), { recursive: true });
  await fs.mkdir(path.join(dir, "audio"), { recursive: true });
  const ttsRows: Record<string, unknown>[] = [];
  const rows: Scored[] = [];
  const skipped: { provider: string; reason: string }[] = [];
  const ttsFailures = new Map<string, number>();
  const sttFailures = new Map<string, number>();
  const stopped = new Set<string>();

  for (const provider of [...ttsProviders, ...sttProviders])
    if (provider.missingReason())
      skipped.push({
        provider: provider.id,
        reason: provider.missingReason()!,
      });

  for (const tts of ttsProviders) {
    if (tts.missingReason()) continue;
    for (const [scriptIndex, script] of scripts.entries()) {
      if (stopped.has(tts.id)) break;
      const outputFile = `${tts.id}-${script.id}`;
      let synthesized: ProviderResult;
      let normalizedAudio: Buffer;
      try {
        synthesized = await withRetry(tts, {
          id: script.id,
          lang: script.lang,
          text: script.text,
          audio: Buffer.alloc(0),
        });
        if (!synthesized.wav?.length)
          throw new Error("TTS returned empty audio");
        const original = synthesized.wav;
        normalizedAudio = normalizeWavBuffer(original);
        await fs.writeFile(
          path.join(dir, "audio", `${outputFile}-source.wav`),
          original,
        );
        await fs.writeFile(
          path.join(dir, "audio", `${outputFile}-16k.wav`),
          normalizedAudio,
        );
        await fs.writeFile(
          path.join(dir, "raw", `${outputFile}-tts.json`),
          JSON.stringify(secretSafe(synthesized.raw), null, 2),
        );
        ttsRows.push({
          clip: script.id,
          lang: script.lang,
          provider: tts.id,
          latency_ms: synthesized.latencyMs,
          first_audio_byte_ms:
            synthesized.firstAudioByteMs ?? synthesized.latencyMs,
          audio_file: `audio/${outputFile}-source.wav`,
          normalized_audio_file: `audio/${outputFile}-16k.wav`,
          failed: false,
        });
        ttsFailures.set(tts.id, 0);
      } catch (error) {
        const failure = (ttsFailures.get(tts.id) ?? 0) + 1;
        ttsFailures.set(tts.id, failure);
        ttsRows.push({
          clip: script.id,
          lang: script.lang,
          provider: tts.id,
          failed: true,
          error: safeFailure(error),
          timeout: (error as { timeout?: boolean } | null)?.timeout ?? false,
        });
        if (failure >= 2) stopped.add(tts.id);
        continue;
      }

      for (const stt of sttProviders) {
        const pairKey = `${tts.id}:${stt.id}`;
        if (stt.missingReason() || stopped.has(stt.id)) continue;
        try {
          const transcription = await withRetry(stt, {
            id: script.id,
            lang: script.lang,
            text: script.text,
            audio: normalizedAudio,
          });
          const parsed = extract(transcription.text ?? "");
          const risk = evaluateVisit({
            bp_systolic: parsed.fields.systolic,
            bp_diastolic: parsed.fields.diastolic,
            hemoglobin: parsed.fields.hb,
            gestation_months: parsed.fields.months,
            symptoms: parsed.danger,
            fetal_movement: parsed.fetal,
          });
          const expectedDanger = names(script.expected.danger_signs);
          const actualDanger = names(parsed.danger);
          const expectedNegated = names(script.expected.negated_signs);
          const actualNegated = names(parsed.negated);
          rows.push({
            clip: script.id,
            tts_provider: tts.id,
            stt_provider: stt.id,
            lang: script.lang,
            speaker_id: tts.id,
            failed: false,
            wer: wer(script.text, transcription.text ?? ""),
            cer: cer(script.text, transcription.text ?? ""),
            fields: fieldExact(script.expected, parsed.fields),
            expected_danger: expectedDanger,
            actual_danger: actualDanger,
            expected_negated: expectedNegated,
            actual_negated: actualNegated,
            risk_level: risk.level,
            urgent_expected: script.is_urgent,
            urgent_actual: risk.level === "Urgent",
            latency_ms: transcription.latencyMs,
          });
          await fs.writeFile(
            path.join(dir, "raw", `${tts.id}-${stt.id}-${script.id}-stt.json`),
            JSON.stringify(secretSafe(transcription.raw), null, 2),
          );
          sttFailures.set(stt.id, 0);
        } catch (error) {
          const failure = (sttFailures.get(stt.id) ?? 0) + 1;
          sttFailures.set(stt.id, failure);
          rows.push({
            clip: script.id,
            tts_provider: tts.id,
            stt_provider: stt.id,
            lang: script.lang,
            speaker_id: tts.id,
            failed: true,
            timeout: (error as { timeout?: boolean } | null)?.timeout ?? false,
            error: safeFailure(error),
            urgent_expected: script.is_urgent,
          });
          const raw = (error as (Error & { raw?: unknown }) | null)?.raw;
          if (raw !== undefined)
            await fs.writeFile(
              path.join(
                dir,
                "raw",
                `${tts.id}-${stt.id}-${script.id}-stt-error.json`,
              ),
              JSON.stringify(secretSafe(raw), null, 2),
            );
          if (failure >= 3) stopped.add(stt.id);
        }
      }
      if ((scriptIndex + 1) % 10 === 0 || scriptIndex + 1 === scripts.length)
        console.log(
          JSON.stringify({
            tts_provider: tts.id,
            scripts_processed: scriptIndex + 1,
            total_scripts: scripts.length,
            stt_rows_so_far: rows.length,
            failures: rows.filter((row) => row.failed).length,
            stopped_after_repeated_failures: [...stopped],
          }),
        );
    }
  }

  const perLanguage: Record<string, unknown> = {};
  const pairs: Record<string, unknown> = {};
  for (const tts of ttsProviders) {
    for (const stt of sttProviders) {
      const key = `${tts.id}:${stt.id}`;
      const langSummaries = selectedLangs.map((lang) => {
        const metric = summarize(rows, tts.id, stt.id, lang);
        perLanguage[`${key}:${lang}`] = metric;
        return metric;
      });
      const costByLang = Object.fromEntries(
        selectedLangs.map((lang) => {
          const scriptsForLang = scripts.filter(
            (script) => script.lang === lang,
          );
          const chars =
            mean(
              scriptsForLang.map((script) => [...readback(script)].length),
            ) ?? 0;
          const sttRate: number | "unknown" =
            stt.id === saaras.id ? 0.49 : "unknown";
          const ttsRate: number | "unknown" =
            tts.id === bulbul.id ? 3 : "unknown";
          return [lang, costPerVisit(sttRate, ttsRate, chars, 45)];
        }),
      );
      const allValues = Object.values(costByLang) as ReturnType<
        typeof costPerVisit
      >[];
      const gatePass =
        langSummaries.length > 0 &&
        langSummaries.every((summary: any) => summary.safety_gate.pass);
      pairs[key] = {
        source_tts: tts.id,
        speech_to_text: stt.id,
        relation:
          (tts.id === timbre.id && stt.id === prisma.id) ||
          (tts.id === bulbul.id && stt.id === saaras.id)
            ? "same-vendor"
            : "cross-vendor",
        safety_gate_pass: gatePass,
        costs_by_language: costByLang,
        mean_cost_per_visit_inr: mean(
          allValues.map((cost) =>
            typeof cost.totalInr === "number" ? cost.totalInr : undefined,
          ),
        ),
      };
    }
  }

  const summary = {
    created_at: new Date().toISOString(),
    label: "synthetic TTS audio, not real field speech",
    source:
      "fictional evaluation/scripts/*.jsonl; no non-fictional audio uploaded",
    extractor: "app deterministic extractReadings",
    risk_rules: "app evaluateVisit",
    bootstrap: {
      confidence: 0.95,
      resamples: 10000,
      seed,
      unit: "fictional script (paired clip), not human speaker",
    },
    scripts_selected: scripts.length,
    stt_rows: rows.length,
    tts_rows: ttsRows.length,
    skipped,
    stopped_after_repeated_failures: [...stopped],
    pair_summary: pairs,
    per_language: perLanguage,
    tts: Object.fromEntries(
      ttsProviders.map((provider) => [
        provider.id,
        {
          rows: ttsRows.filter(
            (row) => row.provider === provider.id && !row.failed,
          ).length,
          failures: ttsRows.filter(
            (row) => row.provider === provider.id && row.failed,
          ).length,
          latency_ms: latencyStats(
            ttsRows
              .filter((row) => row.provider === provider.id && !row.failed)
              .map((row) => Number(row.latency_ms)),
          ),
          first_audio_byte_ms: latencyStats(
            ttsRows
              .filter((row) => row.provider === provider.id && !row.failed)
              .map((row) => Number(row.first_audio_byte_ms)),
          ),
        },
      ]),
    ),
    decision:
      "No real-field winner: scripted synthetic speech cannot establish field performance.",
  };
  await fs.writeFile(
    path.join(dir, "per_clip.csv"),
    csv(rows as unknown as Record<string, unknown>[]),
  );
  await fs.writeFile(path.join(dir, "voice.csv"), csv(ttsRows));
  await fs.writeFile(
    path.join(dir, "summary.json"),
    JSON.stringify(summary, null, 2),
  );
  const report = [
    "# Synthetic TTS provider matrix",
    "",
    `**${summary.label}**. These are scripted, generated utterances, not human recordings or evidence of real ASHA speech accuracy. No provider winner is selected from this synthetic run.`,
    "",
    `Scripts: ${scripts.length}. STT rows: ${rows.length}. TTS rows: ${ttsRows.length}. Bootstrap intervals resample fictional script IDs (10,000 replicates, seed ${seed}); they do not estimate speaker or dialect variation.`,
    "",
    "## Results by language and provider pair",
    "",
    "|TTS source|STT provider|Lang|n|WER [95% CI]|CER [95% CI]|BP sys/dia exact|Hb exact|Months exact|Danger recall / precision|Urgent recall / false alarm|STT p50/p95 ms|Failure rate|Cost / visit INR|Gate|",
    "|---|---|---|---:|---|---|---|---:|---:|---|---|---|---:|---:|---|",
  ];
  for (const [key, metric] of Object.entries(perLanguage) as [string, any][]) {
    const [ttsId, sttId, lang] = key.split(":");
    const field = metric.field_exact;
    const cost = (pairs[`${ttsId}:${sttId}`] as any).costs_by_language[lang]
      .totalInr;
    report.push(
      `|${ttsId}|${sttId}|${lang}|${metric.successful}/${metric.attempted}|${fmt(metric.wer)} [${fmt(metric.wer_ci_95.low)}, ${fmt(metric.wer_ci_95.high)}]|${fmt(metric.cer)} [${fmt(metric.cer_ci_95.low)}, ${fmt(metric.cer_ci_95.high)}]|${fmt(field.systolic)}/${fmt(field.diastolic)}|${fmt(field.hb)}|${fmt(field.months)}|${fmt(metric.danger_signs.micro.recall)} / ${fmt(metric.danger_signs.micro.precision)} [${fmt(metric.danger_recall_ci_95.low)}, ${fmt(metric.danger_recall_ci_95.high)}]|${fmt(metric.urgent.urgentRecall)} / ${fmt(metric.urgent.falseAlarmRate)}|${fmt(metric.latency_ms.p50)}/${fmt(metric.latency_ms.p95)}|${fmt(metric.failure_rate)}|${typeof cost === "number" ? cost.toFixed(3) : "unknown"}|${metric.safety_gate.pass ? "pass" : "fail"}|`,
    );
  }
  report.push(
    "",
    "## Safety gate",
    "",
    "Pass requires at least 90% danger-sign recall for every language and zero missed critical negations. A pass on synthetic audio is only a harness result, not a clinical safety claim.",
    "",
    "## Notes",
    "",
    "Cost uses current documented estimates for 45 seconds of STT plus the generated read-back text length. Unknown vendor pricing is reported as unknown. Failures stop after three consecutive clip-level STT failures or two consecutive TTS failures; inspect `summary.json` for exact skip reasons.",
  );
  await fs.writeFile(path.join(dir, "report.md"), report.join("\n"));
  console.log(
    JSON.stringify(
      {
        result_dir: dir,
        scripts: scripts.length,
        tts_rows: ttsRows.length,
        stt_rows: rows.length,
        skipped,
        stopped_after_repeated_failures: [...stopped],
        decision: summary.decision,
      },
      null,
      2,
    ),
  );
  return {
    result_dir: dir,
    scripts: scripts.length,
    tts_rows: ttsRows.length,
    stt_rows: rows.length,
    skipped,
  };
}

if (process.argv[1]?.endsWith("synthetic-matrix.ts"))
  runSyntheticMatrix().catch((error) => {
    console.error(
      error instanceof Error ? error.message : "Synthetic matrix failed",
    );
    process.exitCode = 1;
  });
