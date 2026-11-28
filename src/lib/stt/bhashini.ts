import type { SttAdapter } from "@/lib/adapters";
import type { SttExecutionResult } from "./index";
import { z } from "zod";
const CONFIG_URL =
  "https://meity-auth.ulcacontrib.org/ulca/apis/v0/model/getModelsPipeline";
const ConfigSchema = z.object({
  pipelineResponseConfig: z.array(
    z.object({
      taskType: z.string(),
      config: z.array(
        z.object({
          serviceId: z.string().min(1),
          language: z.object({ sourceLanguage: z.string() }),
        }),
      ),
    }),
  ),
  pipelineInferenceAPIEndPoint: z.object({
    callbackUrl: z.string().url(),
    inferenceApiKey: z.object({
      name: z.literal("Authorization"),
      value: z.string().min(1),
    }),
  }),
});
const OutputSchema = z.object({
  taskType: z.literal("asr"),
  output: z.array(z.object({ source: z.string() })).min(1),
});
export function bhashiniConfigured() {
  return Boolean(
    process.env.BHASHINI_USER_ID &&
    process.env.BHASHINI_ULCA_API_KEY &&
    process.env.BHASHINI_PIPELINE_ID,
  );
}
/** Fixed-header WAV accepted by this app; never claim WebM bytes are WAV. */
export function validateBhashiniWav(bytes: ArrayBuffer) {
  const v = new DataView(bytes),
    s = (a: number, b: number) => new TextDecoder().decode(bytes.slice(a, b));
  if (
    bytes.byteLength < 46 ||
    bytes.byteLength > 44 + 46 * 32000 ||
    s(0, 4) !== "RIFF" ||
    s(8, 12) !== "WAVE" ||
    s(12, 16) !== "fmt " ||
    v.getUint32(16, true) !== 16 ||
    v.getUint16(20, true) !== 1 ||
    v.getUint16(22, true) !== 1 ||
    v.getUint32(24, true) !== 16000 ||
    v.getUint16(34, true) !== 16 ||
    s(36, 40) !== "data" ||
    v.getUint32(40, true) !== bytes.byteLength - 44 ||
    (bytes.byteLength - 44) % 2
  )
    throw new Error("Bhashini requires mono 16 kHz PCM WAV audio");
}
// Cache configuration only, never audio or transcripts. At most one entry per app language.
const configs = new Map<
  string,
  { expires: number; fingerprint: string; data: z.infer<typeof ConfigSchema> }
>();
export class BhashiniSttAdapter implements SttAdapter {
  async transcribe(
    audio: Blob | ArrayBuffer,
    language: string,
  ): Promise<SttExecutionResult> {
    if (!bhashiniConfigured())
      throw new Error("Bhashini credentials are not configured");
    if (!["en", "hi", "mr", "kn", "ta"].includes(language))
      throw new Error("Unsupported speech language");
    const bytes = audio instanceof Blob ? await audio.arrayBuffer() : audio;
    validateBhashiniWav(bytes);
    const start = Date.now(),
      signal = AbortSignal.timeout(7500),
      fingerprint = [
        process.env.BHASHINI_USER_ID,
        process.env.BHASHINI_ULCA_API_KEY,
        process.env.BHASHINI_PIPELINE_ID,
      ].join(":");
    let cached = configs.get(language);
    if (
      !cached ||
      cached.expires < Date.now() ||
      cached.fingerprint !== fingerprint
    ) {
      const response = await fetch(CONFIG_URL, {
        method: "POST",
        redirect: "error",
        signal,
        headers: {
          "Content-Type": "application/json",
          userID: process.env.BHASHINI_USER_ID!,
          ulcaApiKey: process.env.BHASHINI_ULCA_API_KEY!,
        },
        body: JSON.stringify({
          pipelineTasks: [
            {
              taskType: "asr",
              config: { language: { sourceLanguage: language } },
            },
          ],
          pipelineRequestConfig: {
            pipelineId: process.env.BHASHINI_PIPELINE_ID,
          },
        }),
      });
      if (!response.ok)
        throw new Error(`Bhashini configuration failed (${response.status})`);
      const parsed = ConfigSchema.safeParse(await response.json());
      if (!parsed.success)
        throw new Error("Invalid Bhashini configuration response");
      const endpoint = new URL(
        parsed.data.pipelineInferenceAPIEndPoint.callbackUrl,
      );
      if (
        endpoint.protocol !== "https:" ||
        endpoint.hostname !== "dhruva-api.bhashini.gov.in" ||
        endpoint.port ||
        endpoint.username ||
        endpoint.password ||
        endpoint.pathname !== "/services/inference/pipeline" ||
        endpoint.search ||
        endpoint.hash
      )
        throw new Error("Untrusted Bhashini inference endpoint");
      cached = { expires: Date.now() + 300000, fingerprint, data: parsed.data };
      configs.set(language, cached);
    }
    const config = cached.data,
      service = config.pipelineResponseConfig
        .find((t) => t.taskType === "asr")
        ?.config.find((c) => c.language.sourceLanguage === language);
    if (!service)
      throw new Error("Bhashini pipeline has no service for this language");
    const endpoint = config.pipelineInferenceAPIEndPoint;
    const response = await fetch(endpoint.callbackUrl, {
      method: "POST",
      redirect: "error",
      signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: endpoint.inferenceApiKey.value,
      },
      body: JSON.stringify({
        pipelineTasks: [
          {
            taskType: "asr",
            config: {
              language: { sourceLanguage: language },
              serviceId: service.serviceId,
              audioFormat: "wav",
              samplingRate: 16000,
            },
          },
        ],
        inputData: {
          audio: [{ audioContent: Buffer.from(bytes).toString("base64") }],
        },
      }),
    });
    if (!response.ok) {
      configs.delete(language);
      throw new Error(`Bhashini inference failed (${response.status})`);
    }
    const data = await response.json();
    const parsed = OutputSchema.safeParse(
      Array.isArray(data.pipelineResponse)
        ? data.pipelineResponse.find(
            (r: { taskType?: string }) => r.taskType === "asr",
          )
        : data,
    );
    if (!parsed.success)
      throw new Error("Invalid Bhashini transcript response");
    const transcript = parsed.data.output
      .map((o) => o.source.trim())
      .filter(Boolean)
      .join(" ");
    if (!transcript) throw new Error("Bhashini returned no speech");
    return {
      transcript,
      language,
      provider: "bhashini",
      latencyMs: Date.now() - start,
    };
  }
}
