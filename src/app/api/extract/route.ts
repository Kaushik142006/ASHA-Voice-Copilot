import { NextRequest, NextResponse } from "next/server";
import { rateLimited } from "@/lib/auth/rateLimit";
import {
  LocalExtractAdapter,
  ClaudeExtractAdapter,
  SarvamExtractAdapter,
} from "@/lib/llm";

// Speech and extraction calls can take several seconds; allow for them on Vercel.
export const maxDuration = 30;
export async function POST(req: NextRequest) {
  const limited = await rateLimited(req, "extract");
  if (limited) return limited;
  try {
    const body = await req.json();
    const {
      transcript,
      question,
      language = "mr",
      provider = process.env.LLM_PROVIDER ||
        (process.env.SARVAM_API_KEY ? "sarvam" : "mock"),
    } = body;

    if (!transcript || typeof transcript !== "string") {
      return NextResponse.json(
        { error: "transcript is required and must be a string." },
        { status: 400 },
      );
    }

    const normalizedProvider = String(provider).toLowerCase();
    const adapter =
      normalizedProvider === "sarvam" && process.env.SARVAM_API_KEY
        ? new SarvamExtractAdapter()
        : normalizedProvider === "claude" && process.env.ANTHROPIC_API_KEY
          ? new ClaudeExtractAdapter()
          : new LocalExtractAdapter();

    const result = await adapter.extract(
      transcript,
      language,
      typeof question === "string" ? question.slice(0, 300) : undefined,
    );
    const usedProvider =
      adapter instanceof SarvamExtractAdapter
        ? "sarvam"
        : adapter instanceof ClaudeExtractAdapter
          ? "claude"
          : "local";
    console.info("[/api/extract]", {
      provider: usedProvider,
      language,
      transcriptLen: transcript.length,
    });

    return NextResponse.json({
      ...result,
      provider: usedProvider,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Entity Extraction Failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
