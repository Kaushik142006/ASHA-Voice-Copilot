import { PrismaSttAdapter } from "../../../src/lib/gnani/speech";
import { performance } from "node:perf_hooks";
import type { Adapter } from "./types";
import { audioBuffer, missing, captureFetchResponse } from "./shared";
export const prisma: Adapter = {
  id: "gnani-prisma-v3",
  kind: "stt",
  envKeys: ["GNANI_API_KEY"],
  missingReason: () => missing(["GNANI_API_KEY"]),
  async run(c) {
    const t = performance.now();
    if (c.mock)
      return {
        text: c.text,
        raw: { mock: true, provider: this.id, transcript: c.text },
        latencyMs: 0,
      };
    const { value: r, raw } = await captureFetchResponse(() =>
      new PrismaSttAdapter().transcribe(audioBuffer(c.audio), c.lang),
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
