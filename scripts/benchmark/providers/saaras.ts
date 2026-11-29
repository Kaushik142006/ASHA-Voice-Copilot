import { SarvamSttAdapter } from "../../../src/lib/stt/index";
import { performance } from "node:perf_hooks";
import type { Adapter } from "./types";
import { audioBuffer, missing, captureFetchResponse } from "./shared";
export const saaras: Adapter = {
  id: "sarvam-saaras-v4",
  kind: "stt",
  envKeys: ["SARVAM_API_KEY"],
  missingReason: () => missing(["SARVAM_API_KEY"]),
  async run(c) {
    const t = performance.now();
    if (c.mock)
      return {
        text: c.text,
        raw: { mock: true, model: "saaras:v4", transcript: c.text },
        latencyMs: 0,
      };
    const { value: r, raw } = await captureFetchResponse(() =>
      new SarvamSttAdapter().transcribe(audioBuffer(c.audio), c.lang),
    );
    return {
      text: r.transcript,
      raw: {
        response: raw,
        provider: r.provider,
        language: r.language,
        transcript: r.transcript,
        latencyMs: r.latencyMs,
      },
      latencyMs: performance.now() - t,
    };
  },
};
