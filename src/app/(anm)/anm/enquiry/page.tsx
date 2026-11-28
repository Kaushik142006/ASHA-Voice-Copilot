"use client";

import React, { useRef, useState } from "react";
import { AppShell } from "@/components/ui/AppShell";
import {
  Search,
  Mic,
  Square,
  Sparkles,
  Clock,
  MapPin,
  ChevronRight,
  AlertCircle,
  Volume2,
  Loader2,
} from "lucide-react";
import { RiskBadge } from "@/components/ui/RiskBadge";
import {
  listen,
  speak,
  stopPlayback,
  type ListenHandle,
} from "@/lib/field/voice";
import type { Locale } from "@/lib/field/types";
import { useAnmData, type AnmData } from "@/lib/anm/useAnmData";

interface QueryRow {
  visit_id: string;
  patient: string;
  village: string;
  asha: string;
  date: string;
  gestation: number | null;
  bp: string | null;
  hb: number | null;
  level: "Normal" | "Refer" | "Urgent";
  reasons: string[];
  symptoms: string[];
  alert_status: string | null;
}
interface QueryResponse {
  question: string;
  parser: "sarvam" | "rules";
  filterText: string;
  answer: string;
  answerLanguage?: Locale;
  answerEnglish?: string;
  translationNote?: string;
  rows: QueryRow[];
  total: number;
  error?: string;
}

const SPEECH_LANGS: { id: Locale; label: string }[] = [
  { id: "en", label: "English" },
  { id: "hi", label: "हिन्दी" },
  { id: "mr", label: "मराठी" },
  { id: "kn", label: "ಕನ್ನಡ" },
  { id: "ta", label: "தமிழ்" },
];

/** Example questions built from the current records, so every name shown exists. */
function sampleChips(data: AnmData | null) {
  const visited = data?.visits[0]?.patient_name?.split(" ")[0];
  const urgentVillage = data?.alerts.find(
    (a) => a.level === "Urgent",
  )?.village_name;
  const anyVillage = data?.villages[0]?.name;
  return [
    visited && `${visited}'s last visit`,
    urgentVillage && `Urgent cases in ${urgentVillage} this week`,
    "BP 140 से ऊपर वाले मरीज़",
    anyVillage && `Anaemia cases in ${anyVillage}`,
    "Open alerts not yet acknowledged",
  ].filter((c): c is string => !!c);
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

export default function EnquiryPage() {
  const { data: records } = useAnmData();
  const chips = sampleChips(records);
  const [query, setQuery] = useState("");
  const [lang, setLang] = useState<Locale>("en");
  const [mic, setMic] = useState<"idle" | "recording" | "transcribing">("idle");
  const [loading, setLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<QueryResponse | null>(null);
  const stopMic = useRef<ListenHandle | null>(null);

  const runSearch = async (q: string) => {
    const question = q.trim();
    if (!question) return;
    setQuery(question);
    setError("");
    setLoading(true);
    stopPlayback();
    setSpeaking(false);
    try {
      const res = await fetch("/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, language: lang }),
      });
      const data = (await res.json()) as QueryResponse;
      if (!res.ok)
        throw new Error(data.error || `Query failed (${res.status})`);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Query failed");
    } finally {
      setLoading(false);
    }
  };

  const toggleMic = () => {
    if (mic === "recording") {
      stopMic.current?.();
      return;
    }
    if (mic !== "idle") return;
    setError("");
    setMic("recording");
    stopMic.current = listen(
      lang,
      (text) => void runSearch(text),
      () => setMic("idle"),
      (reason) => {
        setMic("idle");
        setError(
          reason === "permission"
            ? "Microphone permission was denied. Allow it in the browser and try again."
            : reason === "empty"
              ? "No speech was heard. Tap Speak, ask your question, then tap Stop."
              : "Speech service unavailable. Type the question instead.",
        );
      },
      () => setMic("transcribing"),
    );
  };

  const readAnswer = () => {
    if (!result) return;
    if (speaking) {
      stopPlayback();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    const started = speak(result.answer, result.answerLanguage ?? "en", () =>
      setSpeaking(false),
    );
    if (!started) setSpeaking(false);
  };

  return (
    <AppShell mode="anm">
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="text-center pt-2 pb-2">
          <div className="w-12 h-12 rounded-2xl bg-teal-800 text-white flex items-center justify-center mx-auto mb-3 shadow-sm">
            <Sparkles className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-black text-teal-950">
            Ask about visits
          </h1>
          <p className="text-xs text-gray-500 mt-1 max-w-md mx-auto">
            Speak or type a question in English, Hindi, Marathi, Kannada or
            Tamil. Answers come only from recorded visits.
          </p>
        </div>

        <div className="relative">
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-white rounded-3xl border border-gray-200 shadow-md p-2">
            <Search className="w-5 h-5 text-gray-400 ml-3 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void runSearch(query)}
              placeholder={`e.g. '${chips[0] ?? "Open alerts not yet acknowledged"}'`}
              aria-label="Question"
              className="flex-1 min-w-0 h-12 px-2 text-sm font-semibold text-gray-800 focus:outline-none"
            />
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as Locale)}
              aria-label="Speech language"
              className="h-11 rounded-2xl border border-gray-200 px-2 text-xs font-bold text-gray-700"
            >
              {SPEECH_LANGS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
            <button
              onClick={toggleMic}
              disabled={mic === "transcribing" || loading}
              className={`h-11 px-4 rounded-2xl border flex items-center gap-2 text-xs font-bold transition-all disabled:opacity-60 ${
                mic === "recording"
                  ? "bg-red-600 text-white border-red-600 animate-pulse"
                  : "bg-teal-800 text-white border-teal-800 hover:bg-teal-700"
              }`}
            >
              {mic === "recording" ? (
                <Square className="w-4 h-4" />
              ) : mic === "transcribing" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
              <span>
                {mic === "recording"
                  ? "Stop"
                  : mic === "transcribing"
                    ? "Transcribing…"
                    : "Speak"}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2 justify-center mt-3">
            {chips.map((chip) => (
              <button
                key={chip}
                onClick={() => void runSearch(chip)}
                disabled={loading}
                className="bg-white hover:bg-teal-50 border border-gray-200 text-gray-700 text-xs font-semibold px-3 py-1.5 rounded-full active:scale-95 transition-all disabled:opacity-60"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading && (
          <div className="flex items-center gap-2 text-sm text-gray-500 justify-center">
            <Loader2 className="w-4 h-4 animate-spin" /> Searching visits…
          </div>
        )}

        {result && !loading && (
          <div className="space-y-4 pt-2">
            <div className="rounded-3xl border border-teal-100 bg-teal-50 p-5 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-base font-bold text-teal-950 leading-relaxed">
                    {result.answer}
                  </p>
                  {result.answerLanguage !== "en" && result.answerEnglish && (
                    <p className="text-xs text-teal-800/70 mt-1">
                      English: {result.answerEnglish}
                    </p>
                  )}
                  {result.translationNote && (
                    <p className="text-[11px] text-amber-700 mt-1">
                      {result.translationNote}
                    </p>
                  )}
                </div>
                <button
                  onClick={readAnswer}
                  aria-label={speaking ? "Stop reading" : "Read answer aloud"}
                  className="shrink-0 h-9 w-9 rounded-full bg-white border border-teal-200 flex items-center justify-center text-teal-800"
                >
                  {speaking ? (
                    <Square className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
              </div>
              <p className="text-[11px] text-teal-800/80">
                Heard: “{result.question}” · Searched: {result.filterText} ·
                Question understood by{" "}
                {result.parser === "sarvam" ? "Sarvam AI" : "built-in rules"};
                results are read directly from visit records.
              </p>
            </div>

            {result.rows.length > 0 && (
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                Matching visits ({result.total})
              </h3>
            )}

            {result.rows.map((row) => (
              <div
                key={row.visit_id}
                className="bg-white rounded-3xl p-5 border border-gray-100 shadow-card space-y-3"
              >
                <div className="flex items-start justify-between pb-2 border-b border-gray-50">
                  <div>
                    <h4 className="text-lg font-black text-gray-900">
                      {row.patient}
                    </h4>
                    <span className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-teal-700" />
                      <span>
                        {row.village} · ASHA {row.asha}
                      </span>
                    </span>
                  </div>
                  <RiskBadge level={row.level} size="sm" />
                </div>
                <p className="text-sm text-gray-700 font-medium tabular-nums">
                  {[
                    row.gestation != null ? `${row.gestation} months` : null,
                    row.bp ? `BP ${row.bp}` : "BP not recorded",
                    row.hb != null ? `Hb ${row.hb} g/dL` : "Hb not recorded",
                    row.symptoms.length
                      ? row.symptoms.join(", ").replace(/_/g, " ")
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <div className="pt-1 flex items-center justify-between text-xs text-gray-400">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{fmt(row.date)}</span>
                    {row.alert_status && (
                      <span className="ml-2">· alert {row.alert_status}</span>
                    )}
                  </span>
                  <a
                    href="/anm/alerts"
                    className="text-teal-700 font-bold hover:underline flex items-center gap-1"
                  >
                    <span>Open case</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}
            <p className="text-center text-[11px] text-gray-400">
              Flags only. Does not diagnose.
            </p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
