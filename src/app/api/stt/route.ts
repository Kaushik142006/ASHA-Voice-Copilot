import { NextRequest, NextResponse } from "next/server";
import { transcribeWithFallback, MockSttAdapter, SarvamSttAdapter } from "@/lib/stt";

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";

    let language = "mr";
    let preferredProvider = process.env.STT_PROVIDER || "mock";
    let scenario = "sunita";
    let audioBlob: Blob | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("audio") as Blob | null;
      language = (formData.get("language") as string) || "mr";
      preferredProvider = (formData.get("provider") as string) || preferredProvider;
      scenario = (formData.get("scenario") as string) || "sunita";

      if (file) {
        audioBlob = file;
      }
    } else {
      // JSON body option for text/mock testing
      const body = await req.json().catch(() => ({}));
      language = body.language || "mr";
      preferredProvider = body.provider || preferredProvider;
      scenario = body.scenario || "sunita";
    }

    if (!audioBlob) {
      // Use mock adapter directly with requested scenario
      const mockAdapter = new MockSttAdapter(scenario as "sunita" | "anita" | "kavita" | "pooja" | "generic");
      const result = await mockAdapter.transcribe(new ArrayBuffer(0), language);
      return NextResponse.json(result);
    }

    // Real audio must never get a canned demo transcript: refuse when no real provider is configured.
    const realProviderConfigured = Boolean(
      process.env.SARVAM_API_KEY || process.env.OPENAI_API_KEY || process.env.WISPR_FLOW_API_KEY,
    );
    if (!realProviderConfigured) {
      return NextResponse.json(
        {
          error:
            "No speech-to-text provider is configured. Set SARVAM_API_KEY in .env (see docs/CONFIGURATION.md).",
          provider: "none",
        },
        { status: 503 },
      );
    }

    const result =
      preferredProvider.toLowerCase() === "sarvam" && process.env.SARVAM_API_KEY
        ? await new SarvamSttAdapter().transcribe(audioBlob, language)
        : await transcribeWithFallback(audioBlob, language, preferredProvider);
    console.info("[/api/stt]", {
      provider: result.provider,
      language,
      bytes: audioBlob.size,
      transcriptLen: result.transcript.length,
    });
    return NextResponse.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "STT Processing Failed";
    console.error("[/api/stt] Error:", message);
    return NextResponse.json(
      { error: message, provider: "failed" },
      { status: 500 }
    );
  }
}
