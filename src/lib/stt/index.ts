import { PrismaSttAdapter, gnaniConfigured } from "@/lib/gnani/speech";
import { BhashiniSttAdapter, bhashiniConfigured } from "./bhashini";
import type { SttAdapter, SttResult } from "../adapters";

export interface SttExecutionResult extends SttResult {
  provider: "mock" | "wispr" | "sarvam" | "whisper" | "bhashini" | "prisma";
  latencyMs: number;
  /** Raw vendor body is exposed only for benchmark diagnostics and is scrubbed before saving. */
  raw?: unknown;
  attempts?: Array<{ provider: string; error?: string; latencyMs: number }>;
}

/**
 * 1. Mock STT Adapter:
 * Returns realistic transcripts for the 4 core mock patients across 5 languages,
 * including tricky mid-sentence corrections and noisy scenarios.
 */
export class MockSttAdapter implements SttAdapter {
  private scenario: "sunita" | "anita" | "kavita" | "pooja" | "generic";

  constructor(
    scenario: "sunita" | "anita" | "kavita" | "pooja" | "generic" = "sunita",
  ) {
    this.scenario = scenario;
  }

  async transcribe(
    _audio: Blob | ArrayBuffer,
    language: string,
  ): Promise<SttExecutionResult> {
    const startTime = Date.now();
    // Simulate real network delay for STT
    await new Promise((r) => setTimeout(r, 650));

    const scriptDatabase: Record<string, Record<string, string>> = {
      sunita: {
        mr: "सुनिता शिंदे, रामपूर, सात महिने गर्भवती, ब्लड प्रेशर एकशे पस्तीस, अठ्ठ्याऐंशी, हिमोग्लोबिन आठ दशांश दोन",
        hi: "सुनीता शिंदे, रामपुर, सात महीने गर्भवती, ब्लड प्रेशर एक सौ पैंतीस अठासी, हीमोग्लोबिन आठ दशमलव दो",
        kn: "ಸುನಿತಾ ಶಿಂಡೆ, ರಾಂಪುರ, ಏಳು ತಿಂಗಳು ಗರ್ಭಿಣಿ, ರಕ್ತದೊತ್ತಡ ನೂರ ಮೂವತ್ತೈದು ಎಂಬತ್ತೆಂಟು, ಹಿಮೋಗ್ಲೋಬಿನ್ ಎಂಟು ದಶಮಾಂಶ ಎರಡು",
        ta: "சுனிதா ஷிண்டே, ராம்பூர், ஏழு மாதம் கர்ப்பிணி, இரத்த அழுத்தம் நூற்று முப்பத்தைந்து எண்பத்தெட்டு, ஹீமோகுளோபின் எட்டு பாயிண்ட் இரண்டு",
        en: "Sunita Shinde, Rampur, 7 months pregnant, blood pressure 135 by 88, haemoglobin 8.2",
      },
      anita: {
        mr: "अनिता पवार, रामपूर, आठवा महिना, बीपी एकशे बावन्न बाय एकशे चार, तीव्र डोकेदुखी आहे",
        hi: "अनीता पवार, रामपुर, आठवां महीना, बीपी 152 by 104, बहुत तेज सिरदर्द है",
        kn: "ಅನಿತಾ ಪವಾರ್, ರಾಂಪುರ, ಎಂಟನೇ ತಿಂಗಳು, ಬಿಪಿ 152/104, ತೀವ್ರ ತಲೆನೋವು ಇದೆ",
        ta: "அனிதா பவார், ராம்பூர், எட்டாவது மாதம், பிபி 152/104, கடுமையான தலைவலி",
        en: "Anita Pawar, Rampur, 8 months pregnant, BP 152 by 104, severe headache",
      },
      kavita: {
        mr: "कविता कांबळे, शिरूर, पाचवा महिना, बीपी 118 बाय 76, हिमोग्लोबिन 11.2",
        hi: "कविता कांबले, शिरूर, पांचवा महीना, बीपी 118 by 76, हीमोग्लोबिन 11.2",
        kn: "ಕವಿತಾ ಕಾಂಬ್ಳೆ, ಶಿರೂರ್, ಐದನೇ ತಿಂಗಳು, ಬಿಪಿ 118/76, ಹಿಮೋಗ್ಲೋಬಿನ್ 11.2",
        ta: "கவிதா காம்பிளே, ஷிரூர், ஐந்தாவது மாதம், பிபி 118/76, ஹீமோகுளோபின் 11.2",
        en: "Kavita Kamble, Shirur, 5 months pregnant, BP 118 by 76, haemoglobin 11.2",
      },
      pooja: {
        mr: "पूजा जाधव, वडगाव, सहावा महिना, बीपी 120 बाय 78, हिमोग्लोबिन 6.4, खूप थकवा आहे",
        hi: "पूजा जाधव, वडगांव, छठा महीना, बीपी 120 by 78, हीमोग्लोबिन 6.4, बहुत थकान है",
        kn: "ಪೂಜಾ ಜಾಧವ್, ವಡಗಾಂವ್, ಆರನೇ ತಿಂಗಳು, ಬಿಪಿ 120/78, ಹಿಮೋಗ್ಲೋಬಿನ್ 6.4, ತೀವ್ರ ಆಯಾಸ",
        ta: "பூஜா ஜாதவ், வட்காவ், ஆறாவது மாதம், பிபி 120/78, ஹீமோகுளோபின் 6.4, அதிக சோர்வு",
        en: "Pooja Jadhav, Wadgaon, 6 months pregnant, BP 120 by 78, haemoglobin 6.4, fatigue",
      },
      generic: {
        mr: "सुनिता, रामपूर, सात महिने, बीपी 135 बाय 88, हिमोग्लोबिन 8.2",
        hi: "सुनीता, रामपुर, 7 महीने, बीपी 135 by 88, हीमोग्लोबिन 8.2",
        kn: "ಸುನಿತಾ, ರಾಂಪುರ, 7 ತಿಂಗಳು, ಬಿಪಿ 135/88, ಹಿಮೋಗ್ಲೋಬಿನ್ 8.2",
        ta: "சுனிதா, ராம்பூர், 7 மாதம், பிபி 135/88, ஹீமோகுளோபின் 8.2",
        en: "Sunita, Rampur, 7 months, BP 135 by 88, haemoglobin 8.2",
      },
    };

    const transcript =
      scriptDatabase[this.scenario]?.[language] ||
      scriptDatabase.sunita[language] ||
      scriptDatabase.sunita.mr;

    return {
      transcript,
      language,
      durationMs: 3800,
      provider: "mock",
      latencyMs: Date.now() - startTime,
    };
  }
}

/**
 * 2. Wispr Flow Adapter (Primary Provider)
 * Endpoint: POST https://platform-api.wisprflow.ai/api/v1/dash/api
 * Auth: Authorization: Bearer <WISPR_FLOW_API_KEY>
 * Supported languages: Hindi, Marathi, Kannada, Tamil, English + 100+ languages.
 * Note on Indic languages: Wispr Flow uses ensemble ASR models. For South Asian languages,
 * explicitly passing the target language parameter yields optimal accuracy compared to auto-detect.
 */
export class WisprFlowSttAdapter implements SttAdapter {
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.WISPR_FLOW_API_KEY || "";
  }

  async transcribe(
    audio: Blob | ArrayBuffer,
    language: string,
  ): Promise<SttExecutionResult> {
    if (!this.apiKey) {
      throw new Error("WisprFlowSttAdapter: WISPR_FLOW_API_KEY is not set.");
    }
    const startTime = Date.now();

    const buffer = audio instanceof Blob ? await audio.arrayBuffer() : audio;
    const base64Audio = Buffer.from(buffer).toString("base64");

    const payload = {
      audio: base64Audio,
      language:
        language === "mr"
          ? "marathi"
          : language === "kn"
            ? "kannada"
            : language === "ta"
              ? "tamil"
              : language === "hi"
                ? "hindi"
                : "english",
      task: "transcribe",
    };

    const res = await fetch(
      "https://platform-api.wisprflow.ai/api/v1/dash/api",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      },
    );

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Wispr Flow failed (${res.status}): ${err}`);
    }

    const data = await res.json();
    return {
      transcript: data.text || data.transcript || "",
      language,
      confidence:
        typeof data.confidence === "number" ? data.confidence : undefined,
      durationMs: data.duration_ms,
      provider: "wispr",
      latencyMs: Date.now() - startTime,
    };
  }
}

/**
 * 3. Sarvam AI Adapter (First Fallback)
 * Endpoint: POST https://api.sarvam.ai/speech-to-text
 * Auth: api-subscription-key: <SARVAM_API_KEY>
 * Model: saaras:v4 (multilingual Indian language specialist).
 * Supported languages: hi-IN, mr-IN, kn-IN, ta-IN, en-IN.
 * Mode: "transcribe" or "codemix" for code-mixed ASHA home visit dictation.
 */
export class SarvamSttAdapter implements SttAdapter {
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.SARVAM_API_KEY || "";
  }

  async transcribe(
    audio: Blob | ArrayBuffer,
    language: string,
  ): Promise<SttExecutionResult> {
    if (!this.apiKey) {
      throw new Error("SarvamSttAdapter: SARVAM_API_KEY is not set.");
    }
    const startTime = Date.now();

    const langCodeMap: Record<string, string> = {
      hi: "hi-IN",
      mr: "mr-IN",
      kn: "kn-IN",
      ta: "ta-IN",
      en: "en-IN",
    };
    const bcpCode = langCodeMap[language] || "mr-IN";

    const formData = new FormData();
    const rawBlob =
      audio instanceof Blob ? audio : new Blob([audio], { type: "audio/webm" });
    // Strip codec parameters (e.g. "audio/webm;codecs=opus" -> "audio/webm") because Sarvam rejects parameterized MIME types.
    const cleanMime = (rawBlob.type.split(";")[0] || "audio/webm").trim();
    const audioBlob =
      rawBlob.type === cleanMime
        ? rawBlob
        : new Blob([rawBlob], { type: cleanMime });
    const ext = cleanMime.includes("mp4")
      ? "mp4"
      : cleanMime.includes("ogg")
        ? "ogg"
        : cleanMime.includes("wav")
          ? "wav"
          : "webm";
    formData.append("file", audioBlob, `visit.${ext}`);
    formData.append("model", "saaras:v4");
    formData.append("language_code", bcpCode);
    formData.append("mode", "codemix");

    const res = await fetch("https://api.sarvam.ai/speech-to-text", {
      method: "POST",
      headers: {
        "api-subscription-key": this.apiKey,
      },
      body: formData,
    });

    if (!res.ok) {
      const err = await res.text();
      // If audio is too short, silent, or unreadable by Sarvam, return empty transcript rather than throwing
      if (res.status === 400 && err.includes("Failed to read the file")) {
        return {
          transcript: "",
          language,
          provider: "sarvam",
          latencyMs: Date.now() - startTime,
        };
      }
      throw new Error(`Sarvam STT failed (${res.status}): ${err}`);
    }

    const data = await res.json();
    return {
      transcript: data.transcript || "",
      raw: data,
      language,
      confidence:
        typeof data.confidence === "number" ? data.confidence : undefined,
      provider: "sarvam",
      latencyMs: Date.now() - startTime,
    };
  }
}

/**
 * 4. OpenAI Whisper Adapter (Second Fallback)
 * Endpoint: POST https://api.openai.com/v1/audio/transcriptions
 * Auth: Authorization: Bearer <OPENAI_API_KEY>
 * Model: whisper-1
 */
export class WhisperSttAdapter implements SttAdapter {
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.OPENAI_API_KEY || "";
  }

  async transcribe(
    audio: Blob | ArrayBuffer,
    language: string,
  ): Promise<SttExecutionResult> {
    if (!this.apiKey) {
      throw new Error("WhisperSttAdapter: OPENAI_API_KEY is not set.");
    }
    const startTime = Date.now();

    const formData = new FormData();
    const rawBlob =
      audio instanceof Blob ? audio : new Blob([audio], { type: "audio/webm" });
    // Strip codec parameters (e.g. "audio/webm;codecs=opus" -> "audio/webm") because Sarvam rejects parameterized MIME types.
    const cleanMime = (rawBlob.type.split(";")[0] || "audio/webm").trim();
    const audioBlob =
      rawBlob.type === cleanMime
        ? rawBlob
        : new Blob([rawBlob], { type: cleanMime });
    const ext = cleanMime.includes("mp4")
      ? "mp4"
      : cleanMime.includes("ogg")
        ? "ogg"
        : cleanMime.includes("wav")
          ? "wav"
          : "webm";
    formData.append("file", audioBlob, `visit.${ext}`);
    formData.append("model", "whisper-1");
    formData.append("language", language);

    const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: formData,
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Whisper STT failed (${res.status}): ${err}`);
    }

    const data = await res.json();
    return {
      transcript: data.text || "",
      language,
      provider: "whisper",
      latencyMs: Date.now() - startTime,
    };
  }
}

/**
 * Resilient STT Engine with automatic fallback chain:
 * Configured real providers only; failures never return mock patient text
 */
export async function transcribeWithFallback(
  audio: Blob | ArrayBuffer,
  language: string,
  preferredProvider?: string,
): Promise<SttExecutionResult> {
  const attempts: Array<{
    provider: string;
    error?: string;
    latencyMs: number;
  }> = [];

  // Determine order of providers to try
  const order: string[] = [];
  if (preferredProvider && preferredProvider !== "mock") {
    order.push(preferredProvider);
  }
  // Real providers only. The app route uses its selected provider and client fallback.
  ["prisma", "sarvam", "bhashini", "wispr", "whisper"].forEach((p) => {
    if (!order.includes(p)) order.push(p);
  });

  for (const provider of order) {
    const attemptStart = Date.now();
    try {
      if (provider === "prisma" && gnaniConfigured()) {
        const res = await new PrismaSttAdapter().transcribe(audio, language);
        res.attempts = attempts;
        return res;
      } else if (provider === "wispr" && process.env.WISPR_FLOW_API_KEY) {
        const adapter = new WisprFlowSttAdapter();
        const res = await adapter.transcribe(audio, language);
        res.attempts = attempts;
        return res;
      } else if (provider === "sarvam" && process.env.SARVAM_API_KEY) {
        const adapter = new SarvamSttAdapter();
        const res = await adapter.transcribe(audio, language);
        res.attempts = attempts;
        return res;
      } else if (provider === "whisper" && process.env.OPENAI_API_KEY) {
        const adapter = new WhisperSttAdapter();
        const res = await adapter.transcribe(audio, language);
        res.attempts = attempts;
        return res;
      } else if (provider === "bhashini" && bhashiniConfigured()) {
        const adapter = new BhashiniSttAdapter();
        const res = await adapter.transcribe(audio, language);
        res.attempts = attempts;
        return res;
      }
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      attempts.push({
        provider,
        error: errorMessage,
        latencyMs: Date.now() - attemptStart,
      });
    }
  }

  throw new Error(
    "All configured speech providers failed; use browser speech or typing",
  );
}

export function createSttAdapter(): SttAdapter {
  const provider = (process.env.STT_PROVIDER || "mock").toLowerCase();
  switch (provider) {
    case "prisma":
      return new PrismaSttAdapter();
    case "bhashini":
      return new BhashiniSttAdapter();
    case "wispr":
      return new WisprFlowSttAdapter();
    case "sarvam":
      return new SarvamSttAdapter();
    case "whisper":
      return new WhisperSttAdapter();
    case "mock":
    default:
      return new MockSttAdapter();
  }
}
