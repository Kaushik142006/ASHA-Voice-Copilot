#!/usr/bin/env npx tsx
import fs from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { performance } from "node:perf_hooks";
import { extractReadings } from "../../src/lib/field/voice";
import { evaluateVisit } from "../../src/lib/risk/engine";
import {
  normalizeText,
  wer,
  cer,
  fieldExact,
  signScores,
  urgentScores,
  latencyStats,
  costPerVisit,
  bootstrapCI,
  safetyGate,
  weightedScore,
  seededRandom,
} from "./metrics";
import type {
  Adapter,
  Lang,
  ClipInput,
  ProviderResult,
} from "./providers/types";
import {
  secretSafe,
  textToWav,
  missing,
  normalizeWavBuffer,
} from "./providers/shared";
import { prisma } from "./providers/prisma";
import { saaras } from "./providers/saaras";
import { bhashiniAsr } from "./providers/bhashini-asr";
import { timbre } from "./providers/timbre";
import { bulbul } from "./providers/bulbul";
import { bhashiniTts } from "./providers/bhashini-tts";
const STT = [prisma, saaras, bhashiniAsr],
  TTS = [timbre, bulbul, bhashiniTts],
  LANGS: Lang[] = ["hi", "mr", "kn", "ta"];
type Expected = {
  systolic: number | null;
  diastolic: number | null;
  hb: number | null;
  months: number | null;
  danger_signs: string[];
  negated_signs: string[];
};
type Clip = {
  id: string;
  clip: string;
  lang: Lang;
  text?: string;
  reference_text: string;
  expected: Expected;
  speaker_id: string;
  is_urgent: boolean;
  cloud_upload_licensed?: boolean;
};
export type RunOptions = {
  dry: boolean;
  synthetic: boolean;
  allow: boolean;
  extractor: string;
  manifest: string;
  providers: string[];
  langs: Lang[];
  limit: number;
  seed: number;
};
function loadDotEnv() {
  for (const file of [".env.local", ".env"]) {
    try {
      const text = require("node:fs").readFileSync(file, "utf8");
      for (const line of text.split(/\r?\n/)) {
        const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
        if (m && !process.env[m[1]])
          process.env[m[1]] = m[2].replace(/^(['\"])(.*)\1$/, "$2");
      }
    } catch {}
  }
}
function args(): RunOptions {
  const a = process.argv.slice(2),
    get = (k: string, d: string) => {
      const i = a.indexOf(k);
      return i >= 0 ? a[i + 1] : d;
    };
  return {
    dry: a.includes("--dry-run"),
    synthetic: a.includes("--synthetic-live"),
    allow: a.includes("--allow-cloud-upload"),
    extractor: get("--extractor", "local"),
    manifest: get("--manifest", "evaluation/manifest.dry-run.json"),
    providers: get("--providers", "all").split(",").filter(Boolean),
    langs: get("--langs", "hi,mr,kn,ta").split(",") as Lang[],
    limit: Number(get("--limit", "0")) || Infinity,
    seed: Number(get("--seed", "20261129")),
  };
}
function normalizeAudio(file: string) {
  const out = spawnSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-i",
      file,
      "-ac",
      "1",
      "-ar",
      "16000",
      "-c:a",
      "pcm_s16le",
      "-f",
      "wav",
      "pipe:1",
    ],
    { maxBuffer: 32 * 1024 * 1024 },
  );
  if (out.status === 0 && out.stdout.length) return out.stdout;
  const raw = require("node:fs").readFileSync(file) as Buffer;
  return normalizeWavBuffer(raw);
}
function summaryExpected(e: Expected) {
  return {
    systolic: e.systolic,
    diastolic: e.diastolic,
    hb: e.hb,
    months: e.months,
  };
}
function localExtract(text: string) {
  const r = extractReadings(text),
    p = r.patch;
  const symptoms = p.symptoms ?? {};
  const danger = Object.entries(symptoms)
    .filter(([, v]) => v === "present")
    .map(([k]) => k);
  const neg = Object.entries(symptoms)
    .filter(([, v]) => v === "absent")
    .map(([k]) => k);
  const fetal = Object.entries(symptoms).find(
    ([k]) => k.includes("fetal") && k.includes("movement"),
  )?.[1];
  return {
    fields: {
      systolic: p.systolic ?? null,
      diastolic: p.diastolic ?? null,
      hb: p.hb ?? null,
      months: p.gestation ?? null,
    },
    danger,
    neg,
    unclear: r.unclear,
    fetal,
  };
}
type ExtractResult = ReturnType<typeof localExtract>;
async function extractFor(
  text: string,
  lang: Lang,
  mode: string,
): Promise<ExtractResult> {
  if (mode === "sarvam" && process.env.SARVAM_API_KEY) {
    const { SarvamExtractAdapter } = await import("../../src/lib/llm/index");
    const z = await new SarvamExtractAdapter().extract(text, lang);
    const f = z.fields;
    return {
      fields: {
        systolic: f.bp_systolic ?? null,
        diastolic: f.bp_diastolic ?? null,
        hb: f.hemoglobin ?? null,
        months: f.gestation_months ?? null,
      },
      danger: f.symptoms ?? [],
      neg: f.negative_symptoms ?? [],
      unclear: [],
      fetal: undefined,
    };
  }
  return localExtract(text);
}
async function withRetry(a: Adapter, c: ClipInput): Promise<ProviderResult> {
  let last: any;
  const overall = performance.now();
  for (let attempt = 0; attempt < 2; attempt++) {
    const attemptStart = performance.now();
    let timer: NodeJS.Timeout | undefined;
    try {
      const x = await Promise.race([
        a.run(c),
        new Promise<never>((_, rej) => {
          timer = setTimeout(
            () => rej(Object.assign(new Error("timeout"), { timeout: true })),
            25000,
          );
        }),
      ]);
      return {
        ...x,
        latencyMs: performance.now() - overall,
        firstAudioByteMs:
          x.firstAudioByteMs === undefined
            ? undefined
            : attemptStart - overall + x.firstAudioByteMs,
      };
    } catch (e) {
      last = e;
      if (attempt === 0) await new Promise((r) => setTimeout(r, 250));
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  throw last;
}
function csv(rows: any[]) {
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  return (
    [
      keys.map((q) => JSON.stringify(q)).join(","),
      ...rows.map((r) =>
        keys
          .map((k) =>
            JSON.stringify(
              typeof r[k] === "object" ? JSON.stringify(r[k]) : (r[k] ?? ""),
            ),
          )
          .join(","),
      ),
    ].join("\n") + "\n"
  );
}
export function safeFailureReason(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if ((error as { timeout?: boolean } | null)?.timeout) return "timeout";
  if (/^Prisma request failed \(\d{3}\)$/.test(message)) return message;
  if (
    message === "Prisma expects the app’s mono 16 kHz WAV" ||
    message === "Incomplete Prisma transcript; repeat a shorter answer" ||
    message === "Audio must be WAV or convertible by ffmpeg" ||
    message ===
      "Unsupported WAV; expected 16-bit PCM with one or two channels" ||
    message === "Prisma accepts audio clips up to 30 seconds"
  )
    return message;
  if (/^HTTP \d{3}$/.test(message)) return message;
  if (/fetch failed/i.test(message)) return "network failure (fetch failed)";
  return "provider request failed";
}
function signName(s: string) {
  const map: Record<string, string> = {
    severe_headache: "severe_headache",
    headache: "severe_headache",
    blurred_vision: "blurred_vision",
    bleeding: "bleeding",
    reduced_fetal_movement: "reduced_fetal_movement",
    absent_fetal_movement: "absent_fetal_movement",
    face_hands_swelling: "face_hands_swelling",
    fits: "convulsions",
    convulsions: "convulsions",
    seizure: "convulsions",
    high_fever: "high_fever",
    breathlessness: "breathlessness",
    unconsciousness: "unconsciousness",
  };
  return map[s] ?? s;
}
export async function runBenchmark(o: RunOptions = args()) {
  loadDotEnv();
  if (!["local", "sarvam"].includes(o.extractor))
    throw Error("--extractor must be local or sarvam");
  if (o.extractor === "sarvam" && !process.env.SARVAM_API_KEY)
    console.log("Skip Sarvam common extractor: missing SARVAM_API_KEY");
  const manifest = JSON.parse(await fs.readFile(o.manifest, "utf8")) as Clip[];
  const scriptRows = new Map<string, string>();
  for (const lang of LANGS) {
    try {
      for (const line of (
        await fs.readFile(`evaluation/scripts/${lang}.jsonl`, "utf8")
      )
        .split(/\r?\n/)
        .filter(Boolean)) {
        const r = JSON.parse(line);
        scriptRows.set(r.id, r.text);
      }
    } catch {}
  }
  for (const c of manifest) {
    // Older checked-in demo manifests used the clip filename as the script ID.
    if (!c.id) c.id = path.basename(c.clip, path.extname(c.clip));
    c.reference_text = scriptRows.get(c.id) ?? c.reference_text;
  }
  const selected = manifest.filter((c) => o.langs.includes(c.lang));
  const clips = o.limit === Infinity ? selected : selected.slice(0, o.limit);
  if (!o.dry && !o.allow)
    throw Error("Live provider runs require --allow-cloud-upload");
  if (
    !o.dry &&
    !o.synthetic &&
    clips.some((c) => c.cloud_upload_licensed !== true)
  )
    throw Error(
      "Live upload blocked: each manifest entry must have cloud_upload_licensed:true after licence and consent review",
    );
  const stamp = new Date().toISOString().replace(/[:.]/g, "-"),
    dir = path.join("evaluation/results", stamp);
  await fs.mkdir(path.join(dir, "raw"), { recursive: true });
  await fs.mkdir(path.join(dir, "audio"), { recursive: true });
  const chosen = STT.filter(
      (a) => o.providers.includes("all") || o.providers.includes(a.id),
    ),
    voices = TTS.filter(
      (a) => o.providers.includes("all") || o.providers.includes(a.id),
    );
  const sttRows: any[] = [],
    voiceRows: any[] = [],
    listenRows: any[] = [],
    skipped: any[] = [];
  for (const a of chosen)
    if (!o.dry && a.missingReason())
      skipped.push({ provider: a.id, reason: a.missingReason() });
  for (const a of voices)
    if (!o.dry && a.missingReason())
      skipped.push({ provider: a.id, reason: a.missingReason() });
  for (const c of clips) {
    let audio: Buffer;
    let syntheticVoice = "";
    try {
      if (o.dry) audio = Buffer.alloc(0);
      else if (o.synthetic) {
        if (!scriptRows.has(c.id))
          throw new Error(
            "synthetic mode accepts only the fictional JSONL scripts",
          );
        const synthesizer = [timbre, bulbul, bhashiniTts].find(
          (v) => !v.missingReason(),
        );
        if (!synthesizer)
          throw new Error("no configured TTS provider for synthetic audio");
        const spoken = await withRetry(synthesizer, {
          id: c.id,
          lang: c.lang,
          text: c.reference_text,
          audio: Buffer.alloc(0),
        });
        if (!spoken.wav?.length)
          throw new Error("synthetic voice returned no audio");
        await fs.writeFile(
          path.join(dir, "audio", `synthetic-${c.id}-source.wav`),
          spoken.wav,
        );
        audio = normalizeWavBuffer(spoken.wav);
        await fs.writeFile(
          path.join(dir, "audio", `synthetic-${c.id}-prisma-input.wav`),
          audio,
        );
        syntheticVoice = synthesizer.id;
        await fs.writeFile(
          path.join(dir, "audio", `synthetic-${c.id}.wav`),
          audio,
        );
        await fs.writeFile(
          path.join(dir, "raw", `synthetic-${c.id}.json`),
          JSON.stringify(secretSafe(spoken.raw), null, 2),
        );
      } else audio = normalizeAudio(c.clip);
    } catch (e) {
      sttRows.push({
        clip: c.id,
        lang: c.lang,
        failed: true,
        error: String(e),
      });
      continue;
    }
    const source: ClipInput = {
      id: c.id,
      lang: c.lang,
      text: c.reference_text,
      audio,
      mock: o.dry,
    };
    for (const a of chosen) {
      if (!o.dry && a.missingReason()) continue;
      try {
        const res = await withRetry(a, source),
          hyp = res.text ?? "",
          x = await extractFor(hyp, c.lang, o.extractor),
          risk = evaluateVisit({
            bp_systolic: x.fields.systolic,
            bp_diastolic: x.fields.diastolic,
            hemoglobin: x.fields.hb,
            gestation_months: x.fields.months,
            symptoms: x.danger,
            fetal_movement: undefined,
          }),
          exp = c.expected,
          sx = new Set(x.danger.map(signName)),
          en = new Set(exp.danger_signs.map(signName)),
          sn = new Set(x.neg.map(signName)),
          nn = new Set(exp.negated_signs.map(signName));
        const row = {
          clip: c.id,
          lang: c.lang,
          speaker_id: c.speaker_id,
          provider: a.id,
          transcript: hyp,
          wer: wer(c.reference_text, hyp),
          cer: cer(c.reference_text, hyp),
          field_exact: fieldExact(summaryExpected(exp), x.fields),
          danger_expected: [...en],
          danger_actual: [...sx],
          negated_expected: [...nn],
          negated_actual: [...sn],
          danger_tp: [...sx].filter((s) => en.has(s)).length,
          danger_fp: [...sx].filter((s) => !en.has(s)).length,
          danger_fn: [...en].filter((s) => !sx.has(s)).length,
          negation_misses: [...nn].filter((s) => !sn.has(s)),
          urgent_expected: c.is_urgent,
          urgent_actual: risk.level === "Urgent",
          risk_level: risk.level,
          latency_ms: res.latencyMs,
          timeout: false,
          failed: false,
          extractor: o.extractor,
          synthetic: !!o.synthetic,
          synthetic_voice: syntheticVoice || undefined,
        };
        sttRows.push(row);
        await fs.writeFile(
          path.join(dir, "raw", `${a.id}-${c.id}.json`),
          JSON.stringify(secretSafe(res.raw), null, 2),
        );
      } catch (e: any) {
        if (e?.raw !== undefined)
          await fs.writeFile(
            path.join(dir, "raw", `${a.id}-${c.id}-error.json`),
            JSON.stringify(secretSafe(e.raw), null, 2),
          );
        sttRows.push({
          clip: c.id,
          lang: c.lang,
          speaker_id: c.speaker_id,
          provider: a.id,
          failed: true,
          timeout: !!e?.timeout,
          error: safeFailureReason(e),
          latency_ms: e?.latencyMs ?? null,
        });
      }
    }
    for (const a of voices) {
      if (!o.dry && a.missingReason()) continue;
      const sentence = readback(c);
      try {
        const res = await withRetry(a, { ...source, text: sentence });
        const id = `${hash(`${o.seed}|${c.id}|${a.id}`)}`;
        const wav = res.wav?.length ? res.wav : textToWav(sentence);
        await fs.writeFile(path.join(dir, "audio", `${id}.wav`), wav);
        const meta = {
          clip: c.id,
          lang: c.lang,
          provider: a.id,
          latency_ms: res.latencyMs,
          first_audio_byte_ms: res.firstAudioByteMs ?? res.latencyMs,
          audio_file: `audio/${id}.wav`,
        };
        voiceRows.push(meta);
        listenRows.push({
          blind_id: `B-${hash(`${o.seed}|${c.id}|${a.id}`)}`,
          audio_file: meta.audio_file,
          lang: c.lang,
          naturalness_1_to_5: "",
          numbers_heard: "",
          listener_notes: "",
        });
        await fs.writeFile(
          path.join(dir, "raw", `${a.id}-${c.id}-tts.json`),
          JSON.stringify(secretSafe(res.raw), null, 2),
        );
      } catch (e: any) {
        voiceRows.push({
          clip: c.id,
          lang: c.lang,
          provider: a.id,
          failed: true,
          timeout: !!e?.timeout,
          error: safeFailureReason(e),
        });
      }
    }
  }
  function readback(c: Clip) {
    const e = c.expected;
    const templates: Record<Lang, string> = {
      hi: `गर्भावस्था ${e.months} महीने, BP ${e.systolic} बाय ${e.diastolic}, हीमोग्लोबिन ${e.hb}.`,
      mr: `गर्भधारणा ${e.months} महिने, BP ${e.systolic} बाय ${e.diastolic}, हिमोग्लोबिन ${e.hb}.`,
      kn: `ಗರ್ಭಧಾರಣೆ ${e.months} ತಿಂಗಳು, ಬಿಪಿ ${e.systolic} ಬೈ ${e.diastolic}, ಹಿಮೋಗ್ಲೋಬಿನ್ ${e.hb}.`,
      ta: `கர்ப்பம் ${e.months} மாதம், BP ${e.systolic} பை ${e.diastolic}, ஹீமோகுளோபின் ${e.hb}.`,
    };
    return templates[c.lang];
  }
  function costFor(id: string, readbackChars: number) {
    return id.includes("prisma")
      ? costPerVisit("unknown", "unknown", readbackChars)
      : id.includes("saaras")
        ? costPerVisit(0.49, 3, readbackChars)
        : costPerVisit("unknown", "unknown", readbackChars);
  }
  function costScore(c: ReturnType<typeof costPerVisit>) {
    return typeof c.totalInr === "number" ? 1 / (1 + c.totalInr) : null;
  }
  function hash(s: string) {
    let h = 2166136261;
    for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return (h >>> 0).toString(36);
  }
  const perLang: any = {};
  const readbackCharsByLang = Object.fromEntries(
    o.langs.map((lang) => {
      const counts = clips
        .filter((clip) => clip.lang === lang)
        .map((clip) => [...readback(clip)].length);
      return [
        lang,
        counts.length
          ? counts.reduce((sum, count) => sum + count, 0) / counts.length
          : 0,
      ];
    }),
  ) as Record<Lang, number>;
  for (const a of chosen) {
    for (const lang of o.langs) {
      const rs = sttRows.filter((r) => r.provider === a.id && r.lang === lang),
        ok = rs.filter((r) => !r.failed),
        danger = signScores(
          ok.map((r) => ({
            expected: r.danger_expected,
            actual: r.danger_actual,
            expectedNegated: r.negated_expected,
            actualNegated: r.negated_actual,
          })),
        ),
        urgent = urgentScores(
          ok.map((r) => ({
            expected: r.urgent_expected,
            actual: r.urgent_actual,
          })),
        ),
        gate = safetyGate(danger.micro.recall, danger.negation.criticalMisses);
      const ci = bootstrapCI(
        ok,
        (r) => r.speaker_id,
        (r) => {
          const x = signScores(
            r.map((z) => ({
              expected: z.danger_expected,
              actual: z.danger_actual,
              expectedNegated: z.negated_expected,
              actualNegated: z.negated_actual,
            })),
          ).micro.recall;
          return x;
        },
        o.seed,
        10000,
      );
      const lat = latencyStats(ok.map((r) => r.latency_ms));
      const f = ["systolic", "diastolic", "hb", "months"];
      const field = f.map((k) =>
        ok.length
          ? ok.filter((r) => r.field_exact[k]).length / ok.length
          : null,
      );
      perLang[`${a.id}:${lang}`] = {
        clips: rs.length,
        failures: rs.filter((r) => r.failed).length,
        timeouts: rs.filter((r) => r.timeout).length,
        failure_rate: rs.length
          ? rs.filter((r) => r.failed).length / rs.length
          : null,
        wer: ok.length ? ok.reduce((n, r) => n + r.wer, 0) / ok.length : null,
        cer: ok.length ? ok.reduce((n, r) => n + r.cer, 0) / ok.length : null,
        field_exact: Object.fromEntries(f.map((k, i) => [k, field[i]])),
        danger,
        urgent,
        latency_ms: lat,
        safety_gate: gate,
        danger_recall_ci: ci,
        field_accuracy_ci: bootstrapCI(
          ok,
          (r) => r.speaker_id,
          (r) => {
            const vals = r.flatMap(
              (z) => Object.values(z.field_exact) as boolean[],
            );
            return vals.length
              ? vals.filter(Boolean).length / vals.length
              : null;
          },
          o.seed,
          10000,
        ),
        cost_per_visit: costFor(a.id, readbackCharsByLang[lang] ?? 0),
        weighted_score: weightedScore({
          safety: danger.micro.recall,
          field: field.every((x) => x !== null)
            ? field.reduce((n, x) => n + x!, 0) / 4
            : null,
          latency: lat.p95 === null ? null : Math.max(0, 1 - lat.p95 / 10000),
          cost: costScore(costFor(a.id, readbackCharsByLang[lang] ?? 0)),
          coverage: 1,
        }),
      };
    }
  }
  const voiceSummary = Object.fromEntries(
    voices.flatMap((a) =>
      o.langs.map((lang) => {
        const rr = voiceRows.filter(
            (r) => r.provider === a.id && r.lang === lang,
          ),
          good = rr.filter((r) => !r.failed);
        return [
          `${a.id}:${lang}`,
          {
            clips: rr.length,
            failures: rr.filter((r) => r.failed).length,
            timeouts: rr.filter((r) => r.timeout).length,
            response_ms: latencyStats(good.map((r) => r.latency_ms)),
            first_audio_byte_ms: latencyStats(
              good.map((r) => r.first_audio_byte_ms),
            ),
          },
        ];
      }),
    ),
  );
  // Hide provider order and make the listening order reproducible for a run seed.
  const shuffle = seededRandom(o.seed);
  for (let i = listenRows.length - 1; i > 0; i--) {
    const j = Math.floor(shuffle() * (i + 1));
    [listenRows[i], listenRows[j]] = [listenRows[j], listenRows[i]];
  }
  const scorecard = Object.fromEntries(
    chosen.map((adapter) => {
      const rows = o.langs
        .map((lang) => perLang[`${adapter.id}:${lang}`])
        .filter(Boolean);
      const scores = rows
        .map((row) => row.weighted_score)
        .filter((score: number | null) => score !== null);
      return [
        adapter.id,
        {
          weights: {
            safety: 40,
            field_accuracy: 25,
            latency: 15,
            cost: 10,
            coverage: 10,
          },
          mean_weighted_score: scores.length
            ? scores.reduce((sum: number, score: number) => sum + score, 0) /
              scores.length
            : null,
          safety_gate_pass:
            rows.length > 0 && rows.every((row) => row.safety_gate.pass),
          languages_evaluated: rows.length,
        },
      ];
    }),
  );
  const charCounts = Object.values(readbackCharsByLang);
  const meanReadbackChars = charCounts.length
    ? charCounts.reduce((sum, count) => sum + count, 0) / charCounts.length
    : 0;
  const summary = {
    created_at: new Date().toISOString(),
    dry_run: o.dry,
    synthetic_live: o.synthetic,
    note: o.dry
      ? "Mock adapters echo manifest reference text; synthetic tones are not evidence of speech quality."
      : o.synthetic
        ? "Synthetic TTS audio only; not real speech evidence."
        : "",
    extractor:
      o.extractor === "sarvam" && process.env.SARVAM_API_KEY
        ? "sarvam-105b-conversations"
        : "app deterministic extractReadings",
    skipped,
    stt: perLang,
    voice: voiceSummary,
    scorecard,
    readback_characters_average: meanReadbackChars,
    voice_clips: voiceRows,
    cost: {
      gnani_prisma_plus_timbre: costPerVisit(
        "unknown",
        "unknown",
        meanReadbackChars,
      ),
      sarvam_saaras_plus_bulbul: costPerVisit(0.49, 3, meanReadbackChars),
      bhashini_dhruva: costPerVisit("unknown", "unknown", meanReadbackChars),
    },
    decision: "no winner: insufficient real, speaker-diverse recordings",
  };
  await fs.writeFile(path.join(dir, "per_clip.csv"), csv(sttRows));
  await fs.writeFile(path.join(dir, "voice.csv"), csv(voiceRows));
  await fs.writeFile(path.join(dir, "listener_blind.csv"), csv(listenRows));
  await fs.writeFile(
    path.join(dir, "summary.json"),
    JSON.stringify(summary, null, 2),
  );
  const lines = [
    "# Speech benchmark report",
    "",
    `Run: ${stamp}`,
    `Mode: ${summary.note}`,
    `Extractor: ${summary.extractor}`,
    "",
    "## Decision",
    "",
    `**${summary.decision}**`,
    "",
    "## Safety gate and weighted scorecard",
    "",
    "Gate: danger-sign recall must be at least 90% in every evaluated language, with zero missed critical negations. A gate failure makes a provider ineligible regardless of weighted score.",
    "",
    "Weights: safety 40, field accuracy 25, latency 15, cost 10, coverage 10. Unknown provider prices remain unknown. Mock and synthetic scores are harness checks only.",
    "",
    "|Provider|Weighted score|Safety gate|Languages|",
    "|---|---:|---|---:|",
  ];
  for (const [provider, row] of Object.entries(scorecard) as any)
    lines.push(
      `|${provider}|${fmt(row.mean_weighted_score)}|${row.safety_gate_pass ? "pass" : "fail"}|${row.languages_evaluated}|`,
    );
  lines.push(
    "",
    "## Per-language results",
    "",
    "|Provider|Lang|Clips|WER|CER|Sys/Dia exact|Hb exact|Months exact|Danger recall / precision|Negation misses|Urgent recall / false alarm|STT p50/p95 ms|Cost / visit (INR)|Failures|Gate|",
    "|---|---|---:|---:|---:|---|---:|---:|---|---:|---|---:|---:|---:|---|",
  );
  for (const [k, v] of Object.entries(perLang) as any)
    lines.push(
      `|${k.split(":")[0]}|${k.split(":")[1]}|${v.clips}|${fmt(v.wer)}|${fmt(v.cer)}|${fmt(v.field_exact.systolic)}/${fmt(v.field_exact.diastolic)}|${fmt(v.field_exact.hb)}|${fmt(v.field_exact.months)}|${fmt(v.danger.micro.recall)} / ${fmt(v.danger.micro.precision)}|${v.danger.negation.criticalMisses}|${fmt(v.urgent.urgentRecall)} / ${fmt(v.urgent.falseAlarmRate)}|${fmt(v.latency_ms.p50)}/${fmt(v.latency_ms.p95)}|${typeof v.cost_per_visit.totalInr === "number" ? v.cost_per_visit.totalInr.toFixed(3) : "unknown"}|${v.failures}|${v.safety_gate.pass ? "pass" : "fail"}|`,
    );
  lines.push(
    "",
    "## Voice read-back status",
    "",
    "See summary.json for per-language voice full-response and first-audio-byte p50/p95, failures, and each cost estimate using the actual generated read-back character count. The listener sheet is randomly ordered with the fixed run seed; use voice.csv only after listener ratings are complete.",
    "",
    "See summary.json for per-sign recall/precision, speaker-clustered 95% bootstrap confidence intervals, the 45-second STT plus read-back cost breakdown, and skipped-provider reasons. Mock/synthetic results are not evidence of real speech performance.",
  );
  await fs.writeFile(path.join(dir, "report.md"), lines.join("\n"));
  const result = {
    result_dir: dir,
    clips: clips.length,
    stt_rows: sttRows.length,
    voice_rows: voiceRows.length,
    skipped,
    decision: summary.decision,
  };
  console.log(JSON.stringify(result, null, 2));
  return result;
  function fmt(x: any) {
    return x === null || x === undefined
      ? "unknown"
      : typeof x === "number"
        ? x.toFixed(3)
        : x;
  }
}
if (process.argv[1]?.endsWith("/run.ts") || process.argv[1]?.endsWith("run.ts"))
  runBenchmark().catch((e) => {
    console.error(String(e));
    process.exitCode = 1;
  });
