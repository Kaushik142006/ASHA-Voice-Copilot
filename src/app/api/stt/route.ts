import { PrismaSttAdapter } from "@/lib/gnani/speech";
import { NextRequest, NextResponse } from "next/server";
import { speechConfiguration } from "@/lib/stt/config";
import { BhashiniSttAdapter } from "@/lib/stt/bhashini";
import { rateLimited } from "@/lib/auth/rateLimit";
import { MockSttAdapter, SarvamSttAdapter } from "@/lib/stt";

// Speech and extraction calls can take several seconds; allow for them on Vercel.
export const maxDuration = 30;
export const dynamic = "force-dynamic";
export async function GET() {
  return NextResponse.json(speechConfiguration(), {
    headers: { "Cache-Control": "no-store" },
  });
}
export async function POST(req: NextRequest) {
  const limited = await rateLimited(req, "stt");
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

    if (!["en", "hi", "mr", "kn", "ta"].includes(language))
      return NextResponse.json(
        { error: "Unsupported language" },
        { status: 400 },
      );
    if (
      !(audioBlob instanceof Blob) ||
      !audioBlob.size ||
      audioBlob.size > 2_000_000
    )
      return NextResponse.json(
        { error: "Audio must be a nonempty file under 2 MB" },
        { status: 400 },
      );
    const config = speechConfiguration();
    if (!config.configured)
      return NextResponse.json(
        {
          error: "No speech provider configured; use browser speech or typing",
          provider: "none",
        },
        { status: 503 },
      );
    // Server configuration controls real audio. Mock fixtures are never an audio fallback.
    const adapter =
      config.provider === "prisma"
        ? new PrismaSttAdapter()
        : config.provider === "bhashini"
          ? new BhashiniSttAdapter()
          : new SarvamSttAdapter();
    const result = await adapter.transcribe(audioBlob, language);
    console.info("[/api/stt]", {
      provider: result.provider,
      language,
      bytes: audioBlob.size,
      transcriptLen: result.transcript.length,
    });
    // The raw vendor body stays on the server (benchmark diagnostics only).
    return NextResponse.json({
      transcript: result.transcript,
      language: result.language,
      provider: result.provider,
      model: result.provider === "prisma" ? "prisma-v3.0" : undefined,
      latencyMs: result.latencyMs,
    });
  } catch {
    // Provider bodies can contain credentials or echoed audio; never expose/log them.
    return NextResponse.json(
      {
        error: "Speech provider unavailable; try browser speech or typing",
        provider: "failed",
      },
      { status: 503 },
    );
  }
}
