import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { PrismaSttAdapter, timbreSynthesize, timbreVoice } from "./speech";
import { pcmWav } from "@/lib/demo/recordings";
import { speechConfiguration } from "@/lib/stt/config";
const wav = () => pcmWav([new Float32Array(1600)], 16000);
beforeEach(() => {
  vi.stubEnv("GNANI_API_KEY", "test-gnani-not-real");
  vi.stubEnv("STT_PROVIDER", "");
  vi.stubEnv("GNANI_TTS_MODEL", "");
  vi.stubEnv("GNANI_TTS_VOICE", "");
  vi.stubEnv("GNANI_TTS_VOICE_KN", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("selects Prisma with a Gnani key and sends the documented WAV multipart contract", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        transcript: "ಗರ್ಭಿಣಿಯ ತಿಂಗಳು 4",
        model: "prisma-v3.0",
      }),
    });
  vi.stubGlobal("fetch", fetcher);
  expect(speechConfiguration()).toMatchObject({
    provider: "prisma",
    configured: true,
    requiresWav: true,
  });
  const result = await new PrismaSttAdapter().transcribe(wav(), "kn");
  expect(result).toMatchObject({
    provider: "prisma",
    transcript: "ಗರ್ಭಿಣಿಯ ತಿಂಗಳು 4",
  });
  expect(result.confidence).toBeUndefined();
  const request = fetcher.mock.calls[0][1],
    form = request.body as FormData;
  expect(request.headers["X-API-Key-ID"]).toBe("test-gnani-not-real");
  expect(form.get("model")).toBe("prisma-v3.0");
  expect(form.get("language_code")).toBe("kn-IN,en-IN");
  expect(form.get("format")).toBe("transcribe");
  expect((form.get("audio_file") as File).name).toBe("visit.wav");
});
it("does not invent transcript on silence or accept truncated speech", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, transcript: "" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          transcript: "BP 120",
          truncated: true,
        }),
      }),
  );
  expect(
    (await new PrismaSttAdapter().transcribe(wav(), "kn")).transcript,
  ).toBe("");
  await expect(new PrismaSttAdapter().transcribe(wav(), "kn")).rejects.toThrow(
    "Incomplete",
  );
});
it("uses a model-compatible Kannada voice and returns playable WAV for Timbre", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue({ ok: true, arrayBuffer: async () => wav() });
  vi.stubGlobal("fetch", fetcher);
  const out = await timbreSynthesize("ಹಿಮೋಗ್ಲೋಬಿನ್ ಎಂಟು ಪಾಯಿಂಟ್ ಎರಡು", "kn");
  const request = JSON.parse(fetcher.mock.calls[0][1].body);
  expect(request).toMatchObject({
    model: "timbre-v3.0",
    voice: "Shruthi",
    language: "kn-IN",
    speed: 1,
    audio_config: { sample_rate: 24000, container: "wav" },
  });
  expect(out.provider).toBe("timbre");
  expect(Buffer.from(out.audioBase64, "base64").toString("ascii", 0, 4)).toBe(
    "RIFF",
  );
  vi.stubEnv("GNANI_TTS_MODEL", "timbre-v2.5");
  expect(timbreVoice("kn").voice).toBe("Saanvi");
});
it("reports missing keys and provider errors without echoing secret bodies", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue({
        ok: false,
        status: 403,
        text: async () => process.env.GNANI_API_KEY,
      }),
  );
  await expect(timbreSynthesize("ಪರಿಶೀಲಿಸಿ", "kn")).rejects.toThrow("403");
  vi.stubEnv("GNANI_API_KEY", "");
  expect(speechConfiguration()).toMatchObject({
    configured: false,
    provider: "browser",
  });
  await expect(timbreSynthesize("ಪರಿಶೀಲಿಸಿ", "kn")).rejects.toThrow(
    "not configured",
  );
});
