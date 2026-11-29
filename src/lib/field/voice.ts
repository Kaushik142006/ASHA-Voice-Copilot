import { SilenceGate } from "./silence";
import { pcmWav } from "@/lib/demo/recordings";
import {
  SYMPTOMS,
  type Complaint,
  type Field,
  type Locale,
  type Presence,
  type Symptom,
  type VisitInput,
} from "./types";
import { languages } from "./i18n";
import { wordsToDigits } from "./numbers";
import { prepareForSpeech } from "./speech";
// Deliberately bounded local extractor, not a claim of general multilingual STT.
export function normalizeNumbers(text: string): string {
  const value = wordsToDigits(text.toLowerCase());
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
const NEGATED_SYMPTOM = new RegExp(
  `^\\s*${NEGATOR}${COPULA}${CLAUSE_END}`,
  "u",
);
/** Negator followed by more words: "रक्तस्राव नहीं रुक रहा" negates a verb, not the symptom. */
const NEGATED_VERB = new RegExp(`^\\s*${NEGATOR}(?![\\p{L}\\p{M}])`, "u");
const NEGATED_BEFORE = /(?:^|[\s,.;])(?:no|not|without|bina|बिना)\s*$/u;

/** Classify one symptom mention. Ambiguous negation is "uncertain", never "absent". */
export function classifyMention(before: string, after: string): Presence {
  if (NEGATED_BEFORE.test(before) || NEGATED_SYMPTOM.test(after))
    return "absent";
  if (NEGATED_VERB.test(after)) return "uncertain";
  return "present";
}
/** Ranges that make a spoken number believable for each field (not clinical thresholds). */
// Must stay within the server schema (StructuredVisitSchema in src/lib/db/schema.ts),
// or a confirmed visit could never sync.
export const PLAUSIBLE: Record<Field, [number, number]> = {
  systolic: [60, 250],
  diastolic: [40, 150],
  hb: [3, 20],
  gestation: [1, 10],
};
const inRange = (field: Field, v: number) =>
  v >= PLAUSIBLE[field][0] && v <= PLAUSIBLE[field][1];
function plausibleBp(sys: number, dia: number) {
  return inRange("systolic", sys) && inRange("diastolic", dia) && sys > dia;
}

/**
 * Read the answer to ONE guided question ("What is the upper BP number?").
 * Accepts "140", "140 है", "ऊपर वाला एक सौ चालीस", "one forty", "BP 140 by 90" (fills both).
 * Returns null when the answer holds no single believable value.
 */
export function answerForField(
  text: string,
  context: Field,
): Partial<VisitInput> | null {
  const labelled = extractReadings(text).patch;
  if (labelled[context] != null) return labelled;
  if (context === "systolic" || context === "diastolic") {
    const asBp = extractReadings(`BP ${text}`).patch;
    if (asBp.systolic != null && asBp.diastolic != null) return asBp;
  }
  const numbers = [
    ...new Set(
      [...normalizeNumbers(text).matchAll(/\d+(?:\.\d+)?/g)]
        .map((m) => Number(m[0]))
        .filter((v) => inRange(context, v)),
    ),
  ];
  if (numbers.length === 1) return { [context]: numbers[0] };
  if (
    context === "systolic" &&
    numbers.length === 2 &&
    plausibleBp(numbers[0], numbers[1])
  )
    return { systolic: numbers[0], diastolic: numbers[1] };
  return null;
}

/** A number that was clearly said for this field but is outside the believable range (e.g. BP 279). */
export function outOfRangeNumber(text: string, context: Field): number | null {
  const numbers = [...normalizeNumbers(text).matchAll(/\d+(?:\.\d+)?/g)].map(
    (m) => Number(m[0]),
  );
  if (!numbers.length || numbers.some((v) => inRange(context, v))) return null;
  return numbers[0];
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
  // Labelled BP: "BP 140 by 90", "BP 140/90", "BP 140 90", "BP hai 140 aur 90", or just "BP 140".
  const BP_LABEL =
    "(?:\\bbp\\b|b\\.p\\.?|blood pressure|बीपी|बी\\.पी\\.?|रक्तदाब|रक्तचाप|ಬಿಪಿ|இரத்த அழுத்தம்|பிபி)";
  const BP_SEP =
    "(?:by|upon|over|on|बाय|बटा|बटे|batta|bata|ಬೈ|ಬಾಯ್|பை|ಮತ್ತು|மற்றும்|\\/|पर|aur|और|आणि|ani|and|to|-|,)";
  const FILLER =
    "(?:\\s*(?:is|was|hai|है|था|थी|होता|आहे|ahe|aahe|कितना|reading))*";
  const pairs: [number, number][] = [];
  const singles: number[] = [];
  for (const m of input.matchAll(
    new RegExp(
      `${BP_LABEL}${FILLER}\\s*[:=]?\\s*(\\d{2,3})(?:\\s*${BP_SEP}?\\s*(\\d{2,3}))?`,
      "gu",
    ),
  )) {
    const sys = Number(m[1]);
    const dia = m[2] ? Number(m[2]) : null;
    if (dia !== null && plausibleBp(sys, dia)) pairs.push([sys, dia]);
    else singles.push(sys);
  }
  // Unlabelled pair, only when clearly a BP: "130 by 85", "130/85".
  if (!pairs.length && !singles.length)
    for (const m of input.matchAll(
      /(?<![\d.])(\d{2,3})\s*(?:by|over|upon|बाय|ಬೈ|பை|\/)\s*(\d{2,3})(?![\d.])/gu,
    )) {
      const sys = Number(m[1]);
      const dia = Number(m[2]);
      if (plausibleBp(sys, dia)) pairs.push([sys, dia]);
    }
  // Each BP number named on its own: "BP upper number 120, lower number 80" (this is also how
  // the Kannada read-back says it, so a worker repeating it is understood: "ಮೇಲಿನ ಸಂಖ್ಯೆ 120").
  const NOT_LETTER = "(?<![\\p{L}\\p{M}])";
  const NUMBER_WORD =
    "(?:\\s*(?:number|reading|value|संख्या|आंकड़ा|अंक|ಸಂಖ್ಯೆ|ಅಂಕಿ|எண்))?";
  const ENDS = "(?!\\d|\\.\\d)";
  const labelled = (label: string, field: Field) =>
    [
      ...input.matchAll(
        new RegExp(
          `${NOT_LETTER}${label}${NUMBER_WORD}${FILLER}\\s*[:=]?\\s*(\\d{2,3})${ENDS}`,
          "gu",
        ),
      ),
    ]
      .map((m) => Number(m[1]))
      .filter((v) => inRange(field, v));
  const upper = labelled(
    "(?:upper|top|systolic|ऊपर(?:\\s*(?:वाला|वाली|का|की))?|ऊपरी|वरचा|वरची|वरील|ಮೇಲಿನ|ಮೇಲ್ಭಾಗದ|மேல்)",
    "systolic",
  );
  const lower = labelled(
    "(?:lower|bottom|diastolic|नीचे(?:\\s*(?:वाला|वाली|का|की))?|निचला|खालचा|खालची|खालील|ಕೆಳಗಿನ|ಕೆಳಭಾಗದ|கீழ்)",
    "diastolic",
  );
  assign("systolic", [...pairs.map((p) => p[0]), ...singles, ...upper]);
  assign("diastolic", [...pairs.map((p) => p[1]), ...lower]);
  assign(
    "hb",
    [
      ...input.matchAll(
        /(?:\bhb\b|ha?emoglobin|हिमोग्लोबिन|हीमोग्लोबिन|एचबी|ಹಿಮೋಗ್ಲೋಬಿನ್|ஹீமோகுளோபின்)(?:\s*(?:is|was|hai|है|था|आहे|ahe|level|ಮಟ್ಟ|ಮಟ್ಟವು|ಇದೆ|स्तर|लेवल|पातळी|அளவு))*\s*[:=]?\s*(\d+(?:\.\d+)?)/gu,
      ),
    ].map((m) => Number(m[1])),
  );
  const monthValues = [
    ...[
      ...input.matchAll(
        /(\d+)(?:st|nd|rd|th)?\s*(?:months?|mahine|mahina|maheene|mahinay|महिना|महिने|महीना|महीने|महिन्यांची|ತಿಂಗಳು|ತಿಂಗಳ|ಮಾಸ|மாதம்|மாத)/gu,
      ),
    ].map((m) => Number(m[1])),
    ...[
      ...input.matchAll(
        /(?:pregnancy\s+months?|gestation(?:\s+months?)?|month(?:s)?(?:\s+of\s+pregnancy)?|(?:ಗರ್ಭಾವಸ್ಥೆಯ|ಗರ್ಭಿಣಿಯ|ಗರ್ಭಧಾರಣೆಯ)\s*ತಿಂಗಳು|ತಿಂಗಳು|ತಿಂಗಳ(?:ು)?|thingal[uai]*|tingal[uai]*|mahina|महिना|महीना|மாதம்)(?:\s*(?:is|to|ಇದೆ|ಅನ್ನು|ಗೆ|ಹಾಗೆ|hai|है|आहे|change|ಮಾಡಿ|ಬದಲಿಸಿ|=|:))*\s*(\d+)(?!\d|\.\d)/gu,
      ),
    ].map((m) => Number(m[1])),
  ];
  assign("gestation", monthValues);
  // Fallback word lists (the server extractor handles free phrasing). Keep each language's
  // wording in step with the spoken symptom question (voice_symptoms in src/messages/*.json).
  const terms: Record<Symptom, string[]> = {
    bleeding: [
      "bleeding",
      "रक्तस्राव",
      "खून आ",
      "खून जा",
      "अंगावरून जाणे",
      "ರಕ್ತಸ್ರಾವ",
      "ರಕ್ತ ಹೋಗ",
      "ரத்தப்போக்கு",
      "இரத்தப்போக்கு",
    ],
    convulsions: [
      "convulsion",
      "fits",
      "seizure",
      "आकडी",
      "झटके",
      "दौरे",
      "ಸೆಳೆತ",
      "ಫಿಟ್ಸ್",
      "வலிப்பு",
    ],
    unconsciousness: [
      "unconscious",
      "fainted",
      "बेशुद्ध",
      "बेहोश",
      "ಪ್ರಜ್ಞೆ",
      "மயக்கம்",
      "நினைவிழந்",
    ],
    severe_headache: [
      "severe headache",
      "bad headache",
      "तीव्र डोकेदुखी",
      "खूप डोके दुख",
      "तेज सिरदर्द",
      "तेज़ सिरदर्द",
      "सिर में तेज",
      "ತೀವ್ರ ತಲೆನೋವು",
      "ಜೋರಾಗಿ ತಲೆನೋವು",
      "கடும் தலைவலி",
      "கடுமையான தலைவலி",
    ],
    blurred_vision: [
      "blurred vision",
      "blurry",
      "धूसर",
      "अंधुक",
      "धुँधला",
      "धुंधला",
      "ಮಸುಕು",
      "ಮಸುಕಾದ",
      "மங்கலான",
      "மங்கலாக",
    ],
    face_hands_swelling: [
      "face swelling",
      "swelling of face",
      "swollen face",
      "swollen hands",
      "चेहरा सुज",
      "चेहरा किंवा हात सुज",
      "हात सुज",
      "चेहरे में सूजन",
      "चेहरे पर सूजन",
      "हाथों में सूजन",
      "ಮುಖ ಊತ",
      "ಮುಖ ಅಥವಾ ಕೈ ಊತ",
      "ಕೈ ಊತ",
      "முக வீக்கம்",
      "முகம் வீக்கம்",
      "கை வீக்கம்",
    ],
    reduced_fetal_movement: [
      "reduced fetal movement",
      "less baby movement",
      "baby moving less",
      "बाळाची हालचाल कमी",
      "बच्चे की हलचल कम",
      "बच्चे का कम हिलना",
      "बच्चा कम हिल",
      "ಮಗುವಿನ ಚಲನೆ ಕಡಿಮೆ",
      "குழந்தை அசைவு குறைவு",
      "குழந்தை அசைவு குறைந்",
    ],
    feet_swelling: [
      "swollen feet",
      "feet swelling",
      "पाय सुज",
      "पैरों में सूजन",
      "पैर में सूजन",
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
        const after = input.slice(
          index + term.length,
          index + term.length + 30,
        );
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

/** One speech request, as shown in development diagnostics. Never holds keys, audio or transcripts. */
export interface VoiceDiagnostic {
  kind: "stt" | "tts";
  requested: string;
  actual: string;
  model?: string;
  voice?: string;
  locale: Locale;
  status: number | "error" | "timeout";
  latencyMs: number;
  fallbackReason?: string;
}
/** Development-only: last requests on window.__ashaVoice and in the console. */
export function recordVoiceDiagnostic(entry: VoiceDiagnostic) {
  if (typeof window === "undefined" || process.env.NODE_ENV === "production")
    return;
  const w = window as unknown as { __ashaVoice?: VoiceDiagnostic[] };
  w.__ashaVoice = [...(w.__ashaVoice ?? []).slice(-19), entry];
  console.info("[voice]", entry);
}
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
  | "unsupported"
  | "limited"
  | "signedOut";

function listenServer(
  locale: Locale,
  onText: (text: string) => void,
  onEnd: () => void,
  onError: (reason?: ListenErrorReason) => void,
  onProcessing?: () => void,
  provider: "sarvam" | "bhashini" | "prisma" = "prisma",
): ListenHandle {
  if (mediaRecorderSupported()) {
    let aborted = false;
    let finished = false;
    let recorder: MediaRecorder | null = null;
    let stream: MediaStream | null = null;
    const chunks: Blob[] = [];
    const controller = new AbortController();
    let recordingTimer: ReturnType<typeof setTimeout> | undefined;
    let monitorTimer: ReturnType<typeof setInterval> | undefined;
    let monitorContext: AudioContext | null = null;
    let emptyCapture = false;

    const releaseStream = () => {
      clearTimeout(recordingTimer);
      clearInterval(monitorTimer);
      if (monitorContext) {
        void monitorContext.close().catch(() => {});
        monitorContext = null;
      }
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
        if (aborted || finished) {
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
          if (emptyCapture) {
            onEnd();
            onError("empty");
            return;
          }
          const rawMime = recorder?.mimeType || mimeType || "audio/webm";
          const cleanMime = (rawMime.split(";")[0] || "audio/webm").trim();
          let blob = new Blob(chunks, { type: cleanMime });
          if (!blob.size) {
            onEnd();
            onError("empty");
            return;
          }
          onProcessing?.();
          try {
            if (provider === "bhashini" || provider === "prisma") {
              const context = new AudioContext();
              try {
                const audio = await context.decodeAudioData(
                  await blob.arrayBuffer(),
                );
                blob = new Blob(
                  [
                    pcmWav(
                      Array.from({ length: audio.numberOfChannels }, (_, i) =>
                        audio.getChannelData(i),
                      ),
                      audio.sampleRate,
                    ),
                  ],
                  { type: "audio/wav" },
                );
              } finally {
                await context.close();
              }
              if (aborted) return;
            }
            const formData = new FormData();
            formData.append(
              "audio",
              blob,
              provider === "bhashini" || provider === "prisma"
                ? "visit.wav"
                : "visit.webm",
            );
            formData.append("language", locale);
            formData.append("provider", provider);
            const sttStart = performance.now();
            const res = await fetch("/api/stt", {
              method: "POST",
              body: formData,
              signal: AbortSignal.any([
                controller.signal,
                AbortSignal.timeout(14000),
              ]),
            });
            if (aborted) return;
            const meta = (await res
              .clone()
              .json()
              .catch(() => ({}))) as { provider?: string; model?: string };
            recordVoiceDiagnostic({
              kind: "stt",
              requested: provider,
              actual: res.ok ? (meta.provider ?? provider) : "failed",
              model: meta.model,
              locale,
              status: res.status,
              latencyMs: Math.round(performance.now() - sttStart),
            });
            if (res.status === 429 || res.status === 401) {
              onEnd();
              onError(res.status === 429 ? "limited" : "signedOut");
              return;
            }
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
        // End the answer on silence instead of making each guided turn wait 25 seconds.
        // If local monitoring is unavailable, the visible Stop button and hard cap still work.
        if (typeof AudioContext !== "undefined") {
          try {
            monitorContext = new AudioContext();
            const source = monitorContext.createMediaStreamSource(stream),
              analyser = monitorContext.createAnalyser();
            analyser.fftSize = 1024;
            source.connect(analyser);
            const samples = new Float32Array(analyser.fftSize),
              gate = new SilenceGate(performance.now());
            void monitorContext.resume().catch(() => {});
            monitorTimer = setInterval(() => {
              if (!recorder || recorder.state !== "recording") return;
              analyser.getFloatTimeDomainData(samples);
              const rms = Math.sqrt(
                samples.reduce((total, n) => total + n * n, 0) / samples.length,
              );
              const ended = gate.observe(rms, performance.now());
              if (ended) {
                emptyCapture = ended === "no-speech";
                recorder.stop();
              }
            }, 100);
          } catch {
            if (monitorContext) {
              void monitorContext.close().catch(() => {});
              monitorContext = null;
            }
          }
        }
        recordingTimer = setTimeout(() => {
          if (recorder?.state === "recording") recorder.stop();
        }, 25000);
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
      controller.abort();
      if (recorder && recorder.state !== "inactive") {
        recorder.stop();
      } else {
        releaseStream();
      }
    };
    return finish;
  }

  return listenBrowser(locale, onText, onEnd, onError);
}
function listenBrowser(
  locale: Locale,
  onText: (text: string) => void,
  onEnd: () => void,
  onError: (reason?: ListenErrorReason) => void,
): ListenHandle {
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

function announceVoiceProvider(
  provider: "sarvam" | "bhashini" | "prisma" | "browser" | "manual",
) {
  window.dispatchEvent(
    new CustomEvent("asha-voice-provider", { detail: provider }),
  );
}
type SttConfig = { configured: boolean; provider?: string };
let sttConfigCache: { at: number; value: Promise<SttConfig> } | null = null;
/** Which speech service the server uses. Cached for a minute so a mic tap records at once. */
function sttConfig(): Promise<SttConfig> {
  if (sttConfigCache && Date.now() - sttConfigCache.at < 60_000)
    return sttConfigCache.value;
  const value = fetch("/api/stt", {
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  }).then((response) =>
    response.ok ? (response.json() as Promise<SttConfig>) : { configured: false },
  );
  sttConfigCache = { at: Date.now(), value };
  value.catch(() => {
    sttConfigCache = null;
  });
  return value;
}
/** Test hook: forget the cached speech configuration. */
export function resetSttConfigCache() {
  sttConfigCache = null;
}
export function listen(
  ...args: [
    Locale,
    (text: string) => void,
    () => void,
    (reason?: ListenErrorReason) => void,
    (() => void)?,
  ]
): ListenHandle {
  const [locale, onText, onEnd, onError, onProcessing] = args;
  const browser = () => {
    const available = !!(
      window.SpeechRecognition || window.webkitSpeechRecognition
    );
    announceVoiceProvider(available ? "browser" : "manual");
    return listenBrowser(locale, onText, onEnd, onError);
  };
  if (!mediaRecorderSupported()) return browser();
  let canceled = false;
  let active: ListenHandle | undefined;
  const controller = new AbortController();
  const fallback = () => {
    if (!canceled) active = browser();
  };
  void sttConfig()
    .then((config) => {
      if (canceled) return;
      if (!config.configured) {
        fallback();
        return;
      }
      const selected =
        config.provider === "prisma"
          ? "prisma"
          : config.provider === "bhashini"
            ? "bhashini"
            : "sarvam";
      announceVoiceProvider(selected);
      active = listenServer(
        locale,
        onText,
        onEnd,
        (reason) => {
          if (canceled) return;
          // The configured service failed after she spoke: say so and let her retry.
          // Switching to browser recognition here would silently drop what she just said.
          if (reason === "unsupported") fallback();
          else onError(reason);
        },
        onProcessing,
        selected,
      );
    })
    .catch(() => fallback());
  const finish: ListenHandle = () => {
    if (active) active();
    else {
      canceled = true;
      controller.abort();
      onEnd();
    }
  };
  finish.abort = () => {
    canceled = true;
    controller.abort();
    active?.abort?.();
  };
  return finish;
}

export type ReadbackProvider = "timbre" | "sarvam" | "browser" | "unavailable";
function announceReadback(provider: ReadbackProvider, reason = "") {
  window.dispatchEvent(
    new CustomEvent("asha-readback-provider", { detail: { provider, reason } }),
  );
}
function browserSpeak(
  text: string,
  locale: Locale,
  onEnd: (succeeded?: boolean) => void,
  gen = ttsGeneration,
  reason = "",
): boolean {
  const voice =
    "speechSynthesis" in window
      ? window.speechSynthesis
          .getVoices()
          .find((v) => v.lang.toLowerCase().startsWith(locale))
      : undefined;
  if (!voice) {
    announceReadback("unavailable", reason);
    return false;
  }
  window.speechSynthesis.cancel();
  const speech = new SpeechSynthesisUtterance(prepareForSpeech(text, locale));
  speech.voice = voice;
  speech.lang = voice.lang;
  speech.rate = 1.0;
  let completed = false;
  const finish = (success: boolean) => {
    if (gen !== ttsGeneration || completed) return;
    completed = true;
    if (!success) announceReadback("unavailable", reason);
    onEnd(success);
  };
  speech.onend = () => finish(true);
  speech.onerror = () => finish(false);
  announceReadback("browser", reason);
  window.speechSynthesis.speak(speech);
  return true;
}
export function speak(
  text: string,
  locale: Locale,
  onEnd: (succeeded?: boolean) => void,
): boolean {
  const gen = ++ttsGeneration;
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.src = "";
    activeAudio = null;
  }
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  if (
    typeof navigator !== "undefined" &&
    navigator.onLine &&
    typeof fetch === "function"
  ) {
    void (async () => {
      let reason = "provider_failed",
        fellBack = false;
      const ttsStart = performance.now();
      const fallback = () => {
        if (gen !== ttsGeneration || fellBack) return;
        fellBack = true;
        activeAudio = null;
        recordVoiceDiagnostic({
          kind: "tts",
          requested: "cloud",
          actual: "browser",
          locale,
          status: "error",
          latencyMs: Math.round(performance.now() - ttsStart),
          fallbackReason: reason,
        });
        if (!browserSpeak(text, locale, onEnd, gen, reason)) onEnd(false);
      };
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, language: locale }),
          // Timbre takes 7–11 s for a full Kannada read-back; a shorter limit fell back to the device voice.
          signal: AbortSignal.timeout(30000),
        });
        if (gen !== ttsGeneration) return;
        const data = await res.json().catch(() => ({}));
        if (res.ok)
          recordVoiceDiagnostic({
            kind: "tts",
            requested: "cloud",
            actual: data.provider ?? "unknown",
            model: data.model,
            voice: data.voice,
            locale,
            status: res.status,
            latencyMs: Math.round(performance.now() - ttsStart),
          });
        if (!res.ok) {
          reason =
            res.status === 429
              ? "rate_limited"
              : res.status === 401
                ? "signed_out"
                : data.reason === "not_configured"
                  ? "not_configured"
                  : "provider_failed";
          throw new Error("Read-back unavailable");
        }
        if (!data.audioBase64) throw new Error("Missing audio");
        const player = new Audio(
          `data:${data.contentType || "audio/wav"};base64,${data.audioBase64}`,
        );
        activeAudio = player;
        player.onended = () => {
          if (activeAudio === player) activeAudio = null;
          if (gen === ttsGeneration && !fellBack) onEnd(true);
        };
        player.onerror = fallback;
        await player.play().catch((err: unknown) => {
          reason =
            err instanceof Error && err.name === "NotAllowedError"
              ? "autoplay_blocked"
              : "playback_failed";
          throw err;
        });
        if (gen !== ttsGeneration) {
          player.pause();
          return;
        }
        if (!fellBack)
          announceReadback(data.provider === "timbre" ? "timbre" : "sarvam");
      } catch {
        fallback();
      }
    })();
    return true;
  }
  return browserSpeak(text, locale, onEnd, gen, "offline");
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

/**
 * What the ASHA was asked before this utterance:
 * one field, several readings at once, or the open "any problem today?" question.
 */
export type VoiceContext = Field | Field[] | "symptoms";

/** Readings the question asked for (a BP question covers both numbers); null = any. */
export function askedFields(context?: VoiceContext): Field[] | null {
  if (!context || context === "symptoms") return null;
  const list = Array.isArray(context) ? context : [context];
  const out = new Set<Field>(list);
  if (out.has("systolic") || out.has("diastolic")) {
    out.add("systolic");
    out.add("diastolic");
  }
  return [...out];
}

/**
 * Unlabelled numbers in an answer to "tell me month, BP and Hb":
 * each still-missing asked field takes a leftover number only when exactly one fits it
 * and that number fits no other still-missing field. Anything ambiguous is left for re-asking.
 */
export function assignUnlabelled(
  text: string,
  asked: Field[],
  patch: Partial<VisitInput>,
  current?: Partial<VisitInput>,
): Partial<VisitInput> {
  const used = new Set(
    (["gestation", "systolic", "diastolic", "hb"] as Field[])
      .map((f) => patch[f])
      .filter((v): v is number => typeof v === "number"),
  );
  const leftover = [
    ...new Set(
      [...normalizeNumbers(text).matchAll(/\d+(?:\.\d+)?/g)]
        .map((m) => Number(m[0]))
        .filter((v) => !used.has(v)),
    ),
  ];
  const fits = (field: Field, v: number) =>
    inRange(field, v) && (field === "hb" || Number.isInteger(v));
  // A lone BP number is taken only when the other BP number is already known
  // ("88" after the upper 135 was heard); two bare numbers are left to the server or a re-ask.
  const known = (f: Field) => (patch[f] ?? current?.[f]) != null;
  const open = asked.filter(
    (f) =>
      patch[f] == null &&
      (f === "systolic"
        ? known("diastolic")
        : f === "diastolic"
          ? known("systolic")
          : true),
  );
  const out: Partial<VisitInput> = {};
  for (const field of open) {
    const candidates = leftover.filter((v) => fits(field, v));
    if (
      candidates.length === 1 &&
      !open.some((other) => other !== field && fits(other, candidates[0]))
    )
      out[field] = candidates[0];
  }
  return out;
}

export function mergeTranscript(
  current: VisitInput,
  text: string,
  context?: VoiceContext,
): VisitInput {
  let parsed = extractReadings(text);
  const asked = askedFields(context);
  if (typeof context === "string" && context !== "symptoms") {
    const answer = answerForField(text, context);
    if (answer)
      parsed = {
        patch: { ...parsed.patch, ...answer },
        unclear: parsed.unclear.filter((f) => !(f in answer)),
      };
  } else if (asked) {
    const extra = assignUnlabelled(text, asked, parsed.patch, current);
    parsed = {
      patch: { ...parsed.patch, ...extra },
      unclear: parsed.unclear.filter((f) => !(f in extra)),
    };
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
const NONE_WORDS = new Set([
  "no",
  "none",
  "nothing",
  "nope",
  "problem",
  "problems",
  "any",
  "nahi",
  "nahin",
  "kuch",
  "koi",
  "fine",
  "ok",
  "okay",
  "all",
  "is",
  "there",
  "she",
  "has",
  "नहीं",
  "नही",
  "कुछ",
  "कोई",
  "तकलीफ़",
  "तकलीफ",
  "परेशानी",
  "समस्या",
  "है",
  "सब",
  "ठीक",
  "नाही",
  "काही",
  "कुठलाही",
  "त्रास",
  "आहे",
  "बरी",
  "बरं",
  "ಇಲ್ಲ",
  "ಏನೂ",
  "ಯಾವುದೇ",
  "ಯಾವುದೂ",
  "ತೊಂದರೆ",
  "ಸಮಸ್ಯೆ",
  "ಚೆನ್ನಾಗಿದ್ದಾರೆ",
  "இல்லை",
  "எதுவும்",
  "ஒன்றும்",
  "தொந்தரவு",
  "பிரச்சனை",
  "நன்றாக",
  "இருக்கிறார்",
]);
/** "No", "nothing", "कोई तकलीफ़ नहीं", "ಏನೂ ಇಲ್ಲ": a plain answer that there is no problem today. */
export function isNoneReply(text: string) {
  const words = text
    .toLowerCase()
    .replace(/[.,!?।؟'"’]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const negations = [
    "no",
    "none",
    "nothing",
    "nope",
    "nahi",
    "nahin",
    "नहीं",
    "नही",
    "नाही",
    "ಇಲ್ಲ",
    "இல்லை",
  ];
  return (
    words.length > 0 &&
    words.length <= 8 &&
    words.every((w) => NONE_WORDS.has(w)) &&
    words.some((w) => negations.includes(w) || w === "ಏನೂ" || w === "எதுவும்")
  );
}

const DANGER_HINTS: [Symptom, RegExp][] = [
  [
    "bleeding",
    /bleed|haemorrh|hemorrh|blood loss|spotting|रक्तस्राव|ರಕ್ತಸ್ರಾವ|ரத்தப்போக்கு|இரத்தப்போக்கு/i,
  ],
  ["convulsions", /convuls|seizure|\bfits?\b|eclamp|झटके|आकडी|ಸೆಳೆತ|வலிப்பு/i],
  ["unconsciousness", /unconscious|faint|passed out|बेहोश|बेशुद्ध|ಪ್ರಜ್ಞೆ|மயக்கம்/i],
  [
    "severe_headache",
    /(severe|bad|intense|strong|terrible)\s+headache|headache.*(severe|bad)/i,
  ],
  ["blurred_vision", /blur|vision|seeing|dim sight|धुंधला|अंधुक|ಮಸುಕ|மங்கல/i],
  [
    "face_hands_swelling",
    /swell\w*\s+(of\s+)?(the\s+)?(face|hands?)|(face|hands?)\s+swell|puffy face/i,
  ],
  [
    "feet_swelling",
    /swell\w*\s+(of\s+)?(the\s+)?(feet|foot|legs?|ankles?)|(feet|foot|legs?|ankles?)\s+swell/i,
  ],
  [
    "reduced_fetal_movement",
    /(fetal|foetal|baby)\s+(movement|moving|kicks?)|not moving|moving less/i,
  ],
];
/** The danger sign a free-text complaint describes, if any. */
export function dangerSignFor(text: string): Symptom | null {
  for (const [sign, re] of DANGER_HINTS) if (re.test(text)) return sign;
  return null;
}

/** Add complaints, skipping ones already recorded (same English label or same words). */
export function addComplaints(
  existing: Complaint[] | undefined,
  added: Complaint[],
): Complaint[] {
  const out = [...(existing ?? [])];
  const key = (s: string) => s.trim().toLowerCase();
  for (const c of added) {
    const said = c.said.trim().slice(0, 120);
    const en = c.en.trim().slice(0, 80);
    if (!said && !en) continue;
    if (
      out.some(
        (o) =>
          (en && key(o.en) === key(en)) || (said && key(o.said) === key(said)),
      )
    )
      continue;
    out.push({ said: said || en, en });
  }
  return out.slice(0, 8);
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
  unconscious: "unconsciousness",
  severe_headache: "severe_headache",
  blurred_vision: "blurred_vision",
  face_hands_swelling: "face_hands_swelling",
  swelling_feet_face: "face_hands_swelling",
  reduced_fetal_movement: "reduced_fetal_movement",
  absent_fetal_movement: "reduced_fetal_movement",
  feet_swelling: "feet_swelling",
  swelling_feet: "feet_swelling",
};

export async function extractWithServer(
  current: VisitInput,
  text: string,
  locale: Locale,
  context?: VoiceContext,
): Promise<VisitInput> {
  const local = mergeTranscript(current, text, context);
  // A one-field answer already understood locally: no network round trip.
  const answeredLocally =
    typeof context === "string" &&
    context !== "symptoms" &&
    local[context] !== null &&
    !local.unclear.includes(context);

  if (
    !mediaRecorderSupported() ||
    typeof navigator === "undefined" ||
    !navigator.onLine ||
    typeof fetch !== "function" ||
    answeredLocally
  ) {
    return local;
  }

  try {
    const res = await fetch("/api/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(14000),
      body: JSON.stringify({
        transcript: text,
        question: questionHint(context),
        language: locale,
      }),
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

/** Tells the extractor, in English, which question the ASHA was answering. */
const FIELD_HINT: Record<Field, string> = {
  systolic: "BP upper (systolic) number",
  diastolic: "BP lower (diastolic) number",
  hb: "haemoglobin (Hb, g/dL)",
  gestation: "month of pregnancy",
};
export function questionHint(context?: VoiceContext): string | undefined {
  if (!context) return undefined;
  if (context === "symptoms")
    return "Does the woman have any problem or danger sign today? A plain 'no' / 'nothing' means no symptoms.";
  const list = Array.isArray(context) ? context : [context];
  return `Please tell: ${list.map((f) => FIELD_HINT[f]).join(", ")}`;
}

export interface ServerFields {
  gestation_months?: number | null;
  bp_systolic?: number | null;
  bp_diastolic?: number | null;
  hemoglobin?: number | null;
  symptoms?: string[];
  negative_symptoms?: string[];
  complaints?: { en: string; said: string }[];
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
  context?: VoiceContext,
): VisitInput {
  const next: VisitInput = { ...local, symptoms: { ...local.symptoms } };
  const asked = askedFields(context);
  const unclear = new Set(local.unclear);
  const serverValues: Partial<Record<Field, number>> = {};
  if (typeof f.gestation_months === "number")
    serverValues.gestation = f.gestation_months;
  if (typeof f.bp_systolic === "number") serverValues.systolic = f.bp_systolic;
  if (typeof f.bp_diastolic === "number")
    serverValues.diastolic = f.bp_diastolic;
  if (typeof f.hemoglobin === "number") serverValues.hb = f.hemoglobin;
  // Answering a readings question: accept only the fields it asked for.
  // (A one-field "upper BP" question also accepts the lower number when both were said.)
  if (asked)
    for (const field of Object.keys(serverValues) as Field[])
      if (
        !asked.includes(field) ||
        (context === "diastolic" && field === "systolic")
      )
        delete serverValues[field];
  for (const field of Object.keys(serverValues) as Field[])
    if (!inRange(field, serverValues[field]!)) delete serverValues[field];

  for (const [field, value] of Object.entries(serverValues) as [
    Field,
    number,
  ][]) {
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
  // A "symptom" outside the danger-sign list (fever, vomiting) is kept as a complaint, not dropped.
  const offList: Complaint[] = [];
  for (const raw of f.symptoms || []) {
    const mapped = SERVER_SYMPTOM_MAP[raw];
    if (mapped && SYMPTOMS.includes(mapped)) serverPresent.add(mapped);
    else if (typeof raw === "string" && raw.trim())
      offList.push({ en: raw.replace(/_/g, " ").trim(), said: "" });
  }
  if (f.fetal_movement === "reduced" || f.fetal_movement === "absent")
    serverPresent.add("reduced_fetal_movement");

  for (const symptom of serverPresent) {
    next.symptoms[symptom] =
      utteranceSymptoms[symptom] === "absent" ||
      utteranceSymptoms[symptom] === "uncertain"
        ? "uncertain"
        : "present";
  }
  const complaints = [...(f.complaints ?? []), ...offList];
  if (complaints.length) {
    // Safety net: a "complaint" that reads like a danger sign is never filed away as a note.
    // It becomes an uncertain danger sign, which the ASHA must answer yes/no before saving.
    const plain: Complaint[] = [];
    for (const c of complaints) {
      const sign = dangerSignFor(`${c.en} ${c.said}`);
      if (sign) {
        if (next.symptoms[sign] !== "present")
          next.symptoms[sign] = "uncertain";
      } else plain.push(c);
    }
    if (plain.length) next.complaints = addComplaints(next.complaints, plain);
  }
  // Denied by the server ("no bleeding"): recorded as absent only if nothing local disagrees.
  for (const raw of f.negative_symptoms || []) {
    const mapped = SERVER_SYMPTOM_MAP[raw];
    if (!mapped || serverPresent.has(mapped) || next.symptoms[mapped]) continue;
    next.symptoms[mapped] = "absent";
  }
  next.unclear = [...unclear];
  return next;
}
