import type { Field, Locale, Symptom, VisitInput } from "./types";
import { languages } from "./i18n";
// Deliberately bounded local extractor, not a claim of general multilingual STT.
const words: Record<string, string> = {
  "एकशे पस्तीस": "135",
  अठ्ठ्याऐंशी: "88",
  सातवा: "7",
  छठा: "6",
  पाचवा: "5",
  सात: "7",
  सहावा: "6",
  आठवा: "8",
  आठ: "8",
  दोन: "2",
  दो: "2",
  ಎಂಟನೇ: "8",
  ಐದನೇ: "5",
  ஐந்தாவது: "5",
  எட்டு: "8",
  இரண்டு: "2",
  ಎಂಟು: "8",
  ಎರಡು: "2",
};
export function normalizeNumbers(text: string): string {
  let value = text.toLowerCase().replace(/[०-९೦-೯௦-௯]/g, (char) => {
    const c = char.charCodeAt(0);
    return String(
      c >= 0x0be6 && c <= 0x0bef
        ? c - 0x0be6
        : c >= 0x0ce6 && c <= 0x0cef
          ? c - 0x0ce6
          : c - 0x0966,
    );
  });
  for (const [word, num] of Object.entries(words))
    value = value.replaceAll(word, num);
  return value.replace(
    /(\d+)\s*(?:पॉइंट|पॉईंट|दशमलव|दशांश|point|decimal|ಪಾಯಿಂಟ್|புள்ளி)\s*(\d+)/g,
    "$1.$2",
  );
}
export function extractReadings(text: string): {
  patch: Partial<VisitInput>;
  unclear: Field[];
} {
  const input = normalizeNumbers(text);
  const patch: Partial<VisitInput> = {};
  const unclear: Field[] = [];
  const assign = (field: Field, values: number[]) => {
    const unique = [...new Set(values)];
    if (unique.length === 1) patch[field] = unique[0];
    else if (unique.length > 1) unclear.push(field);
  };
  const bp = [
    ...input.matchAll(
      /(?:\bbp\b|blood pressure|बीपी|रक्तदाब|रक्तचाप|ಬಿಪಿ|இரத்த அழுத்தம்)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(?:by|upon|over|बाय|ಬೈ|பை|\/|पर)\s*(\d+(?:\.\d+)?)/g,
    ),
  ];
  assign(
    "systolic",
    bp.map((m) => Number(m[1])),
  );
  assign(
    "diastolic",
    bp.map((m) => Number(m[2])),
  );
  assign(
    "hb",
    [
      ...input.matchAll(
        /(?:\bhb\b|ha?emoglobin|हिमोग्लोबिन|हीमोग्लोबिन|ಹಿಮೋಗ್ಲೋಬಿನ್|ஹீமோகுளோபின்)\s*[:=]?\s*(\d+(?:\.\d+)?)/g,
      ),
    ].map((m) => Number(m[1])),
  );
  assign(
    "gestation",
    [
      ...input.matchAll(
        /(\d+)\s*(?:months?|महिना|महिने|महीना|महीने|ತಿಂಗಳು|ತಿಂಗಳ|மாதம்|மாத)/g,
      ),
    ].map((m) => Number(m[1])),
  );
  const terms: Record<Symptom, string[]> = {
    bleeding: ["bleeding", "रक्तस्राव", "रத்தப்போக்கு", "ரத்தப்போக்கு", "ರಕ್ತಸ್ರಾವ"],
    convulsions: [
      "convulsions",
      "आकडी",
      "दौरे",
      "ವಲிப்பு",
      "ವಲಿಪು",
      "ಸೆಳೆತ",
      "வலிப்பு",
    ],
    unconsciousness: ["unconscious", "बेशुद्ध", "बेहोश", "ಪ್ರಜ್ಞೆ", "மயக்கம்"],
    severe_headache: [
      "severe headache",
      "तीव्र डोकेदुखी",
      "तेज सिरदर्द",
      "ತೀವ್ರ ತಲೆನೋವು",
      "கடும் தலைவலி",
    ],
    blurred_vision: ["blurred vision", "धूसर", "धुँधला", "ಮಸುಕು", "மங்கலான"],
    face_hands_swelling: [
      "face swelling",
      "swollen hands",
      "चेहरा सुज",
      "चेहरे में सूजन",
      "ಮುಖ ಊತ",
      "முக வீக்கம்",
    ],
    reduced_fetal_movement: [
      "reduced fetal movement",
      "बाळाची हालचाल कमी",
      "बच्चे की हलचल कम",
      "ಮಗುವಿನ ಚಲನೆ ಕಡಿಮೆ",
      "குழந்தை அசைவு குறைவு",
    ],
    feet_swelling: [
      "swollen feet",
      "पाय सुज",
      "पैरों में सूजन",
      "ಕಾಲು ಊತ",
      "கால் வீக்கம்",
    ],
  };
  const symptoms: VisitInput["symptoms"] = {};
  for (const [key, aliases] of Object.entries(terms)) {
    const results: boolean[] = [];
    for (const term of aliases) {
      let start = 0;
      let index = input.indexOf(term, start);
      while (index >= 0) {
        const before = input.slice(Math.max(0, index - 16), index);
        const after = input.slice(
          index + term.length,
          index + term.length + 22,
        );
        results.push(
          /\b(?:no|not|without)\s*$/.test(before) ||
            /^\s*(?:नाही|नहीं|ಇಲ್ಲ|இல்லை|absent|is absent|नसणे)/.test(after),
        );
        start = index + term.length;
        index = input.indexOf(term, start);
      }
    }
    if (results.length)
      symptoms[key as Symptom] = results.every((x) => x)
        ? "absent"
        : results.every((x) => !x)
          ? "present"
          : "uncertain";
  }
  if (Object.keys(symptoms).length) patch.symptoms = symptoms;
  return { patch, unclear };
}
interface SpeechResult {
  isFinal: boolean;
  [index: number]: { transcript: string };
}
interface SpeechEvent {
  resultIndex: number;
  results: { length: number; [index: number]: SpeechResult };
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
declare global {
  interface Window {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  }
}
export function speechSupported() {
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}
export function listen(
  locale: Locale,
  onText: (text: string) => void,
  onEnd: () => void,
  onError: () => void,
) {
  const Constructor =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Constructor) {
    onError();
    return () => {};
  }
  const recognition = new Constructor();
  recognition.lang = languages.find((l) => l.id === locale)!.voice;
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.onresult = (event) => {
    let text = "";
    for (let i = event.resultIndex; i < event.results.length; i++)
      if (event.results[i].isFinal)
        text += event.results[i][0].transcript + " ";
    if (text.trim()) onText(text.trim());
    else onError();
  };
  recognition.onerror = () => onError();
  recognition.onend = onEnd;
  try {
    recognition.start();
  } catch {
    onError();
  }
  return () => recognition.stop();
}
export function speak(
  text: string,
  locale: Locale,
  onEnd: (succeeded?: boolean) => void,
): boolean {
  if (!("speechSynthesis" in window)) return false;
  const voice = window.speechSynthesis
    .getVoices()
    .find((v) => v.lang.toLowerCase().startsWith(locale));
  if (!voice) return false;
  window.speechSynthesis.cancel();
  const speech = new SpeechSynthesisUtterance(text);
  speech.voice = voice;
  speech.lang = voice.lang;
  speech.rate = 0.85;
  speech.onend = () => onEnd(true);
  speech.onerror = () => onEnd(false);
  window.speechSynthesis.speak(speech);
  return true;
}

/** Exact commands only: a correction containing 'yes' must never confirm a visit. */
export function confirmationReply(text: string): "yes" | "no" | "unclear" {
  const reply = text
    .trim()
    .toLowerCase()
    .replace(/[.!?,।؟]+$/g, "")
    .trim();
  if (
    [
      "yes",
      "correct",
      "हो",
      "होय",
      "हाँ",
      "हां",
      "ಹೌದು",
      "ಆಮೇ",
      "ஆமாம்",
      "ஆம்",
    ].includes(reply)
  )
    return "yes";
  if (["no", "नाही", "नहीं", "ಇಲ್ಲ", "இல்லை"].includes(reply)) return "no";
  return "unclear";
}

export function mergeTranscript(
  current: VisitInput,
  text: string,
  context?: Field,
): VisitInput {
  let parsed = extractReadings(text);
  const normalized = normalizeNumbers(text)
    .trim()
    .replace(/[.!?।]+$/, "");
  if (context && /^\d+(?:\.\d+)?$/.test(normalized))
    parsed = { patch: { [context]: Number(normalized) }, unclear: [] };
  else if (context === "systolic" || context === "diastolic") {
    if (!Object.keys(parsed.patch).length)
      parsed = extractReadings(`BP ${text}`);
  }
  const resolved = Object.keys(parsed.patch) as Field[];
  return {
    ...current,
    ...parsed.patch,
    symptoms: { ...current.symptoms, ...parsed.patch.symptoms },
    transcript: current.transcript ? `${current.transcript}\n${text}` : text,
    unclear: [
      ...new Set([
        ...current.unclear.filter((f) => !resolved.includes(f)),
        ...parsed.unclear,
      ]),
    ],
  };
}
export function isNotMeasured(text: string) {
  return /^(?:not measured|not available|मोजलं नाही|मोजले नाही|नहीं मापा|मापा नहीं|ಅಳೆದಿಲ್ಲ|ಅಳತೆ ಮಾಡಿಲ್ಲ|அளவிடவில்லை)[.!?।]*$/i.test(
    text.trim(),
  );
}
