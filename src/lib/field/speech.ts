// Text meant to be heard, not read. Two jobs:
//  1. readbackSpeech: a natural spoken summary of a visit in the ASHA's language
//     (the on-screen labels like "BP · upper number" sound robotic when spoken).
//  2. prepareForSpeech: rewrites numbers so the speech engine says them right. Sarvam Bulbul
//     reads "120/80" in Kannada as "nooru by embattu" (drops the 20), so Kannada numbers are
//     spelled out as words and every "a/b" becomes "a <by> b". Verified by a TTS -> STT round trip.
// Wording needs native-speaker review (docs/NUMBER_WORDS_REVIEW.md).
import { KANNADA_NUMBERS } from "./numbers";
import type { Locale, VisitInput } from "./types";

type SymptomState = "present" | "absent" | "uncertain";

const BY: Record<Locale, string> = {
  en: "by",
  hi: "बटा",
  mr: "बाय",
  kn: "ಬೈ",
  ta: "பை",
};
const POINT: Record<Locale, string> = {
  en: "point",
  hi: "पॉइंट",
  mr: "पॉईंट",
  kn: "ಪಾಯಿಂಟ್",
  ta: "பாயிண்ட்",
};
const AND: Record<Locale, string> = {
  en: "and",
  hi: "और",
  mr: "आणि",
  kn: "ಮತ್ತು",
  ta: "மற்றும்",
};

// Spelled in the local script so the voice uses the local accent, not English letters.
const BP_WORD: Record<Locale, string> = {
  en: "BP",
  hi: "बीपी",
  mr: "बीपी",
  kn: "ಬಿಪಿ",
  ta: "பிபி",
};
const HB_WORD: Record<Locale, string> = {
  en: "haemoglobin",
  hi: "हीमोग्लोबिन",
  mr: "हिमोग्लोबिन",
  kn: "ಹಿಮೋಗ್ಲೋಬಿನ್",
  ta: "ஹீமோகுளோபின்",
};

const KN_UNDER_100 = new Map<number, string>();
for (const [w, v] of KANNADA_NUMBERS)
  if (v < 100 && !KN_UNDER_100.has(v)) KN_UNDER_100.set(v, w);
const KN_HUNDREDS: [string, string][] = [
  ["", ""],
  ["ನೂರು", "ನೂರ"],
  ["ಇನ್ನೂರು", "ಇನ್ನೂರ"],
  ["ಮುನ್ನೂರು", "ಮುನ್ನೂರ"],
];

/** Kannada words for 0–399, spaced so the speech engine reads each part ("ನೂರ ಇಪ್ಪತ್ತು"). */
export function kannadaNumber(n: number): string | null {
  if (!Number.isInteger(n) || n < 0 || n > 399) return null;
  if (n === 0) return "ಸೊನ್ನೆ";
  const h = Math.floor(n / 100);
  const rest = n % 100;
  if (h === 0) return KN_UNDER_100.get(rest) ?? null;
  if (rest === 0) return KN_HUNDREDS[h][0];
  const tail = KN_UNDER_100.get(rest);
  return tail ? `${KN_HUNDREDS[h][1]} ${tail}` : null;
}

const KN_DIGITS = "೦೧೨೩೪೫೬೭೮೯";
const toAscii = (s: string) =>
  s.replace(/[೦-೯]/g, (d) => String(KN_DIGITS.indexOf(d)));

/** Makes text safe for the speech engine in the given language. */
export function prepareForSpeech(text: string, locale: Locale): string {
  let out = (locale === "kn" ? toAscii(text) : text)
    .replace(/\s*[·•|]\s*/g, ", ")
    .replace(/(\d+)\s*\/\s*(\d+)/g, `$1 ${BY[locale]} $2`)
    .replace(/\bBP\b/g, BP_WORD[locale])
    .replace(/\bHb\b/g, HB_WORD[locale]);
  if (locale === "kn") {
    out = toAscii(out).replace(/\d+(?:\.\d+)?/g, (num) => {
      const [whole, frac] = num.split(".");
      const w = kannadaNumber(Number(whole));
      if (!w) return num;
      if (!frac) return w;
      const digits = [...frac].map((d) => kannadaNumber(Number(d)));
      return digits.every(Boolean)
        ? `${w} ${POINT.kn} ${digits.join(" ")}`
        : num;
    });
  }
  return out;
}

const T: Record<
  Locale,
  {
    months: (n: number) => string;
    bp: (s: string, d: string) => string;
    bpMissing: string;
    hb: (v: string) => string;
    hbMissing: string;
    monthsMissing: string;
    has: (list: string) => string;
    hasNot: (list: string) => string;
    unsure: (list: string) => string;
    question: string;
  }
> = {
  en: {
    months: (n) => `${n} months pregnant.`,
    bp: (s, d) => `BP ${s} by ${d}.`,
    bpMissing: "BP not measured.",
    hb: (v) => `Haemoglobin ${v}.`,
    hbMissing: "Haemoglobin not measured.",
    monthsMissing: "Pregnancy month not given.",
    has: (l) => `Has ${l}.`,
    hasNot: (l) => `No ${l}.`,
    unsure: (l) => `Not sure about ${l}.`,
    question:
      "Is this right? Say yes to save, or tell me the reading to change.",
  },
  hi: {
    months: (n) => `गर्भ के ${n} महीने।`,
    bp: (s, d) => `बीपी ${s} बटा ${d}।`,
    bpMissing: "बीपी नहीं मापा गया।",
    hb: (v) => `हीमोग्लोबिन ${v}।`,
    hbMissing: "हीमोग्लोबिन नहीं मापा गया।",
    monthsMissing: "महीना नहीं बताया गया।",
    has: (l) => `${l} है।`,
    hasNot: (l) => `${l} नहीं है।`,
    unsure: (l) => `${l} पक्का नहीं है।`,
    question: "क्या यह सही है? सही हो तो हाँ बोलिए, नहीं तो बदलने वाली रीडिंग बताइए।",
  },
  mr: {
    months: (n) => `गरोदरपणाचे ${n} महिने.`,
    bp: (s, d) => `बीपी ${s} बाय ${d}.`,
    bpMissing: "बीपी मोजले नाही.",
    hb: (v) => `हिमोग्लोबिन ${v}.`,
    hbMissing: "हिमोग्लोबिन मोजले नाही.",
    monthsMissing: "महिना सांगितला नाही.",
    has: (l) => `${l} आहे.`,
    hasNot: (l) => `${l} नाही.`,
    unsure: (l) => `${l} नक्की नाही.`,
    question: "हे बरोबर आहे का? बरोबर असेल तर हो म्हणा, नाहीतर बदलायचे वाचन सांगा.",
  },
  kn: {
    months: (n) => `ಗರ್ಭಧಾರಣೆಗೆ ${n} ತಿಂಗಳು.`,
    bp: (s, d) => `ಬಿಪಿ ಮೇಲಿನ ಸಂಖ್ಯೆ ${s}, ಕೆಳಗಿನ ಸಂಖ್ಯೆ ${d}.`,
    bpMissing: "ಬಿಪಿ ಅಳೆದಿಲ್ಲ.",
    hb: (v) => `ಹಿಮೋಗ್ಲೋಬಿನ್ ಮಟ್ಟ ${v}.`,
    hbMissing: "ಹಿಮೋಗ್ಲೋಬಿನ್ ಅಳೆದಿಲ್ಲ.",
    monthsMissing: "ತಿಂಗಳು ಹೇಳಿಲ್ಲ.",
    has: (l) => `${l} ಇದೆ.`,
    hasNot: (l) => `${l} ಇಲ್ಲ.`,
    unsure: (l) => `${l} ಖಚಿತವಿಲ್ಲ.`,
    question:
      "ವಿವರಗಳು ಸರಿಯಾಗಿವೆಯೇ? ಸರಿಯಾಗಿದ್ದರೆ ಹೌದು ಎಂದು ಹೇಳಿ. ತಿದ್ದುಪಡಿ ಇದ್ದರೆ ಬದಲಾಯಿಸಬೇಕಾದ ಅಳತೆ ಹೇಳಿ.",
  },
  ta: {
    months: (n) => `கர்ப்பம் ${n} மாதம்.`,
    bp: (s, d) => `பிபி ${s} பை ${d}.`,
    bpMissing: "பிபி அளவிடவில்லை.",
    hb: (v) => `ஹீமோகுளோபின் ${v}.`,
    hbMissing: "ஹீமோகுளோபின் அளவிடவில்லை.",
    monthsMissing: "மாதம் சொல்லப்படவில்லை.",
    has: (l) => `${l} உள்ளது.`,
    hasNot: (l) => `${l} இல்லை.`,
    unsure: (l) => `${l} உறுதியில்லை.`,
    question:
      "இது சரியா? சரி என்றால் ஆமாம் என்று சொல்லுங்கள், இல்லையென்றால் மாற்ற வேண்டிய அளவைச் சொல்லுங்கள்.",
  },
};

export const joinList = (items: string[], locale: Locale) =>
  items.length < 2
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} ${AND[locale]} ${items.at(-1)}`;

/**
 * A natural spoken read-back of the visit, e.g. (hi)
 * "सुनीता। गर्भ के 8 महीने। बीपी 145 बटा 95। हीमोग्लोबिन 9.8। सिर दर्द है। क्या यह सही है? …"
 * `symptomLabel` gives the localised symptom name. Pass the result through prepareForSpeech.
 */
export function readbackSpeech(
  locale: Locale,
  name: string,
  input: Pick<
    VisitInput,
    "gestation" | "systolic" | "diastolic" | "hb" | "symptoms"
  > &
    Partial<Pick<VisitInput, "complaints">>,
  symptomLabel: (key: string) => string,
  withQuestion = true,
): string {
  const t = T[locale];
  const parts = [name ? `${name}.` : ""];
  parts.push(
    input.gestation != null ? t.months(input.gestation) : t.monthsMissing,
  );
  parts.push(
    input.systolic != null && input.diastolic != null
      ? t.bp(String(input.systolic), String(input.diastolic))
      : t.bpMissing,
  );
  parts.push(input.hb != null ? t.hb(String(input.hb)) : t.hbMissing);
  const by = (state: SymptomState) =>
    Object.entries(input.symptoms ?? {})
      .filter(([, v]) => v === state)
      .map(([k]) =>
        locale === "en" ? symptomLabel(k).toLowerCase() : symptomLabel(k),
      );
  // Other problems she described are read back in her own words.
  const present = [
    ...by("present"),
    ...(input.complaints ?? []).map((c) => c.said),
  ];
  const absent = by("absent");
  const unsure = by("uncertain");
  if (present.length) parts.push(t.has(joinList(present, locale)));
  if (absent.length) parts.push(t.hasNot(joinList(absent, locale)));
  if (unsure.length) parts.push(t.unsure(joinList(unsure, locale)));
  if (withQuestion) parts.push(t.question);
  return parts.filter(Boolean).join(" ");
}
