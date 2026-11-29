import { gnaniConfigured, timbreSynthesize } from "@/lib/gnani/speech";
import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { rateLimited } from "@/lib/auth/rateLimit";
import { prepareForSpeech } from "@/lib/field/speech";

const LANG_CODE_MAP: Record<string, string> = {
  mr: "mr-IN",
  hi: "hi-IN",
  kn: "kn-IN",
  ta: "ta-IN",
  en: "en-IN",
};

// A full Kannada read-back takes Timbre 7–11 s; allow for it on Vercel.
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  const limited = await rateLimited(req, "tts");
  if (limited) return limited;
  try {
    const provider = (process.env.TTS_PROVIDER || "timbre").toLowerCase();
    const parsed = z
      .object({
        text: z.string().trim().min(1).max(2000),
        language: z.enum(["en", "hi", "mr", "kn", "ta"]),
      })
      .safeParse(await req.json().catch(() => null));
    if (!parsed.success)
      return NextResponse.json(
        {
          error: "Valid text (up to 2000 characters) and language are required",
        },
        { status: 400 },
      );
    const { text, language } = parsed.data;
    // Never slice a read-back: truncation could drop the final reading or its confirmation question.
    const spoken = prepareForSpeech(text, language);
    if (spoken.length > 2400)
      return NextResponse.json(
        { error: "Read-back is too long; shorten it and retry" },
        { status: 400 },
      );
    // Gnani Timbre is the production read-back: used whenever its key is present,
    // even if an older deployment still says TTS_PROVIDER=sarvam.
    if (gnaniConfigured())
      return NextResponse.json(await timbreSynthesize(spoken, language));
    const apiKey = process.env.SARVAM_API_KEY || "";
    if (provider !== "sarvam" || !apiKey)
      return NextResponse.json(
        {
          error:
            "Cloud read-back is not configured; browser voice fallback is active",
          provider: "browser",
          reason: "not_configured",
        },
        { status: 503 },
      );
    const res = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: {
        "api-subscription-key": apiKey,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        text: spoken,
        language_code: LANG_CODE_MAP[language],
        model: "bulbul:v3",
        // Female voice; chosen by a TTS -> STT round trip in all five languages.
        speaker:
          process.env[`SARVAM_TTS_SPEAKER_${language.toUpperCase()}`] ||
          process.env.SARVAM_TTS_SPEAKER ||
          (language === "kn" ? "neha" : "kavya"),
        pace: 1.0,
      }),
    });

    if (!res.ok) {
      return NextResponse.json(
        {
          error: "Read-back service unavailable",
          provider: "browser",
          reason: "provider_failed",
        },
        { status: 502 },
      );
    }

    const data = await res.json();
    const audioBase64 = data.audios?.[0];
    if (!audioBase64) {
      return NextResponse.json(
        { error: "Sarvam TTS returned no audio" },
        { status: 502 },
      );
    }

    return NextResponse.json({
      audioBase64,
      contentType: "audio/wav",
      provider: "sarvam",
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "Read-back service unavailable; use browser voice or review the displayed values",
        provider: "browser",
        reason: "provider_failed",
      },
      { status: 503 },
    );
  }
}
