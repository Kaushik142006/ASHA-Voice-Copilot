import type { Adapter, Lang } from "./types";
import { fetchTimed, missing } from "./shared";
export const PINNED_ASR: Record<Lang, string> = {
  hi: "ai4bharat/conformer-hi-gpu--t4",
  mr: "ai4bharat/conformer-multilingual-indo_aryan-gpu--t4",
  kn: "ai4bharat/conformer-multilingual-dravidian-gpu--t4",
  ta: "ai4bharat/conformer-multilingual-dravidian-gpu--t4",
};
const keys = [
  "BHASHINI_USER_ID",
  "BHASHINI_ULCA_API_KEY",
  "BHASHINI_PIPELINE_ID",
];
export const bhashiniAsr: Adapter = {
  id: "bhashini-dhruva-asr",
  kind: "stt",
  envKeys: keys,
  missingReason: () => missing(keys),
  async run(c) {
    if (c.mock)
      return {
        text: c.text,
        raw: { mock: true, serviceId: PINNED_ASR[c.lang], transcript: c.text },
        latencyMs: 0,
      };
    const header = {
      "Content-Type": "application/json",
      userID: process.env.BHASHINI_USER_ID!,
      ulcaApiKey: process.env.BHASHINI_ULCA_API_KEY!,
    };
    const config = await fetchTimed(
      "https://meity-auth.ulcacontrib.org/ulca/apis/v0/model/getModelsPipeline",
      {
        method: "POST",
        headers: header,
        body: JSON.stringify({
          pipelineTasks: [
            {
              taskType: "asr",
              config: { language: { sourceLanguage: c.lang } },
            },
          ],
          pipelineRequestConfig: {
            pipelineId: process.env.BHASHINI_PIPELINE_ID,
          },
        }),
      },
    );
    const cfg = JSON.parse(config.bytes.toString());
    const service = cfg.pipelineResponseConfig
      ?.find((x: any) => x.taskType === "asr")
      ?.config?.find(
        (x: any) => x.language?.sourceLanguage === c.lang,
      )?.serviceId;
    if (service !== PINNED_ASR[c.lang])
      throw new Error(
        `Bhashini service mismatch for ${c.lang}; expected pinned ${PINNED_ASR[c.lang]}`,
      );
    const ep = cfg.pipelineInferenceAPIEndPoint;
    if (
      ep?.callbackUrl !==
      "https://dhruva-api.bhashini.gov.in/services/inference/pipeline"
    )
      throw new Error("Untrusted Bhashini endpoint");
    const res = await fetchTimed(ep.callbackUrl, {
      method: "POST",
      headers: {
        Authorization: ep.inferenceApiKey.value,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        pipelineTasks: [
          {
            taskType: "asr",
            config: {
              language: { sourceLanguage: c.lang },
              serviceId: service,
              audioFormat: "wav",
              samplingRate: 16000,
            },
          },
        ],
        inputData: { audio: [{ audioContent: c.audio.toString("base64") }] },
      }),
    });
    const raw = JSON.parse(res.bytes.toString()),
      text = raw.pipelineResponse?.find((x: any) => x.taskType === "asr")
        ?.output?.[0]?.source;
    if (!text) throw new Error("Bhashini returned no transcript");
    return {
      text,
      raw: { ...raw, config: undefined, serviceId: service },
      latencyMs: config.latencyMs + res.latencyMs,
    };
  },
};
