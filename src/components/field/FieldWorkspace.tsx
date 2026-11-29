"use client";
import { refreshHouseholds } from "@/lib/field/storage";

type SignedInAsha = { id: string; name: string; village: string };
import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Download,
  Heart,
  Home,
  Languages,
  Leaf,
  Loader2,
  MapPin,
  Mic,
  Pencil,
  Phone,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Square,
  Stethoscope,
  Users,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { languages, translate, type MessageKey } from "@/lib/field/i18n";
import { spokenCorrection, correctedDraft } from "@/lib/field/corrections";
import { joinList, readbackSpeech } from "@/lib/field/speech";
import {
  SYMPTOMS,
  type Database,
  type Draft,
  type Field,
  type Symptom,
  type Locale,
  type Patient,
  type Visit,
  type VisitInput,
  type RiskResult,
} from "@/lib/field/types";
import { newDraft } from "@/lib/field/flow";
import { evaluateVisit, uncertainDangerSymptoms } from "@/lib/field/risk";
import { scenarios } from "@/lib/field/demo";
import {
  commitVisit,
  pullDeliveryStatuses,
  readDatabase,
  resetDatabase,
  saveDraft,
  subscribe,
  syncVisits,
} from "@/lib/field/storage";
import {
  extractReadings,
  extractWithServer,
  outOfRangeNumber,
  isNotMeasured,
  isNoneReply,
  addComplaints,
  confirmationReply,
  listen,
  speak,
  speechSupported,
  stopPlayback,
  type ListenErrorReason,
  type ListenHandle,
} from "@/lib/field/voice";

type Copy = (key: MessageKey) => string;
const fields: Field[] = ["gestation", "systolic", "diastolic", "hb"];
const formatDate = (date: string, locale: Locale) =>
  new Date(date).toLocaleDateString(`${locale}-IN`, {
    day: "numeric",
    month: "short",
  });
function Badge({ risk, t }: { risk: RiskResult; t: Copy }) {
  const level =
    risk.level === "none" && risk.incomplete ? "incomplete" : risk.level;
  return (
    <span className={`field-badge ${level}`}>
      {level === "none" ? (
        <CheckCircle2 size={14} />
      ) : (
        <AlertTriangle size={14} />
      )}{" "}
      {t(level)}
    </span>
  );
}
function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="field-modal"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="field-modal-head">
        <h2>{title}</h2>
        <button className="field-icon" onClick={onClose} aria-label={title}>
          <X size={21} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Readings({ input, t }: { input: VisitInput; t: Copy }) {
  return (
    <div className="field-reading-grid">
      {fields.map((field) => (
        <div key={field} className="field-reading">
          <span>{t(field)}</span>
          <strong>
            {input[field] ?? "—"}
            <small>
              {field === "hb"
                ? "g/dL"
                : field === "systolic" || field === "diastolic"
                  ? "mmHg"
                  : ""}
            </small>
          </strong>
        </div>
      ))}
    </div>
  );
}
function Warning({
  risk,
  t,
  phone,
  confirmed = false,
}: {
  risk: RiskResult;
  confirmed?: boolean;
  t: Copy;
  phone: string;
}) {
  if (risk.level !== "red") return null;
  return (
    <div className="field-urgent" role="alert">
      <AlertTriangle size={25} />
      <div>
        <strong>{t("red")}</strong>
        {!confirmed && <p>{t("provisional")}</p>}
        <div className="field-row">
          {phone ? (
            <a className="field-small-btn" href={`tel:${phone}`}>
              <Phone size={16} />
              {t("callAnm")}
            </a>
          ) : (
            <span>{t("noContact")}</span>
          )}
          <a className="field-small-btn" href="tel:108">
            <Phone size={16} />
            {t("call108")}
          </a>
        </div>
      </div>
    </div>
  );
}
export default function FieldWorkspace() {
  const [locale, setLocale] = useState<Locale>("en");
  const t: Copy = (key) => translate(locale, key);
  const [view, setView] = useState<"home" | "patients" | "visits" | "settings">(
    "home",
  );
  const [db, setDb] = useState<Database>({
    patients: [],
    visits: [],
    draft: null,
  });
  const [hydrated, setHydrated] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editing, setEditing] = useState(false);
  const [result, setResult] = useState<Visit | null>(null);
  const [query, setQuery] = useState("");
  const [patientDetail, setPatientDetail] = useState<Patient | null>(null);
  const [online, setOnline] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [checked, setChecked] = useState(false);
  const [modal, setModal] = useState<"discard" | "speech" | "reset" | null>(
    null,
  );
  const [correction, setCorrection] = useState<Field | null>(null);
  const [correctValue, setCorrectValue] = useState("");
  const [correctionText, setCorrectionText] = useState("");
  const [voiceProvider, setVoiceProvider] = useState<
    "sarvam" | "bhashini" | "prisma" | "browser" | "manual"
  >("manual");
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [speechConsent, setSpeechConsent] = useState(false);
  const [audio, setAudio] = useState(false);
  const [readbackProvider, setReadbackProvider] = useState<
    "timbre" | "sarvam" | "browser" | "unavailable" | null
  >(null);
  const [audioNotice, setAudioNotice] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneDraft, setPhoneDraft] = useState("");
  const [notice, setNotice] = useState("");
  const pendingSpeech = useRef<(() => void) | null>(null);
  const voiceEpoch = useRef(0);
  const voiceMisses = useRef<{
    draftId: string | null;
    failures: Partial<Record<Field, number>>;
    skipped: Set<Field>;
  }>({ draftId: null, failures: {}, skipped: new Set() });
  const autoReview = useRef(false);
  const voiceConfirmationRef = useRef<
    ((consented?: boolean, replay?: boolean) => void) | null
  >(null);
  const [voicePrompt, setVoicePrompt] = useState("");
  // Instructions already spoken for a visit stage ("<draft id>:readings"): a mic retry
  // listens straight away instead of replaying them. "Repeat instructions" clears the key.
  const spokenPrompts = useRef(new Set<string>());
  // Latest draft for async voice callbacks, so a correction never applies to a stale copy.
  const draftRef = useRef<Draft | null>(null);
  draftRef.current = draft;
  const [reviewStatus, setReviewStatus] = useState<{
    kind: "listening" | "processing" | "updating" | "updated" | "failed";
    text?: string;
  } | null>(null);
  const [flashed, setFlashed] = useState<string[]>([]);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The signed-in field worker (demo sign-in). Null offline or before it loads.
  const [me, setMe] = useState<SignedInAsha | null>(null);
  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { asha: SignedInAsha | null }) => setMe(d.asha))
      .catch(() => {});
  }, []);
  // Last transcript the speech service returned, shown so the ASHA can see what was heard.
  const [lastHeard, setLastHeard] = useState("");
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopMic = useRef<ListenHandle | null>(null);
  const draftWrites = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    if (navigator.onLine) void refreshHouseholds().catch(() => {});
  }, []);
  const refresh = useCallback(async () => {
    try {
      setDb(await readDatabase());
    } catch {
      setError("storageError");
    }
  }, []);
  useEffect(() => {
    let active = true;
    readDatabase()
      .then((data) => {
        if (active) {
          setDb(data);
          setDraft(data.draft);
          setHydrated(true);
        }
      })
      .catch(() => setError("storageError"));
    try {
      const p = JSON.parse(
        localStorage.getItem("asha_field_preferences") || "{}",
      );
      if (languages.some((l) => l.id === p.locale)) setLocale(p.locale);
      if (typeof p.phone === "string" && /^\+?\d{10,15}$/.test(p.phone)) {
        setPhone(p.phone);
        setPhoneDraft(p.phone);
      }
    } catch {}
    const connection = () => {
      setOnline(navigator.onLine);
      if (navigator.onLine)
        void syncVisits()
          .then(() => pullDeliveryStatuses())
          .catch(() => {});
    };
    const providerChanged = (event: Event) => {
      const value = (event as CustomEvent).detail;
      if (
        ["sarvam", "bhashini", "prisma", "browser", "manual"].includes(value)
      ) {
        setVoiceProvider(value);
        setTranscribing(false);
        setListening(value !== "manual");
      }
    };
    const readbackChanged = (event: Event) => {
      const p = (event as CustomEvent).detail?.provider;
      if (["timbre", "sarvam", "browser", "unavailable"].includes(p))
        setReadbackProvider(p);
    };
    window.addEventListener("asha-readback-provider", readbackChanged);
    window.addEventListener("asha-voice-provider", providerChanged);
    connection();
    const deliveryPoll = setInterval(() => {
      if (navigator.onLine)
        void syncVisits()
          .then(() => pullDeliveryStatuses())
          .catch(() => {});
    }, 15000);
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    const unsub = subscribe(() => void refresh());
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      void navigator.serviceWorker
        .register("/sw.js")
        .then(() => navigator.serviceWorker.ready)
        .then((registration) => {
          const urls = performance
            .getEntriesByType("resource")
            .map((entry) => entry.name);
          registration.active?.postMessage({ type: "CACHE_ASSETS", urls });
        })
        .catch(() => {});
    return () => {
      active = false;
      clearInterval(deliveryPoll);
      window.removeEventListener("asha-voice-provider", providerChanged);
      window.removeEventListener("asha-readback-provider", readbackChanged);
      unsub();
      window.removeEventListener("online", connection);
      window.removeEventListener("offline", connection);
      stopMic.current?.();
      window.speechSynthesis?.cancel();
    };
  }, [refresh]);
  useEffect(() => {
    if (!hydrated || savingRef.current) return;
    draftTimer.current = setTimeout(() => {
      draftWrites.current = draftWrites.current
        .then(() => saveDraft(draft))
        .catch(() => setError("storageError"));
    }, 250);
    return () => {
      if (draftTimer.current) clearTimeout(draftTimer.current);
    };
  }, [draft, hydrated]);
  useEffect(() => {
    if (hydrated)
      localStorage.setItem(
        "asha_field_preferences",
        JSON.stringify({ locale, phone }),
      );
    document.documentElement.lang = locale;
  }, [locale, phone, hydrated]);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [view, editing, draft?.stage, result?.id]);
  const patient = db.patients.find((p) => p.id === draft?.input.patientId);
  const risk = draft ? evaluateVisit(draft.input) : null;
  const stopVoice = () => {
    voiceEpoch.current++;
    autoReview.current = false;
    setVoicePrompt("");
    if (stopMic.current?.abort) stopMic.current.abort();
    else stopMic.current?.();
    stopMic.current = null;
    stopPlayback();
    setListening(false);
    setTranscribing(false);
    setAudio(false);
    setReviewStatus(null);
  };
  // A new visit or language cancels anything still recording, transcribing or speaking.
  useEffect(() => {
    stopVoice();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, draft?.id]);
  const handleListenError = (reason?: ListenErrorReason) => {
    setListening(false);
    setTranscribing(false);
    if (reason === "permission") {
      setError("micBlocked");
    } else if (reason === "empty") {
      setError("unclearAudio");
    } else if (reason === "network") {
      setError("sttFailed");
    } else if (reason === "limited") {
      setError("rateLimited");
    } else if (reason === "signedOut") {
      setError("signedOut");
    } else {
      setError("micUnavailable");
    }
  };
  const navigate = (next: typeof view) => {
    stopVoice();
    setAudio(false);
    setListening(false);
    setEditing(false);
    setResult(null);
    setView(next);
    setQuery("");
  };
  const start = (p?: Patient, scenarioId?: string) => {
    if (draft && !p && !scenarioId && draft.stage !== "review") {
      setEditing(true);
      return;
    }
    stopVoice();
    const sample = scenarios.find((s) => s.id === scenarioId);
    const next = newDraft(sample?.patient ?? p?.id ?? "");
    if (sample) {
      next.input.transcript = sample.text;
      setLocale(sample.locale);
    }
    setDraft(next);
    setEditing(true);
    setResult(null);
    setChecked(false);
    setError("");
  };
  const patchInput = (patch: Partial<VisitInput>) => {
    stopVoice();
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            input: {
              ...prev.input,
              ...patch,
              unclear: prev.input.unclear.filter(
                (f) => !Object.prototype.hasOwnProperty.call(patch, f),
              ),
            },
          }
        : prev,
    );
    setChecked(false);
  };
  const applyTranscript = async (text: string) => {
    if (!draft) return;
    const nextInput = await extractWithServer(
      { ...draft.input, transcript: "" },
      text,
      locale,
    );
    const hasFields =
      fields.some(
        (f) => nextInput[f] !== null && nextInput[f] !== draft.input[f],
      ) ||
      Object.keys(nextInput.symptoms).length >
        Object.keys(draft.input.symptoms).length ||
      nextInput.unclear.length > 0;
    if (!hasFields) {
      const localCheck = extractReadings(text);
      if (!Object.keys(localCheck.patch).length && !localCheck.unclear.length) {
        setError("unclearAudio");
        return;
      }
    }
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            input: {
              ...nextInput,
              // "Extract" re-applies the box's own text: never append it to itself.
              transcript: !prev.input.transcript
                ? text
                : prev.input.transcript.includes(text.trim())
                  ? prev.input.transcript
                  : `${prev.input.transcript}\n${text}`,
            },
          }
        : prev,
    );
    setError("");
    setChecked(false);
  };
  const readAloud = (text: string) => {
    setAudioNotice("");
    const started = speak(text, locale, () => setAudio(false));
    setAudio(started);
    if (!started) setAudioNotice("noVoice");
  };
  const readback = () => {
    if (!draft || !patient) return;
    stopVoice();
    readAloud(
      `${readbackSpeech(locale, patientNameForSpeech(patient), draft.input, (k) => t(k as MessageKey), false)} ${t("confirmNumbers")}`,
    );
  };
  const beginSpeech = (forCorrection = false) => {
    setModal(null);
    setSpeechConsent(true);
    setError("");
    if (!online || !speechSupported()) {
      setError("micUnavailable");
      return;
    }
    stopVoice();
    setLastHeard("");
    const epoch = voiceEpoch.current;
    if (forCorrection) {
      setListening(true);
      stopMic.current = listen(
        locale,
        (text) => {
          setTranscribing(false);
          if (epoch === voiceEpoch.current) setCorrectionText(text);
        },
        () => setListening(false),
        handleListenError,
        () => setTranscribing(true),
      );
      return;
    }
    if (!draft) return;
    let working = draft.input;
    const skipped = new Set<Field>();
    // Misses per reading for this visit: asked twice and still not heard -> left for typing.
    // Kept across mic taps, so a re-tap never restarts the loop.
    if (voiceMisses.current.draftId !== draft.id)
      voiceMisses.current = {
        draftId: draft.id,
        failures: {},
        skipped: new Set(),
      };
    const failures = voiceMisses.current.failures;
    voiceMisses.current.skipped.forEach((f) => skipped.add(f));
    const name = patient ? patientNameForSpeech(patient) : "";
    const draftId = draft.id;
    const commit = () =>
      setDraft((prev) => (prev ? { ...prev, input: working } : prev));
    /** Readings still needed: missing, unclear or impossible, and not given up on. */
    const stillNeeded = () => {
      const assessment = evaluateVisit(working);
      return fields.filter(
        (f) =>
          !skipped.has(f) &&
          (working[f] === null ||
            working.unclear.includes(f) ||
            assessment.invalid.includes(f)),
      );
    };
    /** "the month of pregnancy, BP and haemoglobin", in the visit language. */
    // Both BP numbers missing -> "BP"; only one -> name that number ("BP · lower number").
    const spokenFields = (list: Field[]) => {
      const bothBp = list.includes("systolic") && list.includes("diastolic");
      return joinList(
        [
          ...new Set(
            list.map((f) =>
              f === "systolic" || f === "diastolic"
                ? bothBp
                  ? t("voice_f_bp")
                  : t(f)
                : t(`voice_f_${f}` as MessageKey),
            ),
          ),
        ],
        locale,
      );
    };
    const appendTranscript = (text: string) => {
      working = {
        ...working,
        transcript: working.transcript
          ? `${working.transcript}\n${text}`
          : text,
      };
    };
    /** Speak one question, then listen for one answer. The question also stays on screen. */
    // `spoken`: what to say aloud (default: the question). null = already said this visit,
    // so a retry starts listening at once; the full question stays on screen.
    const ask = (
      question: string,
      onAnswer: (text: string) => void,
      spoken?: string | null,
    ) => {
      if (epoch !== voiceEpoch.current) return;
      setVoicePrompt(question);
      const listenNow = () => {
        if (epoch !== voiceEpoch.current) return;
        setListening(true);
        stopMic.current = listen(
          locale,
          (text) => {
            if (epoch !== voiceEpoch.current) return;
            stopMic.current = null;
            setListening(false);
            setLastHeard(text);
            onAnswer(text);
          },
          () => setListening(false),
          handleListenError,
          () => setTranscribing(true),
        );
      };
      if (spoken === null) {
        listenNow();
        return;
      }
      const started = speak(spoken ?? question, locale, (played) => {
        if (epoch !== voiceEpoch.current) return;
        setAudio(false);
        // No voice for this language: the question is on screen, so still listen.
        if (played === false) setAudioNotice("noVoice");
        listenNow();
      });
      setAudio(started);
      if (!started) {
        setAudioNotice("noVoice");
        listenNow();
      }
    };
    const toReview = () => {
      autoReview.current = true;
      setVoicePrompt("");
      setDraft((prev) =>
        prev ? { ...prev, input: working, stage: "review" } : prev,
      );
    };
    // Last step: an uncertain danger sign gets one explicit yes/no question each (B23).
    const askDanger = (pending: string[]) => {
      const [symptom, ...rest] = pending;
      if (!symptom || epoch !== voiceEpoch.current) return toReview();
      ask(
        t("ask_symptom").replace("{symptom}", t(symptom as MessageKey)),
        (reply) => {
          setTranscribing(false);
          const answer = confirmationReply(reply);
          if (answer !== "unclear") {
            working = {
              ...working,
              symptoms: {
                ...working.symptoms,
                [symptom]: answer === "yes" ? "present" : "absent",
              },
            };
            commit();
          }
          askDanger(rest);
        },
      );
    };
    // Step 3: one open question about danger signs ("Any problem today, like …? If nothing, say no.").
    let symptomTries = 0;
    let symptomsAdded = false;
    const handleSymptoms = async (text: string) => {
      if (epoch !== voiceEpoch.current) return;
      if (confirmationReply(text) === "yes") {
        setTranscribing(false);
        ask(t("voice_describeSymptoms"), handleSymptoms);
        return;
      }

      if (isNoneReply(text)) {
        setTranscribing(false);
        working = { ...working, symptomsReviewed: true };
        appendTranscript(text);
        commit();
        return askDanger(uncertainDangerSymptoms(working));
      }
      const before = working;
      const next = await extractWithServer(working, text, locale, "symptoms");
      setTranscribing(false);
      if (epoch !== voiceEpoch.current) return;
      working = { ...next, symptomsReviewed: false };
      commit();
      setChecked(false);
      const understood =
        fields.some((f) => next[f] !== before[f]) ||
        Object.keys(next.symptoms).some(
          (k) => next.symptoms[k as Symptom] !== before.symptoms[k as Symptom],
        ) ||
        (next.complaints?.length ?? 0) > (before.complaints?.length ?? 0);
      if (!understood) {
        // A one-word mumble gets one more try. Anything longer is a problem she described:
        // keep her words for the ANM instead of saying "not understood".
        const words = text.trim().split(/\s+/).filter(Boolean).length;
        if (words < 2 && symptomTries++ < 1) return askSymptoms(true);
        if (words > 0) {
          working = {
            ...working,
            complaints: addComplaints(working.complaints, [
              { said: text.trim(), en: "" },
            ]),
          };
          commit();
        }
      }
      symptomsAdded = true;
      askSymptoms();
    };
    const askSymptoms = (retry = false) => {
      const key = `${draftId}:symptoms`;
      const first = !retry && !symptomsAdded;
      const spoken = retry
        ? t("voice_retryShort")
        : first && spokenPrompts.current.has(key)
          ? null
          : undefined;
      if (first) spokenPrompts.current.add(key);
      ask(
        retry
          ? `${t("voice_retry")} ${t("voice_symptoms")}`
          : t(symptomsAdded ? "voice_moreSymptoms" : "voice_symptoms"),
        handleSymptoms,
        spoken,
      );
    };
    // Steps 1–2: ask for every missing reading at once; then one follow-up for what is still missing.
    // "open" asks the whole question (first time, or nothing was understood);
    // "missing" thanks her and asks only for what is still missing.
    const askReadings = (mode: "open" | "missing", hint = "") => {
      const needed = stillNeeded();
      if (!needed.length) return askSymptoms();
      const body = (mode === "open" ? t("voice_open") : t("voice_missing"))
        .replace("{name}", name)
        .replace("{fields}", spokenFields(needed));
      const question = hint ? `${hint} ${body}` : body;
      // The full "tell me everything together" instruction is spoken once per visit.
      // A failed answer gets one short retry line; the full question stays on screen.
      const key = `${draftId}:readings`;
      let spoken: string | null | undefined;
      if (mode === "open" && !hint) {
        spoken = spokenPrompts.current.has(key) ? null : undefined;
        spokenPrompts.current.add(key);
      } else if (mode === "open" && hint === t("voice_retry"))
        spoken = t("voice_retryShort");
      // An impossible number ("I heard 279") keeps the full question: she must re-measure.
      ask(question, async (text) => {
        if (isNotMeasured(text)) {
          // "Not measured": leave these readings for later, move on.
          setTranscribing(false);
          needed.forEach((f) => {
            skipped.add(f);
            voiceMisses.current.skipped.add(f);
          });
          working = {
            ...working,
            unclear: working.unclear.filter((f) => !needed.includes(f)),
          };
          appendTranscript(text);
          commit();
          return askSymptoms();
        }
        const before = working;
        const next = await extractWithServer(working, text, locale, needed);
        setTranscribing(false);
        if (epoch !== voiceEpoch.current) return;
        working = next;
        commit();
        setChecked(false);
        const remaining = stillNeeded();
        const heardSomething =
          fields.some((f) => next[f] !== before[f]) ||
          Object.keys(next.symptoms).length >
            Object.keys(before.symptoms).length;
        let nextHint = "";
        // Any progress is not a miss: she may give readings a few at a time.
        // An answer with nothing understood is a miss; two misses leave the rest for typing.
        const countMisses = !heardSomething;
        for (const f of needed.filter((f) => remaining.includes(f))) {
          if (countMisses) failures[f] = (failures[f] ?? 0) + 1;
          const heard = outOfRangeNumber(text, f);
          if (heard !== null && !nextHint.includes(String(heard)))
            nextHint = t("ask_outOfRange").replace("{value}", String(heard));
          if ((failures[f] ?? 0) >= 2) {
            skipped.add(f);
            voiceMisses.current.skipped.add(f);
            setError("unclearAudio");
          }
        }
        if (heardSomething) askReadings("missing", nextHint);
        else askReadings("open", nextHint || t("voice_retry"));
      }, spoken);
    };
    askReadings("open");
  };
  const repeatInstructions = () => {
    if (!draft) return;
    spokenPrompts.current.delete(`${draft.id}:readings`);
    spokenPrompts.current.delete(`${draft.id}:symptoms`);
    stopVoice();
    if (!speechConsent) {
      pendingSpeech.current = () => beginSpeech();
      setModal("speech");
      return;
    }
    beginSpeech();
  };
  const flash = (keys: string[]) => {
    setFlashed(keys);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlashed([]), 2600);
  };
  const mic = (forCorrection = false) => {
    if (listening) {
      setListening(false);
      stopMic.current?.();
      stopMic.current = null;
      return;
    }
    if (!speechConsent) {
      pendingSpeech.current = () => beginSpeech(forCorrection);
      setModal("speech");
      return;
    }
    beginSpeech(forCorrection);
  };
  const save = async (voiceConfirmed = false) => {
    if (
      !draft ||
      !patient ||
      !draft.patientConfirmed ||
      (!checked && !voiceConfirmed) ||
      uncertainDangerSymptoms(draft.input).length > 0 ||
      savingRef.current
    )
      return;
    savingRef.current = true;
    if (draftTimer.current) clearTimeout(draftTimer.current);
    stopVoice();
    setSaving(true);
    setError("");
    const visit: Visit = {
      id: draft.id,
      clientId: draft.id,
      patientId: patient.id,
      at: new Date().toISOString(),
      asha: me?.name ?? "ASHA",
      language: locale,
      input: draft.input,
      risk: evaluateVisit(draft.input),
      corrections: draft.corrections,
      confirmed: true,
      share: "queued",
      handled: false,
      outcome: "",
    };
    try {
      await draftWrites.current;
      await commitVisit(visit);
      setDraft(null);
      setEditing(false);
      setResult(visit);
      setChecked(false);
      await refresh();
      if (online)
        void syncVisits()
          .then(refresh)
          .catch(() => {});
    } catch {
      setError("storageError");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const voiceConfirmation = (consented = false, replay = false) => {
    if (!draft || !patient) return;
    if (uncertainDangerSymptoms(draft.input).length) {
      setError("dangerCheck");
      return;
    }
    if (!speechConsent && !consented) {
      pendingSpeech.current = () => voiceConfirmation(true, replay);
      setModal("speech");
      return;
    }
    if (!online || !speechSupported()) {
      setError("micUnavailable");
      return;
    }
    stopVoice();
    const epoch = voiceEpoch.current;
    const listenForReview = () => {
      if (epoch !== voiceEpoch.current) return;
      setListening(true);
      setReviewStatus({ kind: "listening" });
      stopMic.current = listen(
        locale,
        (reply) => {
          if (epoch !== voiceEpoch.current) return;
          setTranscribing(false);
          setListening(false);
          stopMic.current = null;
          setLastHeard(reply);
          setReviewStatus({ kind: "updating" });
          const answer = confirmationReply(reply);
          if (answer === "yes") {
            setReviewStatus(null);
            setChecked(true);
            void save(true);
            return;
          }
          if (answer === "no") {
            setReviewStatus({ kind: "failed", text: t("correctionHint") });
            return;
          }
          // Corrections take effect immediately in this review; they never save the visit.
          // Applied to the latest draft, so an earlier correction is never overwritten.
          const current = draftRef.current;
          if (!current) return;
          const parsed = spokenCorrection(reply);
          if (parsed.unclear.length) {
            setReviewStatus({ kind: "failed", text: t("ambiguous") });
            return;
          }
          const named = fields.filter((f) =>
            Object.prototype.hasOwnProperty.call(parsed.patch, f),
          );
          const next = correctedDraft(current, parsed.patch, reply);
          if (!next) {
            const same =
              named.length > 0 &&
              named.every((f) => current.input[f] === parsed.patch[f]);
            setReviewStatus({
              kind: "failed",
              text: same
                ? t("noChange")
                : `${t("couldNotUnderstand")} ${t("correctionHint")}`,
            });
            return;
          }
          const changed = fields.filter(
            (f) => next.input[f] !== current.input[f],
          );
          const changedSymptoms = (
            Object.keys(next.input.symptoms) as Symptom[]
          ).filter(
            (s) => next.input.symptoms[s] !== current.input.symptoms[s],
          );
          const show = (v: number | null) => (v == null ? "—" : String(v));
          const label = (s: string | undefined) =>
            t((s ?? "notAsked") as MessageKey);
          setDraft(next);
          setChecked(false);
          setError("");
          setReviewStatus({
            kind: "updated",
            text: [
              ...changed.map(
                (f) =>
                  `${t(f)}: ${show(current.input[f])} → ${show(next.input[f])}`,
              ),
              ...changedSymptoms.map(
                (s) =>
                  `${t(s as MessageKey)}: ${label(current.input.symptoms[s])} → ${label(next.input.symptoms[s])}`,
              ),
            ].join(" · "),
          });
          flash([...changed, ...changedSymptoms]);
          // A short spoken acknowledgement of what changed; she stays on review to confirm.
          const ack = [
            t("updatedSpoken"),
            ...changed.map(
              (f) => `${t(f)} ${next.input[f] ?? t("notMeasured")}.`,
            ),
            ...changedSymptoms.map(
              (s) =>
                `${t(s as MessageKey)}: ${label(next.input.symptoms[s])}.`,
            ),
          ].join(" ");
          setAudio(speak(ack, locale, () => setAudio(false)));
        },
        () => setListening(false),
        (reason) => {
          setListening(false);
          setTranscribing(false);
          setReviewStatus({
            kind: "failed",
            text: t(
              reason === "permission"
                ? "micBlocked"
                : reason === "network"
                  ? "sttFailed"
                  : reason === "limited"
                    ? "rateLimited"
                    : reason === "signedOut"
                      ? "signedOut"
                      : "couldNotUnderstand",
            ),
          });
        },
        () => {
          setTranscribing(true);
          setReviewStatus({ kind: "processing" });
        },
      );
    };
    // A mic tap always listens directly. Only first entry to review plays the full summary.
    if (!replay) {
      listenForReview();
      return;
    }
    const text = readbackSpeech(
      locale,
      patientNameForSpeech(patient),
      draft.input,
      (k) => t(k as MessageKey),
    );
    const started = speak(text, locale, (played) => {
      if (epoch !== voiceEpoch.current) return;
      setAudio(false);
      if (played === false) setAudioNotice("noVoice");
      listenForReview();
    });
    setAudio(started);
    if (!started) {
      setAudioNotice("noVoice");
      listenForReview();
    }
  };
  voiceConfirmationRef.current = voiceConfirmation;
  useEffect(() => {
    if (autoReview.current && draft?.stage === "review") {
      autoReview.current = false;
      voiceConfirmationRef.current?.(true, true);
    }
  }, [draft?.stage]);
  const patientNameForSpeech = (p: Patient) => p.native[locale] ?? p.name;
  const applyCorrection = () => {
    if (!draft) return;
    const parsed = correctionText.trim()
      ? spokenCorrection(correctionText, correction ?? undefined)
      : null;
    const changes: Partial<VisitInput> = parsed
      ? parsed.patch
      : correction
        ? { [correction]: correctValue === "" ? null : Number(correctValue) }
        : {};
    const changed = fields.filter((f) =>
      Object.prototype.hasOwnProperty.call(changes, f),
    );
    if (!changed.length || parsed?.unclear.length) {
      setError("ambiguous");
      return;
    }
    const next = {
      ...draft,
      input: {
        ...draft.input,
        ...Object.fromEntries(changed.map((f) => [f, changes[f]])),
        unclear: draft.input.unclear.filter((f) => !changed.includes(f)),
      },
      corrections: [
        ...draft.corrections,
        ...changed
          .filter((f) => draft.input[f] !== changes[f])
          .map((f) => ({
            field: f,
            before: draft.input[f],
            after: changes[f] as number | null,
            at: new Date().toISOString(),
          })),
      ],
    };
    setDraft(next);
    setCorrection(null);
    setCorrectionText("");
    setChecked(false);
    setError("");
  };
  const queue = db.visits.filter((v) => v.share === "queued");
  const todays = db.visits.filter(
    (v) => new Date(v.at).toDateString() === new Date().toDateString(),
  );
  const pending = db.visits.filter(
    (v) => v.risk.level !== "none" && !v.handled,
  );
  const patientName = (p: Patient) => p.native[locale] ?? p.name;
  const card = (p: Patient) => (
    <button
      key={p.id}
      className="field-person"
      onClick={() => setPatientDetail(p)}
    >
      <span className="field-avatar">
        {p.name
          .split(" ")
          .map((s) => s[0])
          .slice(0, 2)
          .join("")}
      </span>
      <span className="field-person-body">
        <strong>{patientName(p)}</strong>
        <small>
          <MapPin size={12} />
          {p.village} · {p.age} {t("years")}
        </small>
      </span>
      <ChevronRight size={18} />
    </button>
  );
  const visitRow = (v: Visit) => {
    const p = db.patients.find((p) => p.id === v.patientId);
    return (
      <button
        key={v.id}
        className="field-visit-row"
        onClick={() => setResult(v)}
      >
        <span className="field-visit-icon">
          <ClipboardList size={20} />
        </span>
        <span className="field-person-body">
          <strong>{p ? patientName(p) : "—"}</strong>
          <small>
            {formatDate(v.at, locale)} · BP {v.input.systolic ?? "—"}/
            {v.input.diastolic ?? "—"} · Hb {v.input.hb ?? "—"}
          </small>
          {/* The ANM's response, visible without opening the visit. */}
          {v.anmStatus && v.anmStatus !== "new" && (
            <small className="field-anm-status">
              <CheckCircle2 size={13} />
              {t(`anm_${v.anmStatus}` as MessageKey)}
              {v.acknowledgedAt &&
                ` · ${new Date(v.acknowledgedAt).toLocaleTimeString(`${locale}-IN`, { hour: "2-digit", minute: "2-digit" })}`}
            </small>
          )}
        </span>
        <Badge risk={v.risk} t={t} />
        <ChevronRight size={17} />
      </button>
    );
  };
  const resultRecord = result
    ? (db.visits.find((v) => v.id === result.id) ?? result)
    : null;
  return (
    <div className="field-app" lang={locale}>
      <aside className="field-sidebar">
        <Link href="/asha" className="field-brand">
          <span className="field-brand-icon">
            <Leaf size={25} />
          </span>
          <span>
            ASHA<small>VOICE COPILOT</small>
          </span>
        </Link>
        <div className="field-sidebar-label">{t("worker")}</div>
        <nav>
          {(
            [
              { id: "home", label: "home", icon: Home },
              { id: "patients", label: "patients", icon: Users },
              { id: "visits", label: "visits", icon: ClipboardList },
              { id: "settings", label: "settings", icon: Settings },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              className={view === item.id && !editing ? "active" : ""}
              onClick={() => navigate(item.id)}
            >
              <item.icon size={20} />
              <span>{t(item.label)}</span>
              {item.id === "visits" && db.visits.length > 0 && (
                <small>{db.visits.length}</small>
              )}
            </button>
          ))}
        </nav>
        <div className="field-sidebar-bottom">
          <div className="field-trust">
            <ShieldCheck size={20} />
            <p>{t("flagsOnly")}</p>
          </div>
          <Link href="/anm/dashboard">
            <Stethoscope size={18} />
            {t("anm")}
            <ChevronRight size={16} />
          </Link>
          <div className="field-user">
            <span className="field-avatar small">
              {(me?.name ?? "ASHA")
                .split(" ")
                .map((n) => n[0])
                .join("")
                .slice(0, 2)}
            </span>
            <div>
              <strong>{me?.name ?? "ASHA"}</strong>
              <small>
                ASHA{me?.village ? ` · ${me.village}` : ""} (demo) ·{" "}
                <button
                  type="button"
                  className="field-signout"
                  onClick={async () => {
                    await fetch("/api/auth/logout?side=asha", {
                      method: "POST",
                    }).catch(() => {});
                    window.location.href = "/login?side=asha";
                  }}
                >
                  {t("signOut")}
                </button>
              </small>
            </div>
          </div>
        </div>
      </aside>
      <div className="field-main">
        <header className="field-topbar">
          <span className="field-mobile-brand">
            <Leaf size={22} /> ASHA
          </span>
          <span className="field-breadcrumb">
            {t("worker")}
            <span>/</span>
            {editing
              ? t("pregnancy")
              : t(
                  view === "patients"
                    ? "patients"
                    : view === "visits"
                      ? "visits"
                      : view === "settings"
                        ? "settings"
                        : "home",
                )}
          </span>
          <div className="field-topbar-actions">
            <span className={`field-network ${online ? "" : "offline"}`}>
              {online ? <Wifi size={15} /> : <WifiOff size={15} />}
              <span>{t(online ? "online" : "offline")}</span>
            </span>
            <label className="field-language">
              <Languages size={17} />
              <select
                aria-label={t("language")}
                value={locale}
                onChange={(e) => setLocale(e.target.value as Locale)}
              >
                {languages.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="field-profile"
              onClick={() => navigate("settings")}
              aria-label={t("settings")}
            >
              {(me?.name ?? "ASHA")
                .split(" ")
                .map((n) => n[0])
                .join("")
                .slice(0, 2)}
            </button>
          </div>
        </header>
        <div className="field-demo-strip">
          <span>
            <span className="field-demo-dot" />
            {t("demo")}
          </span>
          <span>{t("flagsOnly")}</span>
        </div>
        <main className="field-content">
          {readbackProvider && (
            <p className="field-provider-note" role="status">
              {t(`readback_${readbackProvider}` as MessageKey)}
              {readbackProvider === "browser" && ` · ${t("readbackFallback")}`}
            </p>
          )}
          {error && (
            <div className="field-error" role="alert">
              <AlertTriangle size={19} />
              {t(error as MessageKey) || error}
              <button
                className="field-icon"
                aria-label={t("close")}
                onClick={() => setError("")}
              >
                <X size={17} />
              </button>
            </div>
          )}
          {!hydrated && (
            <div className="field-loading">
              <Loader2 className="field-spin" size={28} />
              <button
                className="field-secondary"
                onClick={() => location.reload()}
              >
                {t("retry")}
              </button>
            </div>
          )}
          {hydrated && resultRecord ? (
            <section className="field-result">
              <span className="field-result-check">
                <Check size={28} />
              </span>
              <p className="field-eyebrow">{t("confirmed")}</p>
              <h1>{t("saved")}</h1>
              <p>{t("savedHint")}</p>
              <div className={`field-result-status ${resultRecord.risk.level}`}>
                <Badge risk={resultRecord.risk} t={t} />
                <h2>
                  {patientNameForSpeech(
                    db.patients.find((p) => p.id === resultRecord.patientId)!,
                  )}
                </h2>
                <Readings input={resultRecord.input} t={t} />
                {resultRecord.risk.reasons.map((r, i) => (
                  <p key={`${r}-${i}`}>{t(r as MessageKey) || r}</p>
                ))}
                {resultRecord.risk.incomplete && <p>{t("incompleteHint")}</p>}
                <p className="field-source-note">{t("preview")}</p>
              </div>
              <Warning risk={resultRecord.risk} confirmed phone={phone} t={t} />
              <div className="field-local-status">
                {resultRecord.share === "queued" ? (
                  <Clock size={19} />
                ) : (
                  <CheckCircle2 size={19} />
                )}
                <div>
                  <strong>
                    {t(resultRecord.share === "queued" ? "queued" : "local")}
                  </strong>
                  <p>
                    {t(
                      resultRecord.share === "queued"
                        ? "queueHint"
                        : "syncNote",
                    )}
                  </p>
                  {resultRecord.anmStatus && (
                    <p className="field-info">
                      {t(`anm_${resultRecord.anmStatus}` as MessageKey)}
                      {resultRecord.acknowledgedAt &&
                        ` · ${new Date(resultRecord.acknowledgedAt).toLocaleString(`${locale}-IN`)}`}
                    </p>
                  )}
                </div>
              </div>
              <div className="field-actions">
                <button
                  className="field-secondary"
                  onClick={() =>
                    readAloud(
                      `${readbackSpeech(
                        locale,
                        patientNameForSpeech(
                          db.patients.find(
                            (p) => p.id === resultRecord.patientId,
                          )!,
                        ),
                        resultRecord.input,
                        (k) => t(k as MessageKey),
                        false,
                      )} ${t(resultRecord.risk.level)}.`,
                    )
                  }
                >
                  <Volume2 size={18} />
                  {t("readBack")}
                </button>
                <button
                  className="field-primary"
                  onClick={() => {
                    stopVoice();
                    setResult(null);
                    setView("home");
                  }}
                >
                  <Home size={18} />
                  {t("done")}
                </button>
              </div>
            </section>
          ) : hydrated && editing && draft ? (
            <section className={`field-flow polish-stage-${draft.stage}`}>
              <div className="field-flow-top">
                <button
                  className="field-text-btn"
                  onClick={() => {
                    stopVoice();
                    setEditing(false);
                  }}
                >
                  <ArrowLeft size={18} />
                  {t("back")}
                </button>
                <span>
                  {t("step")}{" "}
                  {draft.stage === "identify"
                    ? 1
                    : draft.stage === "capture"
                      ? 2
                      : 3}{" "}
                  {t("of")} 3
                </span>
                <button
                  className="field-text-btn"
                  onClick={() => setModal("discard")}
                >
                  {t("cancel")}
                </button>
              </div>
              <div className="field-stepper">
                {["identify", "capture", "review"].map((s) => (
                  <span key={s} className={draft.stage === s ? "active" : ""} />
                ))}
              </div>
              <h1>
                {t(
                  draft.stage === "identify"
                    ? "identify"
                    : draft.stage === "capture"
                      ? "capture"
                      : "review",
                )}
              </h1>
              <p className="field-lede">
                {t(
                  draft.stage === "identify"
                    ? "identityHint"
                    : draft.stage === "capture"
                      ? "captureHint"
                      : "reviewHint",
                )}
              </p>
              {draft.stage === "identify" ? (
                <>
                  <div className="field-search">
                    <Search size={19} />
                    <input
                      aria-label={t("search")}
                      placeholder={t("search")}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </div>
                  <div className="field-identity-list">
                    {db.patients
                      .filter((p) =>
                        (p.name + " " + p.village + (p.native[locale] ?? ""))
                          .toLowerCase()
                          .includes(query.toLowerCase()),
                      )
                      .map((p) => (
                        <button
                          key={p.id}
                          aria-pressed={p.id === draft.input.patientId}
                          className={`field-identity ${p.id === draft.input.patientId ? "selected" : ""}`}
                          onClick={() => {
                            patchInput({ patientId: p.id });
                            setDraft((prev) =>
                              prev
                                ? { ...prev, patientConfirmed: false }
                                : prev,
                            );
                          }}
                        >
                          <span className="field-avatar">
                            {p.name
                              .split(" ")
                              .map((s) => s[0])
                              .slice(0, 2)
                              .join("")}
                          </span>
                          <span>
                            <strong>{patientName(p)}</strong>
                            <small>
                              {p.village} · {p.age} {t("years")}
                            </small>
                          </span>
                          <span className="field-choice">
                            {p.id === draft.input.patientId && (
                              <Check size={16} />
                            )}
                          </span>
                        </button>
                      ))}
                  </div>
                  {patient && (
                    <div className="field-identity-confirm">
                      <ShieldCheck size={24} />
                      <div>
                        <strong>
                          {patientName(patient)} · {patient.village}
                        </strong>
                        <p>
                          {t("household")}: {patient.household}
                        </p>
                        <small>
                          {t("consent")} · {patient.id.slice(-4)}
                        </small>
                      </div>
                    </div>
                  )}
                  <button
                    disabled={!patient?.consent}
                    className="field-primary field-wide"
                    onClick={() => {
                      setDraft({
                        ...draft,
                        patientConfirmed: true,
                        stage: "capture",
                      });
                      setQuery("");
                    }}
                  >
                    <Check size={20} />
                    {t("correctWoman")}
                  </button>
                </>
              ) : (
                <>
                  {risk && <Warning risk={risk} t={t} phone={phone} />}
                  <div className="field-active-patient">
                    <span className="field-avatar small">
                      {patient?.name
                        .split(" ")
                        .map((s) => s[0])
                        .slice(0, 2)
                        .join("")}
                    </span>
                    <strong>{patient ? patientName(patient) : "—"}</strong>
                    <span>
                      <MapPin size={13} />
                      {patient?.village}
                    </span>
                    <ShieldCheck size={17} />
                  </div>
                  {draft.stage === "capture" ? (
                    <>
                      <div className="field-capture-card">
                        <div className="polish-mic-dock">
                          <button
                            className={`field-mic ${listening ? "listening" : ""} polish-voice-control ${transcribing ? "polish-processing" : listening ? "polish-listening" : audio ? "polish-speaking" : error ? "polish-error" : "polish-idle"}`}
                            disabled={transcribing}
                            onClick={() => mic()}
                            aria-label={t(listening ? "stopMic" : "startMic")}
                          >
                            {transcribing ? (
                              <Loader2 className="field-spin" size={29} />
                            ) : listening ? (
                              <Square size={29} />
                            ) : audio ? (
                              <Volume2 size={32} />
                            ) : (
                              <Mic size={32} />
                            )}
                          </button>
                          <h2>
                            {transcribing
                              ? t("processingSpeech")
                              : listening
                                ? t("listening")
                                : audio
                                  ? t("speakingPrompt")
                                  : t("tapAndSpeak")}
                          </h2>
                        </div>
                        <p>{t("speakNaturally")}</p>
                        <p className="field-provider-note" role="status">
                          {t(`via_${voiceProvider}` as MessageKey)}
                        </p>
                        {voicePrompt && (
                          <p className="field-info" role="status">
                            {voicePrompt}
                          </p>
                        )}
                        <button
                          className="field-text-btn"
                          onClick={repeatInstructions}
                          disabled={transcribing}
                        >
                          <Volume2 size={16} /> {t("repeatInstructions")}
                        </button>
                        {lastHeard && (
                          <p className="field-heard" aria-live="polite">
                            {t("heard")}: “{lastHeard}”
                          </p>
                        )}
                        <label className="field-label" htmlFor="transcript">
                          {t("transcript")}
                        </label>
                        <textarea
                          id="transcript"
                          value={draft.input.transcript}
                          placeholder={t("transcriptHint")}
                          onChange={(e) =>
                            patchInput({ transcript: e.target.value })
                          }
                        />
                        <div className="field-row">
                          <button
                            className="field-secondary"
                            onClick={() =>
                              applyTranscript(draft.input.transcript)
                            }
                            disabled={!draft.input.transcript.trim()}
                          >
                            <Check size={17} />
                            {t("extract")}
                          </button>
                          {scenarios
                            .filter((s) => s.patient === patient?.id)
                            .map((s) => (
                              <button
                                key={s.id}
                                className="field-text-btn"
                                onClick={() => applyTranscript(s.text)}
                              >
                                {t("prepared")} ·{" "}
                                {
                                  languages.find((l) => l.id === s.locale)
                                    ?.label
                                }
                              </button>
                            ))}
                        </div>
                      </div>
                      <div className="field-section-heading">
                        <h2>{t("manual")}</h2>
                        <span>{t("notMeasured")} = —</span>
                      </div>
                      <div className="field-form-grid">
                        {fields.map((f) => (
                          <div key={f} className="field-input-card">
                            <label htmlFor={f}>{t(f)}</label>
                            <div className="field-number-input">
                              <input
                                id={f}
                                type="number"
                                inputMode={f === "hb" ? "decimal" : "numeric"}
                                step={f === "hb" ? "0.1" : "1"}
                                value={draft.input[f] ?? ""}
                                placeholder="—"
                                onChange={(e) =>
                                  patchInput({
                                    [f]:
                                      e.target.value === ""
                                        ? null
                                        : Number(e.target.value),
                                  })
                                }
                              />
                              <span>
                                {f === "hb"
                                  ? "g/dL"
                                  : f === "systolic" || f === "diastolic"
                                    ? "mmHg"
                                    : ""}
                              </span>
                            </div>
                            <label className="field-source-select">
                              {t("readingSource")}
                              <select
                                aria-label={`${t(f)} ${t("readingSource")}`}
                                value={draft.input.sources[f]}
                                onChange={(e) =>
                                  patchInput({
                                    sources: {
                                      ...draft.input.sources,
                                      [f]: e.target.value,
                                    },
                                  })
                                }
                              >
                                <option value="today">{t("today")}</option>
                                <option value="mcp_card">
                                  {t("mcp_card")}
                                </option>
                              </select>
                            </label>
                          </div>
                        ))}
                      </div>
                      <h2 className="field-section-title">{t("symptoms")}</h2>
                      <div className="field-symptoms">
                        {SYMPTOMS.map((s) => (
                          <label key={s}>
                            <span>{t(s)}</span>
                            <select
                              value={draft.input.symptoms[s] ?? ""}
                              onChange={(e) => {
                                const symptoms = { ...draft.input.symptoms };
                                if (e.target.value)
                                  symptoms[s] = e.target.value as
                                    "present" | "absent" | "uncertain";
                                else delete symptoms[s];
                                patchInput({ symptoms });
                              }}
                            >
                              <option value="">{t("notAsked")}</option>
                              <option value="present">{t("present")}</option>
                              <option value="absent">{t("absent")}</option>
                              <option value="uncertain">
                                {t("uncertain")}
                              </option>
                            </select>
                          </label>
                        ))}
                      </div>
                      <button
                        className="field-secondary field-wide polish-symptom-continue"
                        onClick={() => {
                          // Stops any question or recording, keeps every symptom already
                          // recorded (unasked ones stay "not asked"), and opens the review.
                          stopVoice();
                          autoReview.current = true;
                          setDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  input: {
                                    ...prev.input,
                                    symptomsReviewed: true,
                                  },
                                  stage: "review",
                                }
                              : prev,
                          );
                          setChecked(false);
                        }}
                      >
                        <CheckCircle2 size={20} aria-hidden="true" />
                        {t("noOtherSymptoms")}
                      </button>
                      <button
                        className="field-primary field-wide"
                        onClick={() => {
                          if (!draft.input.symptomsReviewed) {
                            mic();
                            return;
                          }
                          stopVoice();
                          autoReview.current = true;
                          setDraft({ ...draft, stage: "review" });
                          setChecked(false);
                        }}
                      >
                        <ClipboardList size={20} />
                        {t("review")}
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="field-readback-header">
                        <Volume2 size={24} />
                        <div>
                          <strong>{t("readBack")}</strong>
                          <p>{t("reviewHint")}</p>
                        </div>
                        <button
                          className="field-secondary"
                          onClick={() => {
                            if (audio) {
                              stopPlayback();
                              setAudio(false);
                            } else readback();
                          }}
                        >
                          {audio ? <Square size={18} /> : <Volume2 size={18} />}{" "}
                          {t(audio ? "stopAudio" : "readBack")}
                        </button>
                      </div>
                      <button
                        className={`field-secondary field-wide field-voice-confirm polish-voice-control ${transcribing ? "polish-processing" : listening ? "polish-listening" : audio ? "polish-speaking" : error ? "polish-error" : "polish-idle"}`}
                        disabled={saving}
                        onClick={() => {
                          if (listening) {
                            setListening(false);
                            stopMic.current?.();
                            stopMic.current = null;
                          } else {
                            voiceConfirmation();
                          }
                        }}
                      >
                        {transcribing ? (
                          <Loader2 className="field-spin" size={18} />
                        ) : listening ? (
                          <Square size={18} />
                        ) : audio ? (
                          <Volume2 size={18} />
                        ) : (
                          <Mic size={18} />
                        )}
                        {t(
                          transcribing
                            ? "processingSpeech"
                            : listening
                              ? "listening"
                              : audio
                                ? "speakingPrompt"
                                : "voiceConfirm",
                        )}
                      </button>
                      <p
                        className={`field-review-status ${reviewStatus?.kind ?? "idle"}`}
                        role="status"
                        aria-live="polite"
                      >
                        {reviewStatus && (
                          <>
                            {reviewStatus.kind === "listening" ? (
                              <Mic size={17} />
                            ) : reviewStatus.kind === "updated" ? (
                              <Check size={17} />
                            ) : reviewStatus.kind === "failed" ? (
                              <AlertTriangle size={17} />
                            ) : (
                              <Loader2 className="field-spin" size={17} />
                            )}
                            <span>
                              {reviewStatus.kind !== "failed" && (
                                <strong>
                                  {t(
                                    reviewStatus.kind === "listening"
                                      ? "listening"
                                      : reviewStatus.kind === "processing"
                                        ? "processingSpeech"
                                        : reviewStatus.kind === "updating"
                                          ? "updatingDetails"
                                          : "updated",
                                  )}
                                </strong>
                              )}
                              {reviewStatus.text && (
                                <>
                                  {reviewStatus.kind !== "failed" && " "}
                                  {reviewStatus.text}
                                </>
                              )}
                            </span>
                          </>
                        )}
                      </p>
                      {audioNotice && (
                        <p className="field-info" role="status">
                          {t(audioNotice as MessageKey)}
                        </p>
                      )}
                      {lastHeard && (
                        <p className="field-heard" aria-live="polite">
                          {t("heard")}: “{lastHeard}”
                        </p>
                      )}
                      {voicePrompt && (
                        <p className="field-info" role="status">
                          {voicePrompt}
                        </p>
                      )}
                      <div className="field-review-fields">
                        {fields.map((f) => (
                          <button
                            key={f}
                            className={flashed.includes(f) ? "field-flash" : ""}
                            onClick={() => {
                              stopVoice();
                              setCorrection(f);
                              setCorrectValue(draft.input[f]?.toString() ?? "");
                              setCorrectionText("");
                              setError("");
                            }}
                          >
                            <span>
                              {t(f)}
                              <small>{t(draft.input.sources[f])}</small>
                            </span>
                            <strong>
                              {draft.input[f] ?? t("notMeasured")}
                            </strong>
                            <Pencil size={18} />
                          </button>
                        ))}
                      </div>
                      <div className="field-review-symptoms">
                        <h2>{t("symptoms")}</h2>
                        {Object.entries(draft.input.symptoms).map(([s, v]) => (
                          <div
                            key={s}
                            className={flashed.includes(s) ? "field-flash" : ""}
                          >
                            <span>{t(s as MessageKey)}</span>
                            <strong>{t(v!)}</strong>
                          </div>
                        ))}
                      </div>
                      {(draft.input.complaints?.length ?? 0) > 0 && (
                        <div className="field-review-symptoms field-complaints">
                          <h2>{t("otherComplaints")}</h2>
                          <p className="field-muted">
                            {t("otherComplaintsHint")}
                          </p>
                          {draft.input.complaints!.map((c, i) => (
                            <div key={`${c.said}-${i}`}>
                              <span>
                                {c.said}
                                {c.en && locale !== "en" ? (
                                  <small> · {c.en}</small>
                                ) : null}
                              </span>
                              <button
                                className="field-text-button"
                                aria-label={`${t("remove")}: ${c.said}`}
                                onClick={() =>
                                  patchInput({
                                    complaints: draft.input.complaints!.filter(
                                      (_, j) => j !== i,
                                    ),
                                  })
                                }
                              >
                                {t("remove")}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                      {risk?.incomplete && (
                        <div className="field-info">
                          <AlertTriangle size={19} />
                          <div>
                            <strong>{t("incomplete")}</strong>
                            <p>{t("incompleteHint")}</p>
                            {risk.invalid.length > 0 && (
                              <p>
                                {t("remeasure")}:{" "}
                                {risk.invalid.map((f) => t(f)).join(", ")}
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                      {uncertainDangerSymptoms(draft.input).length > 0 && (
                        <div className="field-danger-check" role="alert">
                          <strong>{t("dangerCheck")}</strong>
                          {uncertainDangerSymptoms(draft.input).map((s) => (
                            <div key={s} className="field-danger-row">
                              <span>{t(s as MessageKey)}</span>
                              {(["present", "absent"] as const).map((v) => (
                                <button
                                  key={v}
                                  className="field-secondary"
                                  onClick={() =>
                                    patchInput({
                                      symptoms: {
                                        ...draft.input.symptoms,
                                        [s]: v,
                                      },
                                    })
                                  }
                                >
                                  {t(v === "present" ? "yes" : "no")}
                                </button>
                              ))}
                            </div>
                          ))}
                        </div>
                      )}
                      <label className="field-confirm-check">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => setChecked(e.target.checked)}
                        />
                        <span>{t("confirmNumbers")}</span>
                      </label>
                      <div className="field-actions">
                        <button
                          className="field-secondary"
                          onClick={() => {
                            stopVoice();
                            setDraft({ ...draft, stage: "capture" });
                          }}
                        >
                          <Pencil size={18} />
                          {t("manual")}
                        </button>
                        <button
                          className="field-primary"
                          disabled={
                            !checked ||
                            saving ||
                            uncertainDangerSymptoms(draft.input).length > 0
                          }
                          onClick={() => void save()}
                        >
                          {saving ? (
                            <Loader2 className="field-spin" size={20} />
                          ) : (
                            <Check size={20} />
                          )}{" "}
                          {t("confirmSave")}
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}
            </section>
          ) : hydrated && view === "home" ? (
            <>
              <div className="field-greeting">
                <div>
                  <div className="field-eyebrow">
                    <span className="field-greeting-line" />
                    {new Date().toLocaleDateString(`${locale}-IN`, {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                    })}
                  </div>
                  <h1>
                    {me
                      ? t("hello").replace("{name}", me.name.split(" ")[0])
                      : t("hello").replace(/[,،]?\s*\{name\}/, "")}
                    <span className="field-greeting-period">.</span>
                  </h1>
                  <p>{t("intro")}</p>
                </div>
                <span className="field-greeting-mark">
                  <Heart size={29} />
                </span>
              </div>
              {draft && (
                <button
                  className="field-resume"
                  onClick={() => setEditing(true)}
                >
                  <Clock size={21} />
                  <span>
                    <strong>{t("resume")}</strong>
                    <small>{t("resumeHint")}</small>
                  </span>
                  <ChevronRight size={19} />
                </button>
              )}
              <section className="field-hero">
                <div className="field-hero-copy">
                  <span className="field-hero-label">
                    <Activity size={15} />
                    {t("pregnancy")}
                  </span>
                  <h2>{t("newVisit")}</h2>
                  <p>{t("subtitle")}</p>
                  <button
                    className="field-hero-button"
                    disabled={!hydrated}
                    onClick={() => start()}
                  >
                    <Mic size={20} />
                    {t("startVisit")}
                  </button>
                </div>
                <div className="field-voice-art" aria-hidden="true">
                  <div className="field-orbit one" />
                  <div className="field-orbit two" />
                  <div className="field-voice-core">
                    <Mic size={48} strokeWidth={1.5} />
                  </div>
                  <div className="field-sound-bars">
                    {[12, 25, 38, 20, 48, 30, 17, 36, 24, 11].map((h, i) => (
                      <i key={i} style={{ height: h }} />
                    ))}
                  </div>
                </div>
              </section>
              <div className="field-stats">
                {[
                  {
                    icon: Users,
                    value: db.patients.length,
                    label: "registered",
                  },
                  {
                    icon: ClipboardList,
                    value: todays.length,
                    label: "todayVisits",
                  },
                  { icon: Heart, value: pending.length, label: "followups" },
                ].map((s) => (
                  <div key={s.label}>
                    <span className={`field-stat-icon ${s.label}`}>
                      <s.icon size={21} />
                    </span>
                    <div>
                      <strong>{s.value.toString().padStart(2, "0")}</strong>
                      <span>{t(s.label as MessageKey)}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="field-home-grid">
                <section>
                  <div className="field-section-heading">
                    <h2>{t("careList")}</h2>
                    <button
                      className="field-text-btn"
                      onClick={() => navigate("patients")}
                    >
                      {t("viewAll")}
                    </button>
                  </div>
                  <div className="field-people-list">
                    {db.patients.slice(0, 4).map(card)}
                  </div>
                </section>
                <section>
                  <div className="field-section-heading">
                    <h2>{t("recentVisits")}</h2>
                    <button
                      className="field-text-btn"
                      onClick={() => navigate("visits")}
                    >
                      {t("viewAll")}
                    </button>
                  </div>
                  {db.visits.length ? (
                    <div className="field-visit-list">
                      {db.visits.slice(0, 3).map(visitRow)}
                    </div>
                  ) : (
                    <div className="field-empty">
                      <ClipboardList size={29} />
                      <p>{t("noVisits")}</p>
                    </div>
                  )}
                  <div className="field-tip">
                    <ShieldCheck size={21} />
                    <div>
                      <strong>{t("flagsOnly")}</strong>
                      <p>{t("preview")}</p>
                    </div>
                  </div>
                </section>
              </div>
              <section className="field-demo-cases">
                <div>
                  <span className="field-eyebrow">{t("prepared")}</span>
                  <p>{t("demoNote")}</p>
                </div>
                <div>
                  {scenarios
                    .filter((s) => db.patients.some((p) => p.id === s.patient))
                    .map((s) => (
                      <button key={s.id} onClick={() => start(undefined, s.id)}>
                        <span>
                          {languages.find((l) => l.id === s.locale)?.label}
                        </span>
                        <small>
                          {
                            db.patients
                              .find((p) => p.id === s.patient)
                              ?.name.split(" ")[0]
                          }
                        </small>
                      </button>
                    ))}
                </div>
              </section>
            </>
          ) : hydrated && view === "settings" ? (
            <section className="field-settings">
              <h1>{t("settings")}</h1>
              <p className="field-lede">{t("demoNote")}</p>
              <div className="field-settings-card">
                <h2>{t("language")}</h2>
                <div className="field-language-buttons">
                  {languages.map((l) => (
                    <button
                      key={l.id}
                      aria-pressed={locale === l.id}
                      onClick={() => setLocale(l.id)}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
                <p>{t("translationReview")}</p>
              </div>
              <div className="field-settings-card">
                <h2>{t("contact")}</h2>
                <input
                  type="tel"
                  value={phoneDraft}
                  onChange={(e) =>
                    setPhoneDraft(e.target.value.replace(/[^+\d]/g, ""))
                  }
                  placeholder="+91"
                  aria-label={t("contact")}
                />
                <button
                  className="field-secondary"
                  onClick={() => {
                    if (phoneDraft && !/^\+?\d{10,15}$/.test(phoneDraft))
                      setError("phoneInvalid");
                    else {
                      setPhone(phoneDraft);
                      setNotice(t("savedSettings"));
                    }
                  }}
                >
                  {t("save")}
                </button>
                {notice && <p role="status">{notice}</p>}
              </div>
              <div className="field-settings-card">
                <h2>{t("status")}</h2>
                <Link className="field-secondary" href="/anm/dashboard">
                  <Stethoscope size={18} />
                  {t("anm")}
                </Link>
                <p>{t("syncNote")}</p>
                <p>{t("micUnavailable")}</p>
                <p>{t("preview")}</p>
                <div className="field-row">
                  <button
                    className="field-secondary"
                    onClick={() => {
                      const blob = new Blob(
                        [JSON.stringify(db.visits, null, 2)],
                        { type: "application/json" },
                      );
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = "asha-fictional-visits.json";
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    <Download size={17} />
                    {t("export")}
                  </button>
                  <button
                    className="field-text-btn danger"
                    onClick={() => setModal("reset")}
                  >
                    {t("reset")}
                  </button>
                </div>
              </div>
            </section>
          ) : hydrated ? (
            <section>
              <div className="field-page-heading">
                <div>
                  <p className="field-eyebrow">{t("worker")}</p>
                  <h1>{t(view === "patients" ? "patients" : "visits")}</h1>
                </div>
                {view === "patients" && (
                  <button className="field-primary" onClick={() => start()}>
                    <Plus size={19} />
                    {t("newVisit")}
                  </button>
                )}
              </div>
              <div className="field-search">
                <Search size={19} />
                <input
                  aria-label={t("search")}
                  value={query}
                  placeholder={t("search")}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              {view === "patients" ? (
                <div className="field-patient-grid">
                  {db.patients
                    .filter((p) =>
                      (p.name + p.village + (p.native[locale] ?? ""))
                        .toLowerCase()
                        .includes(query.toLowerCase()),
                    )
                    .map(card)}
                </div>
              ) : (
                <>
                  {queue.length > 0 && (
                    <div className="field-info">
                      <WifiOff size={20} />
                      <span>
                        {queue.length} · {t("queued")}
                      </span>
                      <button
                        disabled={!online}
                        className="field-secondary"
                        onClick={() => void syncVisits().then(refresh)}
                      >
                        {t("retry")}
                      </button>
                    </div>
                  )}
                  <div className="field-visit-list">
                    {db.visits
                      .filter((v) => {
                        const p = db.patients.find((p) => p.id === v.patientId);
                        return (p?.name + " " + p?.village)
                          .toLowerCase()
                          .includes(query.toLowerCase());
                      })
                      .map(visitRow)}
                    {!db.visits.length && (
                      <div className="field-empty">
                        <ClipboardList size={28} />
                        <p>{t("noVisits")}</p>
                      </div>
                    )}
                  </div>
                </>
              )}
            </section>
          ) : null}
        </main>
        <footer className="field-footer">
          <span>
            <Leaf size={14} /> ASHA Voice Copilot
          </span>
          <span>{t("flagsOnly")}</span>
        </footer>
      </div>
      <nav className="field-mobile-nav" aria-label={t("worker")}>
        {(
          [
            { id: "home", label: "home", icon: Home },
            { id: "patients", label: "patients", icon: Users },
            { id: "visits", label: "visits", icon: ClipboardList },
            { id: "settings", label: "settings", icon: Settings },
          ] as const
        ).map((n) => (
          <button
            key={n.id}
            className={view === n.id && !editing ? "active" : ""}
            onClick={() => navigate(n.id)}
          >
            <n.icon size={21} />
            <span>{t(`nav_${n.id}` as MessageKey)}</span>
          </button>
        ))}
      </nav>
      {correction && (
        <Modal
          title={t("correction")}
          onClose={() => {
            setCorrection(null);
            setError("");
          }}
        >
          <label className="field-label" htmlFor="correct-number">
            {t(correction)}
          </label>
          <input
            id="correct-number"
            className="field-modal-input"
            type="number"
            inputMode={correction === "hb" ? "decimal" : "numeric"}
            step={correction === "hb" ? "0.1" : "1"}
            value={correctValue}
            onChange={(e) => {
              setCorrectValue(e.target.value);
              setCorrectionText("");
            }}
          />
          <p>{t("correctionHint")}</p>
          <div className="field-search">
            <Mic size={19} />
            <input
              value={correctionText}
              onChange={(e) => setCorrectionText(e.target.value)}
              aria-label={t("correctionHint")}
              placeholder="BP 125 by 88"
            />
            <button
              className="field-icon"
              aria-label={t(listening ? "stopMic" : "startMic")}
              onClick={() => mic(true)}
            >
              {listening ? <Square size={19} /> : <Mic size={19} />}
            </button>
          </div>
          {error && (
            <p role="alert" className="field-modal-error">
              {t(error as MessageKey)}
            </p>
          )}
          <button
            className="field-primary field-wide"
            onClick={applyCorrection}
          >
            <Check size={18} />
            {t("apply")}
          </button>
        </Modal>
      )}
      {modal === "speech" && (
        <Modal title={t("startMic")} onClose={() => setModal(null)}>
          <p>{t("speechConsent")}</p>
          <button
            className="field-primary field-wide"
            onClick={() => {
              setModal(null);
              setSpeechConsent(true);
              const next = pendingSpeech.current;
              pendingSpeech.current = null;
              next?.();
            }}
          >
            {t("continue")}
          </button>
        </Modal>
      )}
      {modal === "discard" && (
        <Modal title={t("cancel")} onClose={() => setModal(null)}>
          <p>{t("cancelConfirm")}</p>
          <div className="field-actions">
            <button className="field-secondary" onClick={() => setModal(null)}>
              {t("keep")}
            </button>
            <button
              className="field-primary"
              onClick={() => {
                stopVoice();
                if (draftTimer.current) clearTimeout(draftTimer.current);
                setDraft(null);
                setEditing(false);
                setModal(null);
                draftWrites.current = draftWrites.current
                  .then(() => saveDraft(null))
                  .catch(() => setError("storageError"));
              }}
            >
              {t("discard")}
            </button>
          </div>
        </Modal>
      )}
      {modal === "reset" && (
        <Modal title={t("reset")} onClose={() => setModal(null)}>
          <p>{t("resetConfirm")}</p>
          <button
            className="field-primary field-wide"
            onClick={() =>
              void resetDatabase()
                .then(() => {
                  setDraft(null);
                  setResult(null);
                  setModal(null);
                  void refresh();
                })
                .catch(() => setError("storageError"))
            }
          >
            {t("reset")}
          </button>
        </Modal>
      )}
      {patientDetail && (
        <Modal
          title={t("patientDetail")}
          onClose={() => setPatientDetail(null)}
        >
          <div className="field-detail-person">
            <span className="field-avatar">
              {patientDetail.name
                .split(" ")
                .map((s) => s[0])
                .slice(0, 2)
                .join("")}
            </span>
            <div>
              <h2>{patientName(patientDetail)}</h2>
              <p>
                {patientDetail.village} · {patientDetail.household}
              </p>
            </div>
          </div>
          <div className="field-modal-visits">
            {db.visits
              .filter((v) => v.patientId === patientDetail.id)
              .slice(0, 3)
              .map((v) => (
                <div key={v.id}>
                  <span>{formatDate(v.at, locale)}</span>
                  <Badge risk={v.risk} t={t} />
                  <Readings input={v.input} t={t} />
                </div>
              ))}
            {!db.visits.some((v) => v.patientId === patientDetail.id) && (
              <p>{t("noVisits")}</p>
            )}
          </div>
          <div className="field-actions">
            <button
              className="field-secondary"
              disabled={
                !db.visits.some((v) => v.patientId === patientDetail.id)
              }
              onClick={() =>
                readAloud(
                  db.visits
                    .filter((v) => v.patientId === patientDetail.id)
                    .slice(0, 3)
                    .map(
                      (v) =>
                        `${formatDate(v.at, locale)}. ${readbackSpeech(locale, "", v.input, (k) => t(k as MessageKey), false)}`,
                    )
                    .join(". "),
                )
              }
            >
              <Volume2 size={17} />
              {t("readHistory")}
            </button>
            <button
              className="field-primary"
              onClick={() => {
                const p = patientDetail;
                setPatientDetail(null);
                start(p);
              }}
            >
              <Mic size={18} />
              {t("startVisit")}
            </button>
          </div>
          {audioNotice && <p role="status">{t(audioNotice as MessageKey)}</p>}
        </Modal>
      )}
    </div>
  );
}
