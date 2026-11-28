import { NextRequest, NextResponse } from "next/server";
import { rateLimited } from "@/lib/auth/rateLimit";
import {
  transcribeWithFallback,
  MockSttAdapter,
  SarvamSttAdapter,
} from "@/lib/stt";

export const dynamic = "force-dynamic";
export async function GET() {
  return NextResponse.json(
    {
      configured:
        !!process.env.SARVAM_API_KEY && process.env.STT_PROVIDER !== "mock",
      provider:
        process.env.SARVAM_API_KEY && process.env.STT_PROVIDER !== "mock"
          ? "sarvam"
          : "browser",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(req: NextRequest) {
  const limited = await rateLimited(req, "sarvam");
  if (limited) return limited;
  try {
    const contentType = req.headers.get("content-type") || "";

    let language = "mr";
    let preferredProvider = process.env.STT_PROVIDER || "mock";
    let scenario = "sunita";
    let audioBlob: Blob | null = null;
    let explicitDemo = false;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("audio") as Blob | null;
      explicitDemo =
        formData.get("provider") === "mock" &&
        typeof formData.get("scenario") === "string";
      language = (formData.get("language") as string) || "mr";
      preferredProvider =
        (formData.get("provider") as string) || preferredProvider;
      scenario = (formData.get("scenario") as string) || "sunita";

      if (file) {
        audioBlob = file;
      }
    } else {
      // JSON body option for text/mock testing
      const body = await req.json().catch(() => ({}));
      explicitDemo =
        body.provider === "mock" && typeof body.scenario === "string";
      language = body.language || "mr";
      preferredProvider = body.provider || preferredProvider;
      scenario = body.scenario || "sunita";
    }

    if (!audioBlob) {
      if (
        !explicitDemo ||
        preferredProvider !== "mock" ||
        !["sunita", "anita", "kavita", "pooja", "generic"].includes(scenario)
      )
        return NextResponse.json(
          {
            error:
              "Audio is required; demo fixtures must be requested explicitly",
            provider: "none",
          },
          { status: 400 },
        );
      // Explicit developer/demo fixtures are labelled mock. Never use these for actual audio.
      const mockAdapter = new MockSttAdapter(
        scenario as "sunita" | "anita" | "kavita" | "pooja" | "generic",
      );
      const result = await mockAdapter.transcribe(new ArrayBuffer(0), language);
      return NextResponse.json(result);
    }

    // Real audio must never get a canned demo transcript: refuse when no real provider is configured.
    const realProviderConfigured = Boolean(
      process.env.SARVAM_API_KEY ||
      process.env.OPENAI_API_KEY ||
      process.env.WISPR_FLOW_API_KEY,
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
    const message =
      error instanceof Error ? error.message : "STT Processing Failed";
    console.error("[/api/stt] Error:", message);
    return NextResponse.json(
      { error: message, provider: "failed" },
      { status: 500 },
    );
  }
}
