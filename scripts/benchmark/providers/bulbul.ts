import type { Adapter, Lang } from "./types";
import { fetchTimed, missing } from "./shared";
const lc: Record<Lang, string> = {
  hi: "hi-IN",
  mr: "mr-IN",
  kn: "kn-IN",
  ta: "ta-IN",
};
export const bulbul: Adapter = {
  id: "sarvam-bulbul-v3",
  kind: "tts",
  envKeys: ["SARVAM_API_KEY"],
  missingReason: () => missing(["SARVAM_API_KEY"]),
  async run(c) {
    if (c.mock)
      return {
        wav: Buffer.alloc(0),
        raw: { mock: true, provider: this.id, model: "bulbul:v3" },
        latencyMs: 0,
        firstAudioByteMs: 0,
      };
    const r = await fetchTimed("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: {
        "api-subscription-key": process.env.SARVAM_API_KEY!,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: c.text,
        language_code: lc[c.lang],
        model: "bulbul:v3",
        speaker: c.lang === "kn" ? "neha" : "kavya",
        pace: 1.0,
      }),
    });
    const data = JSON.parse(r.bytes.toString());
    const wav = Buffer.from(data.audios?.[0] ?? "", "base64");
    if (!wav.length) throw new Error("Bulbul returned empty audio");
    return {
      wav,
      raw: {
        provider: this.id,
        model: "bulbul:v3",
        request_id: data.request_id ?? null,
        audioBytes: wav.length,
      },
      latencyMs: r.latencyMs,
      firstAudioByteMs: r.latencyMs,
    };
  },
};
