import { SYMPTOMS, type Field, type Locale, type Presence, type Symptom, type VisitInput } from "./types";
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
const NEGATOR =
  "(?:नहीं|नही|नाही|nahi|nahin|nahee|nai|ಇಲ್ಲ|illa|இல்லை|illai|absent|is absent|नसणे)";
const COPULA = "(?:\\s+(?:है|हैं|hai|hain|आहे|ahe|aahe))?";
const CLAUSE_END =
  "(?=\\s*(?:$|[,.;!?।]|(?:and|aur|और|आणि|ani|but|par|पर|लेकिन|lekin)(?![\\p{L}\\p{M}])))";
/** Negator that closes the clause: "bleeding nahi hai", "रक्तस्राव नाही." */
const NEGATED_SYMPTOM = new RegExp(`^\\s*${NEGATOR}${COPULA}${CLAUSE_END}`, "u");
/** Negator followed by more words: "रक्तस्राव नहीं रुक रहा" negates a verb, not the symptom. */
const NEGATED_VERB = new RegExp(`^\\s*${NEGATOR}(?![\\p{L}\\p{M}])`, "u");
const NEGATED_BEFORE = /(?:^|[\s,.;])(?:no|not|without|bina|बिना)\s*$/u;

/** Classify one symptom mention. Ambiguous negation is "uncertain", never "absent". */
export function classifyMention(before: string, after: string): Presence {
  if (NEGATED_BEFORE.test(before) || NEGATED_SYMPTOM.test(after)) return "absent";
  if (NEGATED_VERB.test(after)) return "uncertain";
  return "present";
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
    const results: Presence[] = [];
    for (const term of aliases) {
      let index = input.indexOf(term);
      while (index >= 0) {
        const before = input.slice(Math.max(0, index - 16), index);
        const after = input.slice(index + term.length, index + term.length + 30);
        results.push(classifyMention(before, after));
        index = input.indexOf(term, index + term.length);
      }
    }
    if (results.length)
      symptoms[key as Symptom] = results.every((x) => x === "absent")
        ? "absent"
        : results.every((x) => x === "present")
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
export type ListenHandle = (() => void) & { abort?: () => void };

export function mediaRecorderSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== "undefined"
  );
}

export function speechSupported() {
  return (
    mediaRecorderSupported() ||
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
  );
}

let activeAudio: HTMLAudioElement | null = null;
let ttsGeneration = 0;

export function stopPlayback() {
  ttsGeneration++;
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.src = "";
    activeAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export type ListenErrorReason =
  | "permission"
  | "empty"
  | "network"
  | "unsupported";

export function listen(
  locale: Locale,
  onText: (text: string) => void,
  onEnd: () => void,
  onError: (reason?: ListenErrorReason) => void,
  onProcessing?: () => void,
): ListenHandle {
  if (mediaRecorderSupported()) {
    let aborted = false;
    let finished = false;
    let recorder: MediaRecorder | null = null;
    let stream: MediaStream | null = null;
    const chunks: Blob[] = [];

    const releaseStream = () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
        stream = null;
      }
    };

    const startCapture = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
          },
        });
        if (aborted) {
          releaseStream();
          return;
        }
        const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : MediaRecorder.isTypeSupported("audio/webm")
            ? "audio/webm"
            : MediaRecorder.isTypeSupported("audio/mp4")
              ? "audio/mp4"
              : "";

        recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) chunks.push(event.data);
        };

        recorder.onstop = async () => {
          releaseStream();
          if (aborted) return;
          const rawMime = recorder?.mimeType || mimeType || "audio/webm";
          const cleanMime = (rawMime.split(";")[0] || "audio/webm").trim();
          const blob = new Blob(chunks, { type: cleanMime });
          if (!blob.size) {
            onEnd();
            onError("empty");
            return;
          }
          onProcessing?.();
          try {
            const formData = new FormData();
            formData.append("audio", blob, "visit.webm");
            formData.append("language", locale);
            formData.append("provider", "sarvam");
            const res = await fetch("/api/stt", {
              method: "POST",
              body: formData,
            });
            if (aborted) return;
            if (!res.ok) {
              const errData = await res.json().catch(() => ({}));
              throw new Error(errData.error || `STT failed (${res.status})`);
            }
            const data = (await res.json()) as { transcript?: string };
            const transcript = (data.transcript || "").trim();
            onEnd();
            if (transcript) onText(transcript);
            else onError("empty");
          } catch {
            if (!aborted) {
              onEnd();
              onError("network");
            }
          }
        };

        recorder.start(250);
      } catch (err: unknown) {
        releaseStream();
        if (!aborted) {
          onEnd();
          const name = err instanceof Error ? err.name : "";
          if (
            name === "NotAllowedError" ||
            name === "PermissionDeniedError" ||
            name === "NotFoundError"
          ) {
            onError("permission");
          } else {
            onError("unsupported");
          }
        }
      }
    };

    void startCapture();

    const finish: ListenHandle = () => {
      if (finished || aborted) return;
      finished = true;
      if (recorder && recorder.state !== "inactive") {
        try {
          recorder.requestData();
        } catch {}
        recorder.stop();
      } else {
        releaseStream();
        onEnd();
      }
    };
    finish.abort = () => {
      aborted = true;
      if (recorder && recorder.state !== "inactive") {
        recorder.stop();
      } else {
        releaseStream();
      }
    };
    return finish;
  }

  const Constructor =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Constructor) {
    onError("unsupported");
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
    else onError("empty");
  };
  recognition.onerror = () => onError("unsupported");
  recognition.onend = onEnd;
  try {
    recognition.start();
  } catch {
    onError("unsupported");
  }
  const stop: ListenHandle = () => recognition.stop();
  stop.abort = () => recognition.abort();
  return stop;
}

function browserSpeak(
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

export function speak(
  text: string,
  locale: Locale,
  onEnd: (succeeded?: boolean) => void,
): boolean {
  if (
    mediaRecorderSupported() &&
    typeof navigator !== "undefined" &&
    navigator.onLine &&
    typeof fetch === "function"
  ) {
    const gen = ++ttsGeneration;
    if (activeAudio) {
      activeAudio.pause();
      activeAudio.src = "";
      activeAudio = null;
    }
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();

    void (async () => {
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, language: locale }),
        });
        if (gen !== ttsGeneration) return;
        if (!res.ok) throw new Error(`TTS failed (${res.status})`);
        const data = (await res.json()) as {
          audioBase64?: string;
          contentType?: string;
        };
        if (!data.audioBase64 || gen !== ttsGeneration) {
          throw new Error("Missing audio");
        }
        const player = new Audio(
          `data:${data.contentType || "audio/wav"};base64,${data.audioBase64}`,
        );
        activeAudio = player;
        player.onended = () => {
          if (activeAudio === player) activeAudio = null;
          if (gen === ttsGeneration) onEnd(true);
        };
        player.onerror = () => {
          if (activeAudio === player) activeAudio = null;
          if (gen === ttsGeneration && !browserSpeak(text, locale, onEnd)) {
            onEnd(false);
          }
        };
        await player.play();
      } catch {
        if (gen !== ttsGeneration) return;
        if (!browserSpeak(text, locale, onEnd)) {
          onEnd(false);
        }
      }
    })();

    return true;
  }

  return browserSpeak(text, locale, onEnd);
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

const SERVER_SYMPTOM_MAP: Record<string, Symptom> = {
  bleeding: "bleeding",
  antepartum_hemorrhage: "bleeding",
  convulsions: "convulsions",
  fits: "convulsions",
  seizure: "convulsions",
  eclampsia: "convulsions",
  unconsciousness: "unconsciousness",
  severe_headache: "severe_headache",
  blurred_vision: "blurred_vision",
  face_hands_swelling: "face_hands_swelling",
  swelling_feet_face: "face_hands_swelling",
  reduced_fetal_movement: "reduced_fetal_movement",
  absent_fetal_movement: "reduced_fetal_movement",
  feet_swelling: "feet_swelling",
};

export async function extractWithServer(
  current: VisitInput,
  text: string,
  locale: Locale,
  context?: Field,
): Promise<VisitInput> {
  const local = mergeTranscript(current, text, context);
  const normalized = normalizeNumbers(text)
    .trim()
    .replace(/[.!?।]+$/, "");

  if (
    !mediaRecorderSupported() ||
    typeof navigator === "undefined" ||
    !navigator.onLine ||
    typeof fetch !== "function" ||
    (context && /^\d+(?:\.\d+)?$/.test(normalized))
  ) {
    return local;
  }

  try {
    const res = await fetch("/api/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript: text, language: locale }),
    });
    if (!res.ok) return local;

    const data = (await res.json()) as { fields?: ServerFields };
    const f = data.fields;
    if (!f) return local;

    return reconcileServerFields(current, local, text, f, context);
  } catch {
    return local;
  }
}

export interface ServerFields {
  gestation_months?: number | null;
  bp_systolic?: number | null;
  bp_diastolic?: number | null;
  hemoglobin?: number | null;
  symptoms?: string[];
  fetal_movement?: "reduced" | "normal" | "absent" | null;
}

/**
 * Combine the local rule extractor with the server (Sarvam) extraction for ONE utterance.
 * Safety rules: a disagreement is never resolved silently.
 *  - Number: if both read a value from this utterance and they differ, the field is cleared and marked unclear
 *    so the read-back asks again. If only the server read it (e.g. spoken number words), the server value is used.
 *  - Symptom: if the local extractor says "absent" and the server says present, it becomes "uncertain".
 *    A symptom the local extractor found present is never removed by the server.
 */
export function reconcileServerFields(
  current: VisitInput,
  local: VisitInput,
  text: string,
  f: ServerFields,
  context?: Field,
): VisitInput {
  const next: VisitInput = { ...local, symptoms: { ...local.symptoms } };
  const unclear = new Set(local.unclear);
  const serverValues: Partial<Record<Field, number>> = {};
  if (typeof f.gestation_months === "number") serverValues.gestation = f.gestation_months;
  if (typeof f.bp_systolic === "number") serverValues.systolic = f.bp_systolic;
  if (typeof f.bp_diastolic === "number") serverValues.diastolic = f.bp_diastolic;
  if (typeof f.hemoglobin === "number") serverValues.hb = f.hemoglobin;

  for (const [field, value] of Object.entries(serverValues) as [Field, number][]) {
    const localRead = local[field] !== current[field] && local[field] !== null;
    if (localRead && local[field] !== value) {
      next[field] = null;
      unclear.add(field);
    } else if (!localRead) {
      next[field] = value;
      unclear.delete(field);
    } else {
      unclear.delete(field);
    }
  }

  const utteranceSymptoms = extractReadings(text).patch.symptoms ?? {};
  const serverPresent = new Set<Symptom>();
  for (const raw of f.symptoms || []) {
    const mapped = SERVER_SYMPTOM_MAP[raw];
    if (mapped && SYMPTOMS.includes(mapped)) serverPresent.add(mapped);
  }
  if (f.fetal_movement === "reduced" || f.fetal_movement === "absent")
    serverPresent.add("reduced_fetal_movement");

  for (const symptom of serverPresent) {
    next.symptoms[symptom] =
      utteranceSymptoms[symptom] === "absent" || utteranceSymptoms[symptom] === "uncertain"
        ? "uncertain"
        : "present";
  }
  next.unclear = [...unclear];
  return next;
}
