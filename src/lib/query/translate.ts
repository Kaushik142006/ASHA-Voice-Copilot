// Translates an enquiry answer (built in English from database rows) into the ANM's language.
// Safety rule: every number must survive translation unchanged; otherwise the English answer is used.
export type AnswerLanguage = "en" | "hi" | "mr" | "kn" | "ta";

import { wordsToDigits } from "@/lib/field/numbers";

const numbers = (text: string) =>
  (wordsToDigits(text).match(/\d+(?:[./]\d+)*/g) ?? []).sort().join("|");

/**
 * Same numbers before and after translation. Number words and native digits count as digits:
 * "and 1 more" -> "और एक और" is preserved; "Hb 8.2" -> "Hb 8" is not.
 */
export function numbersPreserved(source: string, translated: string) {
  return numbers(source) === numbers(translated);
}

export async function translateAnswer(
  answer: string,
  target: AnswerLanguage,
  key: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ text: string; language: AnswerLanguage; note?: string }> {
  if (target === "en") return { text: answer, language: "en" };
  try {
    const res = await fetchImpl("https://api.sarvam.ai/translate", {
      method: "POST",
      headers: {
        "api-subscription-key": key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        // "visits" alone is translated as "trips" in Hindi; "home visits" is unambiguous.
        input: answer.replace(/\b(?<!home )visit(s?)\b/gi, "home visit$1"),
        source_language_code: "en-IN",
        target_language_code: `${target}-IN`,
        model: "mayura:v1",
        mode: "formal",
        numerals_format: "international",
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`translate ${res.status}`);
    const text = String((await res.json()).translated_text ?? "").trim();
    if (!text) throw new Error("empty translation");
    if (!numbersPreserved(answer, text))
      return {
        text: answer,
        language: "en",
        note: "Translation changed a number; showing English",
      };
    return { text, language: target };
  } catch (e) {
    return {
      text: answer,
      language: "en",
      note:
        e instanceof Error
          ? `Translation unavailable (${e.message})`
          : "Translation unavailable",
    };
  }
}
