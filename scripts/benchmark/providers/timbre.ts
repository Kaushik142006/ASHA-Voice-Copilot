import { timbreVoice, GNANI_LANGUAGES } from "../../../src/lib/gnani/speech";
import type { Adapter, Lang } from "./types";
import { fetchTimed, missing } from "./shared";
const langCodes: Record<Lang, string> = {
  hi: "hi-IN",
  mr: "mr-IN",
  kn: "kn-IN",
  ta: "ta-IN",
};
export const timbre: Adapter = {
  id: "gnani-timbre-v3",
  kind: "tts",
  envKeys: ["GNANI_API_KEY"],
  missingReason: () => missing(["GNANI_API_KEY"]),
  async run(c) {
    if (c.mock)
      return {
        wav: Buffer.alloc(0),
        raw: { mock: true, provider: this.id },
        latencyMs: 0,
        firstAudioByteMs: 0,
      };
    const voice = timbreVoice(c.lang);
    const result = await fetchTimed(
      "https://api.vachana.ai/api/v1/tts/inference",
      {
        method: "POST",
        headers: {
          "X-API-Key-ID": process.env.GNANI_API_KEY!,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: c.text,
          model: "timbre-v3.0",
          voice: voice.voice,
          language: GNANI_LANGUAGES[c.lang],
          speed: 1,
          audio_config: {
            sample_rate: 24000,
            num_channels: 1,
            sample_width: 2,
            encoding: "linear_pcm",
            container: "wav",
          },
        }),
      },
    );
    if (
      !result.contentType.includes("audio") &&
      result.bytes.toString("ascii", 0, 4) !== "RIFF"
    )
      throw new Error("Timbre returned no WAV audio");
    return {
      wav: result.bytes,
      raw: {
        provider: this.id,
        model: voice.model,
        voice: voice.voice,
        language: langCodes[c.lang],
        contentType: result.contentType,
        bytes: result.bytes.length,
      },
      latencyMs: result.latencyMs,
      firstAudioByteMs: result.firstAudioByteMs,
    };
  },
};
