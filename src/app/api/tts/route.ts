import { NextRequest, NextResponse } from "next/server";
import { rateLimited } from "@/lib/auth/rateLimit";
import { prepareForSpeech } from "@/lib/field/speech";
import type { Locale } from "@/lib/field/types";

const LANG_CODE_MAP: Record<string, string> = {
  mr: "mr-IN",
  hi: "hi-IN",
  kn: "kn-IN",
  ta: "ta-IN",
  en: "en-IN",
};

export async function POST(req: NextRequest) {
  const limited = await rateLimited(req, "sarvam");
  if (limited) return limited;
  try {
    const provider = (
      process.env.TTS_PROVIDER ||
      (process.env.SARVAM_API_KEY ? "sarvam" : "browser")
    ).toLowerCase();
    const apiKey = process.env.SARVAM_API_KEY || "";

    if (provider !== "sarvam" || !apiKey) {
      return NextResponse.json(
        { error: "Sarvam TTS is not configured" },
        { status: 503 },
      );
    }

    const body = await req.json();
    const text = typeof body.text === "string" ? body.text.trim() : "";
    const language: Locale =
      typeof body.language === "string" && body.language in LANG_CODE_MAP
        ? (body.language as Locale)
        : "mr";

    if (!text) {
      return NextResponse.json({ error: "text is required" }, { status: 400 });
    }

    const res = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: {
        "api-subscription-key": apiKey,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        text: prepareForSpeech(text, language).slice(0, 2400),
        language_code: LANG_CODE_MAP[language],
        model: "bulbul:v3",
        // Female voice; chosen by a TTS -> STT round trip in all five languages.
        speaker: process.env.SARVAM_TTS_SPEAKER || "kavya",
        pace: 0.95,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json(
        { error: `Sarvam TTS failed (${res.status}): ${errText}` },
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
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "TTS processing failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
