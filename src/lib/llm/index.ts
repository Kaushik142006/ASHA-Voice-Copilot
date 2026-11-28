import { extractReadings } from "@/lib/field/voice";
import { emptyInput } from "@/lib/field/types";
import { toStructured } from "@/lib/field/risk";
import type { ExtractAdapter } from "../adapters";
import {
  ExtractedFields,
  ExtractionResponse,
  ExtractionResponseSchema,
} from "./schema";
import { EXTRACTION_PROMPT_V1 } from "./prompts";

/**
 * Deterministic Mock LLM Extractor.
 * Handles the 4 core mock patients, code-mixed patterns, number words,
 * mid-sentence corrections, and returns calibrated confidence scores.
 */
export class MockExtractAdapter implements ExtractAdapter {
  async extract(
    transcript: string,
    language: string,
  ): Promise<ExtractionResponse> {
    // Simulate brief processing latency
    await new Promise((r) => setTimeout(r, 450));

    const lower = transcript.toLowerCase();
    const fields: ExtractedFields = {
      name: null,
      village: null,
      gestation_months: null,
      bp_systolic: null,
      bp_diastolic: null,
      hemoglobin: null,
      weight: null,
      symptoms: [],
      fetal_movement: null,
      raw_name: null,
      raw_village: null,
      out_of_range_flags: [],
    };
    const confidence: Record<string, number> = {};

    // 1. Beneficiary name detection
    if (/sunita|सुनिता|सुनीता|ಸುನಿತಾ|சுனிதா/i.test(transcript)) {
      fields.name = "Sunita Shinde";
      fields.raw_name = "Sunita";
      confidence.name = 0.98;
    } else if (/anita|अनिता|अनीता|ಅನಿತಾ|அனிதா/i.test(transcript)) {
      fields.name = "Anita Pawar";
      fields.raw_name = "Anita";
      confidence.name = 0.98;
    } else if (/kavita|कविता|कवीता|ಕವಿತಾ|கவிதா/i.test(transcript)) {
      fields.name = "Kavita Kamble";
      fields.raw_name = "Kavita";
      confidence.name = 0.97;
    } else if (/pooja|puja|पूजा|ಪೂಜಾ|பூஜா/i.test(transcript)) {
      fields.name = "Pooja Jadhav";
      fields.raw_name = "Pooja";
      confidence.name = 0.96;
    }

    // 2. Village detection
    if (/rampur|रामपूर|रामपुर|ರಾಮ್‌ಪುರ|ராம்பூர்/i.test(transcript)) {
      fields.village = "Rampur";
      fields.raw_village = "Rampur";
      confidence.village = 0.98;
    } else if (/shirur|शिरूर|शिरुर|ಶಿರೂರ್|ஷிரூர்/i.test(transcript)) {
      fields.village = "Shirur";
      fields.raw_village = "Shirur";
      confidence.village = 0.97;
    } else if (/wadgaon|वडगाव|वाडगाव|ವಡಗಾಂವ್|வட்காவ்/i.test(transcript)) {
      fields.village = "Wadgaon";
      fields.raw_village = "Wadgaon";
      confidence.village = 0.95;
    } else if (/nimgaon|निमगाव|ನಿಮ್‌ಗಾಂವ್|நிம்காவ்/i.test(transcript)) {
      fields.village = "Nimgaon";
      fields.raw_village = "Nimgaon";
      confidence.village = 0.95;
    } else if (/kharda|खर्डा|ಖರ್ಡಾ|கர்டா/i.test(transcript)) {
      fields.village = "Kharda";
      fields.raw_village = "Kharda";
      confidence.village = 0.95;
    }

    // 3. Gestation (handle words, ordinals, mid-sentence corrections)
    if (/8.*nahi.*7|८.*नाही.*७|not 8.*7/i.test(transcript)) {
      // mid-sentence correction
      fields.gestation_months = 7;
      confidence.gestation_months = 0.65; // lower confidence because of correction
    } else if (
      /satva|saatva|saat|सात|७|सातवा|seven|elu|ಏಳು|ezhu|ஏழு/i.test(lower) &&
      /mahin|month|तिंगल|மாத/i.test(lower)
    ) {
      fields.gestation_months = 7;
      confidence.gestation_months = 0.96;
    } else if (
      /aathva|aath|आठ|८|आठवा|eight|entu|ಎಂಟು|ettu|எட்டு/i.test(lower) &&
      /mahin|month|तिंगल|மாத/i.test(lower)
    ) {
      fields.gestation_months = 8;
      confidence.gestation_months = 0.96;
    } else if (
      /paanchva|pachva|पाच|५|पाचवा|पांच|five|aidu|ಐದು|aindhu|ஐந்து/i.test(
        lower,
      ) &&
      /mahin|month|तिंगल|மாத/i.test(lower)
    ) {
      fields.gestation_months = 5;
      confidence.gestation_months = 0.96;
    } else if (
      /sahava|chatha|सहा|६|सहावा|छह|six|aaru|ಆರು|aaru|ஆறு/i.test(lower) &&
      /mahin|month|तिंगल|மாத/i.test(lower)
    ) {
      fields.gestation_months = 6;
      confidence.gestation_months = 0.96;
    } else {
      const gMatch = transcript.match(/(\d+)\s*(?:months?|महीने|महिने|तिं|மாத)/i);
      if (gMatch) {
        fields.gestation_months = parseInt(gMatch[1]);
        confidence.gestation_months = 0.92;
      }
    }

    // 4. Blood Pressure (handle "135 by 88", "135/88", Indic number phrases, corrections)
    // Check mid-correction: "120... no 135 by 88"
    const bpCorrection = transcript.match(
      /(?:nahi|no|नाही|ಇಲ್ಲ|இல்லை).*?(\d{2,3})\s*(?:by|\/|\s)\s*(\d{2,3})/i,
    );
    const bpMatch =
      bpCorrection || transcript.match(/(\d{2,3})\s*(?:by|\/|\s)\s*(\d{2,3})/i);

    if (bpMatch) {
      fields.bp_systolic = parseInt(bpMatch[1]);
      fields.bp_diastolic = parseInt(bpMatch[2]);
      confidence.bp_systolic = bpCorrection ? 0.68 : 0.96;
      confidence.bp_diastolic = bpCorrection ? 0.68 : 0.96;
    } else if (/एकशे पस्तीस.*?अठ्ठ्याऐंशी|एक सौ पैंतीस.*?अठासी/i.test(transcript)) {
      fields.bp_systolic = 135;
      fields.bp_diastolic = 88;
      confidence.bp_systolic = 0.94;
      confidence.bp_diastolic = 0.94;
    } else if (/एकशे बावन्न.*?एकशे चार|एक सौ बावन.*?एक सौ चार/i.test(transcript)) {
      fields.bp_systolic = 152;
      fields.bp_diastolic = 104;
      confidence.bp_systolic = 0.94;
      confidence.bp_diastolic = 0.94;
    } else if (/नूर ಮೂವತ್ತೈದು.*?ಎಂಬತ್ತೆಂಟು/i.test(transcript)) {
      fields.bp_systolic = 135;
      fields.bp_diastolic = 88;
      confidence.bp_systolic = 0.92;
      confidence.bp_diastolic = 0.92;
    } else if (/நூற்று முப்பத்தைந்து.*?எண்பத்தெட்டு/i.test(transcript)) {
      fields.bp_systolic = 135;
      fields.bp_diastolic = 88;
      confidence.bp_systolic = 0.92;
      confidence.bp_diastolic = 0.92;
    }

    // Out of range check
    if (
      fields.bp_systolic &&
      (fields.bp_systolic < 60 || fields.bp_systolic > 250)
    ) {
      fields.out_of_range_flags.push(
        `Plausibility warning: systolic ${fields.bp_systolic}`,
      );
      confidence.bp_systolic = 0.4;
    }

    // 5. Hemoglobin (Hb)
    // Mid-correction: "7.5 no 8.2"
    const hbCorrection = transcript.match(
      /(?:hb|hemoglobin|haemoglobin).*?(?:nahi|no|नाही|ಇಲ್ಲ|இல்லை).*?(\d+\.?\d*)/i,
    );
    const hbMatch =
      hbCorrection ||
      transcript.match(
        /(?:hb|hemoglobin|haemoglobin|हीमोग्लोबिन|हिमोग्लोबिन|ಹಿಮೋಗ್ಲೋಬಿನ್|ஹீமோகுளோபின்)?\s*[:\s]?\s*(\d+\.?\d*)\s*(?:g\/dl|gram|पॉइंट|dashansh|दशमलव|point|பாயிண்ட்)?/i,
      );

    if (
      hbMatch &&
      hbMatch[1] &&
      parseFloat(hbMatch[1]) >= 2 &&
      parseFloat(hbMatch[1]) <= 20
    ) {
      fields.hemoglobin = parseFloat(hbMatch[1]);
      confidence.hemoglobin = hbCorrection ? 0.65 : 0.93;
    } else if (
      /आठ दशांश दोन|आठ दशमलव दो|ಎಂಟು ದಶಮಾಂಶ ಎರಡು|எட்டு பாயிண்ட் இரண்டு/i.test(
        transcript,
      )
    ) {
      fields.hemoglobin = 8.2;
      confidence.hemoglobin = 0.95;
    } else if (
      /सहा दशांश चार|छह दशमलव चार|ಆರು ದಶಮಾಂಶ ನಾಲ್ಕು|ஆறு பாயிண்ட் நான்கு/i.test(
        transcript,
      )
    ) {
      fields.hemoglobin = 6.4;
      confidence.hemoglobin = 0.95;
    } else if (
      /अकरा दशांश दोन|ग्यारह दशमलव दो|ಹನ್ನೊಂದು ದಶಮಾಂಶ ಎರಡು|பதினொன்று பாயிண்ட் இரண்டு/i.test(
        transcript,
      )
    ) {
      fields.hemoglobin = 11.2;
      confidence.hemoglobin = 0.95;
    }

    // 6. Symptoms
    const symptoms: string[] = [];
    if (/headache|डोकेदुखी|सिरदर्द|ತಲೆನೋವು|தலைவலி/i.test(lower)) {
      symptoms.push("severe_headache");
    }
    if (/blurred|vision|धुरकट|धुंधला|ಮಬ್ಬು|மங்கலான/i.test(lower)) {
      symptoms.push("blurred_vision");
    }
    if (/bleeding|रक्तस्राव|रक्तस्त्राव|ರಕ್ತಸ್ರಾವ|இரத்தப்போக்கு/i.test(lower)) {
      symptoms.push("bleeding");
    }
    if (
      /fetal.*reduced|movement.*less|हालचाल कमी|हलचल कम|ಮಗುವಿನ ಚಲನೆ ಕಡಿಮೆ|அசைவு குறைவு/i.test(
        lower,
      )
    ) {
      symptoms.push("reduced_fetal_movement");
      fields.fetal_movement = "reduced";
    }
    if (/fatigue|exhaustion|थकवा|थकान|ಆಯಾಸ|சோர்வு/i.test(lower)) {
      symptoms.push("fatigue");
    }
    fields.symptoms = symptoms;
    confidence.symptoms = symptoms.length > 0 ? 0.95 : 1.0;

    // Check missing critical fields
    const missing: string[] = [];
    if (!fields.bp_systolic || !fields.bp_diastolic) missing.push("bp");
    if (!fields.hemoglobin) missing.push("hemoglobin");
    if (!fields.gestation_months) missing.push("gestation_months");

    return {
      fields,
      confidence,
      missing_required: missing,
      language,
      prompt_version: "1.0",
      rawOutput: JSON.stringify({ fields, confidence }),
    };
  }
}

/** Keyless extraction must reflect the actual transcript, never a canned fixture. */
export class LocalExtractAdapter implements ExtractAdapter {
  async extract(
    transcript: string,
    language: string,
  ): Promise<ExtractionResponse> {
    const { patch, unclear } = extractReadings(transcript);
    const fields = toStructured({ ...emptyInput(), ...patch, unclear });
    return ExtractionResponseSchema.parse({
      fields,
      confidence: {},
      language,
      missing_required: [
        ...(!fields.bp_systolic || !fields.bp_diastolic ? ["bp"] : []),
        ...(fields.hemoglobin == null ? ["hemoglobin"] : []),
        ...(fields.gestation_months == null ? ["gestation_months"] : []),
      ],
    });
  }
}

function buildExtractionResponse(
  parsed: Record<string, unknown>,
  language: string,
): ExtractionResponse {
  const bpSystolic =
    typeof parsed.bp_systolic === "number" ? parsed.bp_systolic : null;
  const bpDiastolic =
    typeof parsed.bp_diastolic === "number" ? parsed.bp_diastolic : null;
  const hemoglobin =
    typeof parsed.hemoglobin === "number" ? parsed.hemoglobin : null;
  const gestationMonths =
    typeof parsed.gestation_months === "number"
      ? parsed.gestation_months
      : null;

  return ExtractionResponseSchema.parse({
    fields: {
      name: parsed.name ?? null,
      village: parsed.village ?? null,
      gestation_months: gestationMonths,
      bp_systolic: bpSystolic,
      bp_diastolic: bpDiastolic,
      hemoglobin,
      weight: parsed.weight ?? null,
      symptoms: Array.isArray(parsed.symptoms) ? parsed.symptoms : [],
      negative_symptoms: Array.isArray(parsed.negative_symptoms)
        ? parsed.negative_symptoms.filter((x) => typeof x === "string")
        : [],
      complaints: Array.isArray(parsed.other_complaints)
        ? parsed.other_complaints
            .map((c) =>
              typeof c === "string"
                ? { en: c, said: c }
                : c && typeof c === "object"
                  ? {
                      en: String((c as { en?: unknown }).en ?? "").trim(),
                      said: String((c as { said?: unknown }).said ?? "").trim(),
                    }
                  : null,
            )
            .filter(
              (c): c is { en: string; said: string } => !!c && !!(c.en || c.said),
            )
            .slice(0, 8)
        : [],
      fetal_movement: parsed.fetal_movement ?? null,
      out_of_range_flags: Array.isArray(parsed.out_of_range_flags)
        ? parsed.out_of_range_flags
        : [],
    },
    confidence:
      parsed.confidence && typeof parsed.confidence === "object"
        ? parsed.confidence
        : {},
    missing_required: [
      ...(!bpSystolic || !bpDiastolic ? ["bp"] : []),
      ...(!hemoglobin ? ["hemoglobin"] : []),
      ...(!gestationMonths ? ["gestation_months"] : []),
    ],
    language,
    rawOutput: JSON.stringify(parsed),
  });
}

function parseJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) {
    throw new Error("Sarvam response did not contain a valid JSON object");
  }
  return JSON.parse(trimmed.slice(start, end + 1)) as Record<string, unknown>;
}

/**
 * Sarvam AI Chat Completions Extractor using sarvam-105b-conversations.
 */
export class SarvamExtractAdapter implements ExtractAdapter {
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.SARVAM_API_KEY || "";
  }

  async extract(
    transcript: string,
    language: string,
    question?: string,
  ): Promise<ExtractionResponse> {
    if (!this.apiKey) {
      throw new Error("SarvamExtractAdapter: SARVAM_API_KEY is not set.");
    }

    const systemPrompt = `${EXTRACTION_PROMPT_V1}

Instead of calling a tool, respond ONLY with a single valid JSON object (no markdown fences or extra text) matching:
{
  "name": string | null,
  "village": string | null,
  "gestation_months": integer | null,
  "bp_systolic": integer | null,
  "bp_diastolic": integer | null,
  "hemoglobin": number | null,
  "weight": number | null,
  "symptoms": string[],
  "negative_symptoms": string[],
  "other_complaints": [{ "en": string, "said": string }],
  "fetal_movement": "reduced" | "normal" | "absent" | null,
  "confidence": Record<string, number>,
  "out_of_range_flags": string[]
}`;

    const res = await fetch("https://api.sarvam.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "api-subscription-key": this.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "sarvam-105b-conversations",
        temperature: 0,
        max_tokens: 1024,
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: `${question ? `QUESTION the ASHA was asked: ${question}\n` : ""}Transcript (${language}):\n"${transcript}"\n\nExtract the structured maternal health fields as JSON.`,
          },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Sarvam API failed (${res.status}): ${errText}`);
    }

    const data = await res.json();
    const content: string | undefined = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("Sarvam API returned an empty completion");
    }

    const parsed = parseJsonObject(content);
    return buildExtractionResponse(parsed, language);
  }
}

/**
 * Real Claude LLM Extractor using Anthropic tool calling / strict JSON structure.
 */
export class ClaudeExtractAdapter implements ExtractAdapter {
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.ANTHROPIC_API_KEY || "";
  }

  async extract(
    transcript: string,
    language: string,
  ): Promise<ExtractionResponse> {
    if (!this.apiKey) {
      throw new Error("ClaudeExtractAdapter: ANTHROPIC_API_KEY is not set.");
    }

    const payload = {
      model: "claude-3-5-sonnet-20241022",
      max_tokens: 1024,
      system: EXTRACTION_PROMPT_V1,
      messages: [
        {
          role: "user",
          content: `Transcript (${language}):\n"${transcript}"\n\nPlease extract maternal health fields.`,
        },
      ],
      tools: [
        {
          name: "extract_health_record",
          description:
            "Extract structured antenatal visit health record with field confidence",
          input_schema: {
            type: "object",
            properties: {
              name: {
                type: "string",
                description: "Beneficiary name if spoken",
              },
              village: {
                type: "string",
                description: "Village name if spoken",
              },
              gestation_months: {
                type: "integer",
                minimum: 1,
                maximum: 10,
                description: "Gestation in months",
              },
              bp_systolic: {
                type: "integer",
                minimum: 50,
                maximum: 260,
                description: "Systolic BP",
              },
              bp_diastolic: {
                type: "integer",
                minimum: 30,
                maximum: 160,
                description: "Diastolic BP",
              },
              hemoglobin: {
                type: "number",
                minimum: 2,
                maximum: 20,
                description: "Hemoglobin in g/dL",
              },
              weight: { type: "number", description: "Maternal weight in kg" },
              symptoms: {
                type: "array",
                items: { type: "string" },
                description: "List of normalized danger symptoms",
              },
              fetal_movement: {
                type: "string",
                enum: ["reduced", "normal", "absent"],
              },
              confidence: {
                type: "object",
                description:
                  "Confidence from 0.0 to 1.0 for each field present",
                additionalProperties: { type: "number" },
              },
              out_of_range_flags: {
                type: "array",
                items: { type: "string" },
                description: "Warnings for implausible values",
              },
            },
            required: ["symptoms", "confidence"],
          },
        },
      ],
      tool_choice: { type: "tool", name: "extract_health_record" },
    };

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Claude API failed (${res.status}): ${errText}`);
    }

    const data = await res.json();
    const toolCall = data.content?.find(
      (c: { type: string; name?: string }) =>
        c.type === "tool_use" && c.name === "extract_health_record",
    );
    if (!toolCall || !toolCall.input) {
      throw new Error(
        "Claude did not return tool_use for extract_health_record",
      );
    }

    return buildExtractionResponse(
      toolCall.input as Record<string, unknown>,
      language,
    );
  }
}

export function createExtractAdapter(): ExtractAdapter {
  const provider = (
    process.env.LLM_PROVIDER || (process.env.SARVAM_API_KEY ? "sarvam" : "mock")
  ).toLowerCase();
  if (provider === "sarvam" && process.env.SARVAM_API_KEY) {
    return new SarvamExtractAdapter();
  }
  if (provider === "claude" && process.env.ANTHROPIC_API_KEY) {
    return new ClaudeExtractAdapter();
  }
  return new LocalExtractAdapter();
}

export * from "./schema";
