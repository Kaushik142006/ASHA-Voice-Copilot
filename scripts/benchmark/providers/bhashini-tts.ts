import type { Adapter, Lang } from "./types";
import { fetchTimed, missing } from "./shared";
const langEnv: Record<Lang, string> = {
  hi: "BHASHINI_TTS_SERVICE_ID_HI",
  mr: "BHASHINI_TTS_SERVICE_ID_MR",
  kn: "BHASHINI_TTS_SERVICE_ID_KN",
  ta: "BHASHINI_TTS_SERVICE_ID_TA",
};
const base = [
  "BHASHINI_USER_ID",
  "BHASHINI_ULCA_API_KEY",
  "BHASHINI_PIPELINE_ID",
];
export const bhashiniTts: Adapter = {
  id: "bhashini-dhruva-tts",
  kind: "tts",
  envKeys: [...base, ...Object.values(langEnv)],
  missingReason: () => missing([...base, ...Object.values(langEnv)]),
  async run(c) {
    if (c.mock)
      return {
        wav: Buffer.alloc(0),
        raw: { mock: true, provider: this.id, serviceId: langEnv[c.lang] },
        latencyMs: 0,
        firstAudioByteMs: 0,
      };
    const service = process.env[langEnv[c.lang]]!;
    const h = {
      "Content-Type": "application/json",
      userID: process.env.BHASHINI_USER_ID!,
      ulcaApiKey: process.env.BHASHINI_ULCA_API_KEY!,
    };
    const cfg = await fetchTimed(
      "https://meity-auth.ulcacontrib.org/ulca/apis/v0/model/getModelsPipeline",
      {
        method: "POST",
        headers: h,
        body: JSON.stringify({
          pipelineTasks: [
            {
              taskType: "tts",
              config: { language: { sourceLanguage: c.lang } },
            },
          ],
          pipelineRequestConfig: {
            pipelineId: process.env.BHASHINI_PIPELINE_ID,
          },
        }),
      },
    );
    const config = JSON.parse(cfg.bytes.toString()),
      returned = config.pipelineResponseConfig
        ?.find((x: any) => x.taskType === "tts")
        ?.config?.find(
          (x: any) => x.language?.sourceLanguage === c.lang,
        )?.serviceId;
    if (returned !== service)
      throw new Error(
        `TTS service ID does not match pinned ${langEnv[c.lang]}`,
      );
    const ep = config.pipelineInferenceAPIEndPoint;
    if (
      ep?.callbackUrl !==
      "https://dhruva-api.bhashini.gov.in/services/inference/pipeline"
    )
      throw new Error("Untrusted Bhashini endpoint");
    const r = await fetchTimed(ep.callbackUrl, {
      method: "POST",
      headers: {
        Authorization: ep.inferenceApiKey.value,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        pipelineTasks: [
          {
            taskType: "tts",
            config: {
              language: { sourceLanguage: c.lang },
              serviceId: service,
              gender: "female",
              samplingRate: 16000,
              speed: 1,
            },
          },
        ],
        inputData: { input: [{ source: c.text }] },
      }),
    });
    const raw = JSON.parse(r.bytes.toString()),
      encoded = raw.pipelineResponse?.find((x: any) => x.taskType === "tts")
        ?.audio?.[0]?.audioContent;
    if (!encoded) throw new Error("Bhashini TTS returned no audio");
    const wav = Buffer.from(encoded, "base64");
    return {
      wav,
      raw: { provider: this.id, serviceId: service, audioBytes: wav.length },
      latencyMs: cfg.latencyMs + r.latencyMs,
      // Dhruva returns base64 audio inside JSON; audio bytes are available only
      // after the full JSON body is received and decoded.
      firstAudioByteMs: cfg.latencyMs + r.latencyMs,
    };
  },
};
