import {
  extractReadings,
  PLAUSIBLE,
  answerForField,
  normalizeNumbers,
} from "./voice";
import type { Draft, Field, VisitInput } from "./types";
const fields: Field[] = ["gestation", "systolic", "diastolic", "hb"];
/** Explicitly named fields only. A bare "four" needs a selected field, never a guess. */
export function spokenCorrection(raw: string, context?: Field) {
  // "month from 3 to 4" / "ತಿಂಗಳು 3 ರಿಂದ 4" / "3 से 4": keep only the new value.
  // Only with an explicit "from" word, so a BP pair like "120 to 80" is never cut.
  const text = normalizeNumbers(raw)
    .replace(
      /\bfrom\s+\d+(?:\.\d+)?(?:\s*(?:by|upon|over|\/)\s*\d+)?\s+to\s+/gu,
      "",
    )
    .replace(
      /\d+(?:\.\d+)?\s*(?:ರಿಂದ|ಇಂದ|से|पासून|वरून|இலிருந்து|இருந்து)\s+/gu,
      "",
    );
  const parsed = extractReadings(text);
  if (context) {
    const contextual = answerForField(text, context);
    if (contextual) {
      parsed.patch = { ...parsed.patch, ...contextual };
      parsed.unclear = parsed.unclear.filter((f) => !(f in contextual));
    }
  }
  return parsed;
}
export function correctedDraft(
  draft: Draft,
  patch: Partial<VisitInput>,
  said = "",
): Draft | null {
  const named = fields.filter((f) =>
    Object.prototype.hasOwnProperty.call(patch, f),
  );
  if (
    named.some((f) => {
      const n = patch[f];
      return (
        n !== null &&
        (typeof n !== "number" ||
          !Number.isFinite(n) ||
          n < PLAUSIBLE[f][0] ||
          n > PLAUSIBLE[f][1] ||
          (f !== "hb" && !Number.isInteger(n)))
      );
    })
  )
    return null;
  const changes = named.filter((f) => draft.input[f] !== patch[f]);
  const symptoms = patch.symptoms
    ? { ...draft.input.symptoms, ...patch.symptoms }
    : draft.input.symptoms;
  const symptomChange = Object.entries(symptoms).some(
    ([k, v]) => draft.input.symptoms[k as keyof typeof symptoms] !== v,
  );
  if (!changes.length && !symptomChange) return null;
  const at = new Date().toISOString();
  return {
    ...draft,
    input: {
      ...draft.input,
      ...Object.fromEntries(named.map((f) => [f, patch[f]])),
      symptoms,
      unclear: draft.input.unclear.filter((f) => !named.includes(f)),
      transcript: said
        ? `${draft.input.transcript}\n${said}`.trim()
        : draft.input.transcript,
    },
    corrections: [
      ...draft.corrections,
      ...changes.map((field) => ({
        field,
        before: draft.input[field],
        after: patch[field] as number | null,
        at,
      })),
    ],
  };
}
