import type { TtsAdapter } from "../adapters";

export type SupportedLanguage = "en" | "hi" | "mr" | "kn" | "ta";

/**
 * Clinically fixed, template-based read-back and referral sentences.
 * NON-NEGOTIABLE RULE: The LLM must NEVER write or alter these sentences.
 * All sentences are deterministic and medically vetted.
 */
export const CLINICAL_TTS_TEMPLATES: Record<
  SupportedLanguage,
  {
    readback: (bpSystolic: number, bpDiastolic: number, hb: number) => string;
    clarifyField: (field: string) => string;
    referral: {
      Normal: string;
      Refer: string;
      Urgent: string;
    };
  }
> = {
  mr: {
    readback: (sys, dia, hb) =>
      `रक्तदाब ${sys} बाय ${dia}, हिमोग्लोबिन ${hb}, बरोबर आहे का?`,
    clarifyField: (_field) =>
      `गर्भावस्थेचा कितवा महिना आहे? कृपया सांगा.`,
    referral: {
      Normal:
        "सर्व वाचन सामान्य आहे. लोह गोळ्या नियमित घ्या आणि पुढील तपासणीला या.",
      Refer:
        "रक्तदाब वाढलेला आहे. चोवीस तासांत प्राथमिक आरोग्य केंद्रात भेट द्या. मी नर्सला सांगत आहे.",
      Urgent:
        "धोक्याचे लक्षण आढळले आहे. ताबडतोब मोठ्या रुग्णालयात जा. उशीर करू नका. मी नर्सला आत्ताच कळवले आहे.",
    },
  },
  hi: {
    readback: (sys, dia, hb) =>
      `ब्लड प्रेशर ${sys} बटा ${dia}, हीमोग्लोबिन ${hb}, क्या यह सही है?`,
    clarifyField: (_field) =>
      `गर्भावस्था का कौन सा महीना है? कृपया बताएं।`,
    referral: {
      Normal:
        "रीडिंग सामान्य है। आयरन की गोलियां नियमित लें और अगली जांच में आएं।",
      Refer:
        "ब्लड प्रेशर बढ़ा हुआ है। चौबीस घंटे में स्वास्थ्य केंद्र जाएं। नर्स को सूचित किया जा रहा है।",
      Urgent:
        "गंभीर खतरा है। तुरंत अस्पताल जाएं। देर न करें। नर्स को सूचित कर दिया गया है।",
    },
  },
  kn: {
    readback: (sys, dia, hb) =>
      `ರಕ್ತದೊತ್ತಡ ${sys}/${dia}, ಹಿಮೋಗ್ಲೋಬಿನ್ ${hb}, ಸರಿಯಾಗಿದೆಯೇ?`,
    clarifyField: (_field) =>
      `ಗರ್ಭಾವಸ್ಥೆಯ ಯಾವ ತಿಂಗಳು? ದಯವಿಟ್ಟು ತಿಳಿಸಿ.`,
    referral: {
      Normal:
        "ರೀಡಿಂಗ್ ಸಾಮಾನ್ಯವಾಗಿದೆ. ಕಬ್ಬಿಣದ ಮಾತ್ರೆಗಳನ್ನು ನಿಯಮಿತವಾಗಿ ತೆಗೆದುಕೊಳ್ಳಿ.",
      Refer:
        "ರಕ್ತದೊತ್ತಡ ಹೆಚ್ಚಾಗಿದೆ. ಇಪ್ಪತ್ನಾಲ್ಕು ಗಂಟೆಗಳಲ್ಲಿ ಪ್ರಾಥಮಿಕ ಆರೋಗ್ಯ ಕೇಂದ್ರಕ್ಕೆ ಭೇಟಿ ನೀಡಿ.",
      Urgent:
        "ತುರ್ತು ಪರಿಸ್ಥಿತಿ. ತಕ್ಷಣವೇ ಆಸ್ಪತ್ರೆಗೆ ತೆರಳಿ. ವಿಳಂಬ ಮಾಡಬೇಡಿ. ನರ್ಸ್‌ಗೆ ತಿಳಿಸಲಾಗಿದೆ.",
    },
  },
  ta: {
    readback: (sys, dia, hb) =>
      `இரத்த அழுத்தம் ${sys}/${dia}, ஹீமோகுளோபின் ${hb}, சரியாக உள்ளதா?`,
    clarifyField: (_field) =>
      `கர்ப்பத்தின் எந்த மாதம்? தயவுசெய்து சொல்லுங்கள்.`,
    referral: {
      Normal:
        "அளவீடுகள் இயல்பானவை. இரும்பு சத்து மாத்திரைகளை தவறாமல் உட்கொள்ளுங்கள்.",
      Refer:
        "இரத்த அழுத்தம் அதிகமாக உள்ளது. 24 மணி நேரத்திற்குள் சுகாதார நிலையத்திற்கு செல்லவும்.",
      Urgent:
        "அவசர மருத்துவ உதவி தேவை. உடனடியாக பெரிய மருத்துவமனைக்கு செல்லவும். தாமதிக்காதீர்கள்.",
    },
  },
  en: {
    readback: (sys, dia, hb) =>
      `Blood pressure ${sys} by ${dia}, haemoglobin ${hb}, is this correct?`,
    clarifyField: (_field) =>
      `Which month of pregnancy is it? Please confirm.`,
    referral: {
      Normal:
        "Readings are normal. Continue routine care and schedule the next visit in four weeks.",
      Refer:
        "Blood pressure is elevated. Please visit the health centre within 24 hours. The ANM is notified.",
      Urgent:
        "Critical danger readings detected. Refer immediately to higher hospital facility. The nurse is alerted.",
    },
  },
};

/**
 * Sarvam AI Text-to-Speech Adapter (Production Indic Speech)
 * Endpoint: POST https://api.sarvam.ai/text-to-speech
 */
export class SarvamTtsAdapter implements TtsAdapter {
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.SARVAM_API_KEY || "";
  }

  async speak(text: string, language: string): Promise<void> {
    if (!this.apiKey) {
      // Gracefully fall back to browser speech synthesis
      const browserTts = new BrowserTtsAdapter();
      return browserTts.speak(text, language);
    }

    try {
      const langCodeMap: Record<string, string> = {
        mr: "mr-IN",
        hi: "hi-IN",
        kn: "kn-IN",
        ta: "ta-IN",
        en: "en-IN",
      };

      const res = await fetch("https://api.sarvam.ai/text-to-speech", {
        method: "POST",
        headers: {
          "api-subscription-key": this.apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          inputs: [text],
          target_language_code: langCodeMap[language] || "mr-IN",
          model: "bulbul:v3",
          speaker: "kavya",
          pace: 0.95,
        }),
      });

      if (!res.ok) {
        throw new Error(`Sarvam TTS failed with status ${res.status}`);
      }

      const data = await res.json();
      if (data.audios && data.audios[0] && typeof window !== "undefined") {
        const audio = new Audio(`data:audio/wav;base64,${data.audios[0]}`);
        await audio.play();
        return;
      }
    } catch (err) {
      console.warn("Sarvam TTS error, falling back to Web Speech API:", err);
      const fallback = new BrowserTtsAdapter();
      return fallback.speak(text, language);
    }
  }
}

/**
 * Browser Web Speech API Adapter
 */
export class BrowserTtsAdapter implements TtsAdapter {
  async speak(text: string, language: string): Promise<void> {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const langMap: Record<string, string> = {
        en: "en-IN",
        hi: "hi-IN",
        mr: "mr-IN",
        kn: "kn-IN",
        ta: "ta-IN",
      };
      utterance.lang = langMap[language] || "mr-IN";
      utterance.rate = 0.92;
      window.speechSynthesis.speak(utterance);
      return;
    }
  }
}

export function createTtsAdapter(): TtsAdapter {
  const provider = (process.env.TTS_PROVIDER || "browser").toLowerCase();
  if (provider === "sarvam" && process.env.SARVAM_API_KEY) {
    return new SarvamTtsAdapter();
  }
  return new BrowserTtsAdapter();
}
