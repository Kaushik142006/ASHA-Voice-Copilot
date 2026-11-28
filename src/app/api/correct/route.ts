import { NextRequest, NextResponse } from "next/server";
import { rateLimited } from "@/lib/auth/rateLimit";

export interface CorrectionParseResult {
  field:
    | "bp_systolic"
    | "bp_diastolic"
    | "hemoglobin"
    | "gestation_months"
    | "name"
    | "village"
    | null;
  value: unknown;
  clarification_needed: boolean;
  clarification_prompt?: string;
  original_utterance: string;
}

/**
 * POST /api/correct
 * Parses spoken correction phrases such as:
 * - "no, 138" / "nahi, 138" / "नाही, १३८" -> { field: 'bp_systolic', value: 138 }
 * - "BP is 140 by 90" -> { field: 'bp', systolic: 140, diastolic: 90 }
 * - "Hb is 8.6" / "हिमोग्लोबिन 8.6" -> { field: 'hemoglobin', value: 8.6 }
 * - "8th month" / "आठवा महिना" -> { field: 'gestation_months', value: 8 }
 * If ambiguous, returns clarification_needed: true with a localized clarifying question.
 */
export async function POST(req: NextRequest) {
  const limited = await rateLimited(req, "sarvam");
  if (limited) return limited;
  try {
    const body = await req.json();
    const { phrase, language = "mr", current_record = {} } = body;

    if (!phrase || typeof phrase !== "string") {
      return NextResponse.json(
        { error: "phrase is required" },
        { status: 400 },
      );
    }

    const lower = phrase.toLowerCase().trim();

    // 1. Check for BP correction ("no, 138", "138", "140 by 90", "140/90")
    const bpDual = phrase.match(/(\d{2,3})\s*(?:by|\/|\s)\s*(\d{2,3})/i);
    if (bpDual) {
      return NextResponse.json({
        field: "bp",
        systolic: parseInt(bpDual[1]),
        diastolic: parseInt(bpDual[2]),
        clarification_needed: false,
        original_utterance: phrase,
      });
    }

    const singleNumberMatch = phrase.match(
      /(?:nahi|no|नाही|ಇಲ್ಲ|இல்லை)?\s*(\d{2,3}(?:\.\d+)?)/i,
    );
    if (singleNumberMatch) {
      const num = parseFloat(singleNumberMatch[1]);

      // If number is clearly in systolic BP range (100-200)
      if (num >= 90 && num <= 240) {
        return NextResponse.json({
          field: "bp_systolic",
          value: Math.round(num),
          clarification_needed: false,
          original_utterance: phrase,
        });
      }

      // If number is in Diastolic range (50-110) but ambiguous with Hb/Gest
      if (
        num >= 50 &&
        num < 90 &&
        !lower.includes("hb") &&
        !lower.includes("hemoglobin")
      ) {
        return NextResponse.json({
          field: "bp_diastolic",
          value: Math.round(num),
          clarification_needed: false,
          original_utterance: phrase,
        });
      }

      // If number is in Haemoglobin range (3.0 - 18.0)
      if (num >= 3.0 && num <= 18.0) {
        // Check if gestation is meant
        if (
          lower.includes("mahin") ||
          lower.includes("month") ||
          lower.includes("महिने") ||
          lower.includes("तिंगल") ||
          lower.includes("மாத")
        ) {
          return NextResponse.json({
            field: "gestation_months",
            value: Math.round(num),
            clarification_needed: false,
            original_utterance: phrase,
          });
        }

        return NextResponse.json({
          field: "hemoglobin",
          value: num,
          clarification_needed: false,
          original_utterance: phrase,
        });
      }
    }

    // 2. Specific field mentions
    if (
      lower.includes("hb") ||
      lower.includes("hemoglobin") ||
      lower.includes("हिमोग्लोबिन") ||
      lower.includes("हीमोग्लोबिन")
    ) {
      const match = phrase.match(/(\d+\.?\d*)/);
      if (match) {
        return NextResponse.json({
          field: "hemoglobin",
          value: parseFloat(match[1]),
          clarification_needed: false,
          original_utterance: phrase,
        });
      }
    }

    if (
      lower.includes("mahin") ||
      lower.includes("month") ||
      lower.includes("महिने") ||
      lower.includes("तिंगल") ||
      lower.includes("மாத")
    ) {
      const match = phrase.match(/(\d+)/);
      if (match) {
        return NextResponse.json({
          field: "gestation_months",
          value: parseInt(match[1]),
          clarification_needed: false,
          original_utterance: phrase,
        });
      }
    }

    // 3. Ambiguous phrase - Ask clarifying question
    const clarificationPrompts: Record<string, string> = {
      mr: "तुम्हाला रक्तदाब दुरुस्त करायचा आहे की हिमोग्लोबिन? (Do you want to correct BP or Haemoglobin?)",
      hi: "आप ब्लड प्रेशर सुधारना चाहते हैं या हीमोग्लोबिन? (Correct BP or Haemoglobin?)",
      kn: "ನೀವು ರಕ್ತದೊತ್ತಡ ತಿದ್ದಲು ಬಯಸುವಿರಾ ಅಥವಾ ಹಿಮೋಗ್ಲೋಬಿನ್?",
      ta: "நீங்கள் இரத்த அழுத்தத்தை திருத்த விரும்புகிறீர்களா அல்லது ஹீமோகுளோபினா?",
      en: "Did you want to correct the blood pressure or haemoglobin?",
    };

    return NextResponse.json({
      field: null,
      value: null,
      clarification_needed: true,
      clarification_prompt:
        clarificationPrompts[language] || clarificationPrompts.mr,
      original_utterance: phrase,
    });
  } catch (error: unknown) {
    const msg =
      error instanceof Error ? error.message : "Correction parsing failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
