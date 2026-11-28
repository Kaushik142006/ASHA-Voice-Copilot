import { NextRequest, NextResponse } from "next/server";
import {
  MockExtractAdapter,
  ClaudeExtractAdapter,
  SarvamExtractAdapter,
} from "@/lib/llm";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { transcript, language = "mr", provider = process.env.LLM_PROVIDER || "mock" } = body;

    if (!transcript || typeof transcript !== "string") {
      return NextResponse.json(
        { error: "transcript is required and must be a string." },
        { status: 400 }
      );
    }

    const normalizedProvider = String(provider).toLowerCase();
    const adapter =
      normalizedProvider === "sarvam" && process.env.SARVAM_API_KEY
        ? new SarvamExtractAdapter()
        : normalizedProvider === "claude" && process.env.ANTHROPIC_API_KEY
          ? new ClaudeExtractAdapter()
          : new MockExtractAdapter();

    const result = await adapter.extract(transcript, language);
    const usedProvider =
      adapter instanceof SarvamExtractAdapter
        ? "sarvam"
        : adapter instanceof ClaudeExtractAdapter
          ? "claude"
          : "mock";
    console.info("[/api/extract]", {
      provider: usedProvider,
      language,
      transcriptLen: transcript.length,
      fields: result.fields,
    });

    return NextResponse.json({
      ...result,
      provider: usedProvider,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Entity Extraction Failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
