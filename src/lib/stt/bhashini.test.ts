import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { BhashiniSttAdapter } from "./bhashini";
import { speechConfiguration } from "./config";
import { pcmWav } from "@/lib/demo/recordings";
import { transcribeWithFallback } from "./index";
const wav = () => pcmWav([new Float32Array(1600)], 16000);
const config = (
  callback = "https://dhruva-api.bhashini.gov.in/services/inference/pipeline",
) => ({
  pipelineResponseConfig: [
    {
      taskType: "asr",
      config: [{ serviceId: "test-asr", language: { sourceLanguage: "hi" } }],
    },
  ],
  pipelineInferenceAPIEndPoint: {
    callbackUrl: callback,
    inferenceApiKey: {
      name: "Authorization",
      value: "private-inference-test-token",
    },
  },
});
beforeEach(() => {
  vi.stubEnv("BHASHINI_USER_ID", "test-user");
  vi.stubEnv("BHASHINI_ULCA_API_KEY", crypto.randomUUID());
  vi.stubEnv("BHASHINI_PIPELINE_ID", "test-pipeline");
  vi.stubEnv("STT_PROVIDER", "bhashini");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("discovers language-specific ASR and sends true WAV bytes with server-only authorization", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce({ ok: true, json: async () => config() })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        pipelineResponse: [
          { taskType: "asr", output: [{ source: "हीमोग्लोबिन 6.4" }] },
        ],
      }),
    });
  vi.stubGlobal("fetch", fetcher);
  const result = await new BhashiniSttAdapter().transcribe(wav(), "hi");
  expect(result).toMatchObject({
    provider: "bhashini",
    language: "hi",
    transcript: "हीमोग्लोबिन 6.4",
  });
  expect(result.confidence).toBeUndefined();
  expect(
    JSON.parse(fetcher.mock.calls[0][1].body).pipelineTasks[0].config.language
      .sourceLanguage,
  ).toBe("hi");
  const req = fetcher.mock.calls[1][1],
    body = JSON.parse(req.body);
  expect(req.headers.Authorization).toBe("private-inference-test-token");
  expect(body.pipelineTasks[0].config).toMatchObject({
    serviceId: "test-asr",
    audioFormat: "wav",
    samplingRate: 16000,
  });
  expect(
    Buffer.from(body.inputData.audio[0].audioContent, "base64").toString(
      "ascii",
      0,
      4,
    ),
  ).toBe("RIFF");
  expect(JSON.stringify(result)).not.toContain("token");
});
it("rejects non-WAV and untrusted callback endpoints without sending inference credentials", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue({
      ok: true,
      json: async () => config("https://example.com/steal"),
    });
  vi.stubGlobal("fetch", fetcher);
  await expect(
    new BhashiniSttAdapter().transcribe(new ArrayBuffer(10), "hi"),
  ).rejects.toThrow("WAV");
  expect(fetcher).not.toHaveBeenCalled();
  await expect(
    new BhashiniSttAdapter().transcribe(wav(), "hi"),
  ).rejects.toThrow("Untrusted");
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it("fails honestly for missing credentials, unsupported languages and absent ASR output", async () => {
  vi.stubEnv("BHASHINI_ULCA_API_KEY", "");
  expect(speechConfiguration()).toMatchObject({
    configured: false,
    provider: "browser",
  });
  await expect(
    new BhashiniSttAdapter().transcribe(wav(), "hi"),
  ).rejects.toThrow("not configured");
  vi.stubEnv("BHASHINI_ULCA_API_KEY", "other-test-key");
  await expect(
    new BhashiniSttAdapter().transcribe(wav(), "xx"),
  ).rejects.toThrow("Unsupported");
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => config() })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          pipelineResponse: [{ taskType: "asr", output: [{ source: " " }] }],
        }),
      }),
  );
  await expect(
    new BhashiniSttAdapter().transcribe(wav(), "hi"),
  ).rejects.toThrow("no speech");
});
it("never turns an exhausted real-provider fallback into a mock transcript", async () => {
  for (const key of [
    "SARVAM_API_KEY",
    "BHASHINI_ULCA_API_KEY",
    "OPENAI_API_KEY",
    "WISPR_FLOW_API_KEY",
  ])
    vi.stubEnv(key, "");
  await expect(transcribeWithFallback(wav(), "hi")).rejects.toThrow("failed");
});
