// Server-only Gnani REST transport. Keys and provider error bodies never reach the browser.
// Contract: https://docs.gnani.ai/api/STT/speech-to-text and /api/TTS/tts-inference
import type { SttAdapter } from "@/lib/adapters";
import type { SttExecutionResult } from "@/lib/stt";
import type { Locale } from "@/lib/field/types";
import { z } from "zod";
export const GNANI_LANGUAGES: Record<Locale, string> = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN",
  kn: "kn-IN",
  ta: "ta-IN",
};
export function gnaniConfigured() {
  return !!process.env.GNANI_API_KEY?.trim();
}
const key = () => {
  if (!gnaniConfigured()) throw new Error("Gnani key not configured");
  return process.env.GNANI_API_KEY!;
};
export class PrismaSttAdapter implements SttAdapter {
  async transcribe(
    audio: Blob | ArrayBuffer,
    language: string,
  ): Promise<SttExecutionResult> {
    const apiKey = key();
    if (!Object.prototype.hasOwnProperty.call(GNANI_LANGUAGES, language))
      throw new Error("Unsupported language");
    const bytes = audio instanceof Blob ? await audio.arrayBuffer() : audio;
    const view = new DataView(bytes);
    if (
      bytes.byteLength < 44 ||
      bytes.byteLength > 44 + 30 * 32000 ||
      new TextDecoder().decode(bytes.slice(0, 4)) !== "RIFF" ||
      new TextDecoder().decode(bytes.slice(8, 12)) !== "WAVE" ||
      view.getUint32(16, true) !== 16 ||
      view.getUint16(20, true) !== 1 ||
      view.getUint16(22, true) !== 1 ||
      view.getUint16(34, true) !== 16 ||
      view.getUint32(40, true) !== bytes.byteLength - 44 ||
      view.getUint32(24, true) !== 16000
    )
      throw new Error("Prisma expects the app’s mono 16 kHz WAV");
    const form = new FormData();
    form.append(
      "audio_file",
      new Blob([bytes], { type: "audio/wav" }),
      "visit.wav",
    );
    form.append("model", "prisma-v3.0");
    const locale = GNANI_LANGUAGES[language as Locale];
    form.append(
      "language_code",
      language === "en" ? locale : `${locale},en-IN`,
    );
    form.append("format", "transcribe"); // Digits simplify exact BP/Hb checks; code-mixed words remain supported.
    form.append(
      "keyterms",
      JSON.stringify(["BP", "haemoglobin", "ಹಿಮೋಗ್ಲೋಬಿನ್", "ಗರ್ಭಾವಸ್ಥೆ"]),
    );
    const start = Date.now();
    const response = await fetch("https://api.vachana.ai/stt/v3", {
      method: "POST",
      headers: { "X-API-Key-ID": apiKey },
      body: form,
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
    if (!response.ok)
      throw new Error(`Prisma request failed (${response.status})`);
    const responseBody: unknown = await response.json();
    const parsed = z
      .object({
        success: z.literal(true),
        transcript: z.string(),
        truncated: z.boolean().optional(),
      })
      .safeParse(responseBody);
    if (!parsed.success || parsed.data.truncated)
      throw new Error("Incomplete Prisma transcript; repeat a shorter answer");
    return {
      transcript: parsed.data.transcript.trim(),
      raw: responseBody,
      language,
      provider: "prisma",
      latencyMs: Date.now() - start,
    };
  }
}
const VOICES = {
  "timbre-v3.0": {
    en: "Sunaina",
    hi: "Lakshmi",
    mr: "Lakshmi",
    kn: "Shruthi",
    ta: "Kalpana",
  },
  "timbre-v2.5": {
    en: "Kaveri",
    hi: "Nalini",
    mr: "Zahira",
    kn: "Saanvi",
    ta: "Asmita",
  },
} as const;
export function timbreVoice(locale: Locale) {
  const model = process.env.GNANI_TTS_MODEL || "timbre-v3.0";
  if (!(model in VOICES)) throw new Error("Unsupported Timbre model");
  const voice =
    process.env[`GNANI_TTS_VOICE_${locale.toUpperCase()}`] ||
    process.env.GNANI_TTS_VOICE ||
    VOICES[model as keyof typeof VOICES][locale];
  return { model, voice };
}
export async function timbreSynthesize(text: string, locale: Locale) {
  const apiKey = key(),
    choice = timbreVoice(locale);
  const response = await fetch("https://api.vachana.ai/api/v1/tts/inference", {
    method: "POST",
    headers: { "X-API-Key-ID": apiKey, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(12000),
    redirect: "error",
    body: JSON.stringify({
      text,
      model: choice.model,
      voice: choice.voice,
      language: GNANI_LANGUAGES[locale],
      speed: 1.0,
      audio_config: {
        sample_rate: 24000,
        num_channels: 1,
        sample_width: 2,
        encoding: "linear_pcm",
        container: "wav",
      },
    }),
  });
  if (!response.ok)
    throw new Error(`Timbre request failed (${response.status})`);
  const bytes = await response.arrayBuffer();
  if (
    bytes.byteLength < 44 ||
    bytes.byteLength > 12_000_000 ||
    new TextDecoder().decode(bytes.slice(0, 4)) !== "RIFF" ||
    new TextDecoder().decode(bytes.slice(8, 12)) !== "WAVE"
  )
    throw new Error("Timbre returned invalid audio");
  return {
    audioBase64: Buffer.from(bytes).toString("base64"),
    contentType: "audio/wav",
    provider: "timbre",
    ...choice,
  };
}
