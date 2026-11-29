"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Volume2,
  ArrowRight,
  ShieldCheck,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { EnrichedAlert, EnrichedVisit } from "@/lib/db/mockStore";
import { RiskBadge } from "@/components/ui/RiskBadge";
import { speak, stopPlayback } from "@/lib/field/voice";
import type { Locale } from "@/lib/field/types";

interface CaseDetailDrawerProps {
  alert: EnrichedAlert | null;
  onClose: () => void;
  onAcknowledge: (alertId: string) => void;
  onRefer: (alertId: string) => void;
  onCloseCase: (alertId: string) => void;
  busy?: boolean;
  actionError?: string;
}

export function CaseDetailDrawer({
  alert,
  onClose,
  onAcknowledge,
  onRefer,
  onCloseCase,
  busy = false,
  actionError,
}: CaseDetailDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const hasAlert = !!alert;
  useEffect(() => {
    if (hasAlert && !dialogRef.current?.open) dialogRef.current?.showModal();
  }, [hasAlert]);
  const [history, setHistory] = useState<EnrichedVisit[]>([]);
  const [historyError, setHistoryError] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [countdown, setCountdown] = useState<string>("10:00");

  useEffect(() => {
    if (!alert || !alert.escalate_at) return;

    const interval = setInterval(() => {
      const remaining = Math.max(
        0,
        Math.floor(
          (new Date(alert.escalate_at!).getTime() - Date.now()) / 1000,
        ),
      );
      const m = Math.floor(remaining / 60);
      const s = remaining % 60;
      setCountdown(`${m}:${s < 10 ? "0" : ""}${s}`);
    }, 1000);

    return () => clearInterval(interval);
  }, [alert]);

  useEffect(() => {
    let active = true;
    setHistory([]);
    setHistoryError(false);
    if (alert)
      void fetch("/api/anm/data?type=visits")
        .then((res) => {
          if (!res.ok) throw new Error();
          return res.json();
        })
        .then((data) => {
          if (!active) return;
          const visits: EnrichedVisit[] = data.visits ?? [];
          const current = visits.find((v) => v.id === alert.visit_id);
          setHistory(
            visits
              .filter(
                (v) => current && v.beneficiary_id === current.beneficiary_id,
              )
              .sort((a, b) => b.visit_date.localeCompare(a.visit_date))
              .slice(0, 3),
          );
        })
        .catch(() => {
          if (active) setHistoryError(true);
        });
    return () => {
      active = false;
      stopPlayback();
    };
  }, [alert]);
  if (!alert) return null;

  const playRecordedAudio = () => {
    if (isPlayingAudio) {
      stopPlayback();
      setIsPlayingAudio(false);
      return;
    }
    // The ASHA's own words, in her language, with Sarvam's voice (numbers made speakable
    // on the server). Falls back to a matching browser voice; never an English voice on Indic text.
    const locale = (
      ["en", "hi", "mr", "kn", "ta"].includes(alert.language ?? "")
        ? alert.language
        : "en"
    ) as Locale;
    const text =
      alert.raw_transcript?.trim() ||
      `${alert.patient_name}. BP ${alert.bp_systolic ?? "not recorded"} by ${alert.bp_diastolic ?? ""}. Haemoglobin ${alert.hemoglobin ?? "not recorded"}.`;
    const started = speak(text, alert.raw_transcript ? locale : "en", (ok) => {
      setIsPlayingAudio(false);
      if (ok === false) setAudioError(true);
    });
    setAudioError(!started);
    setIsPlayingAudio(started);
  };

  // Human-readable exact firing rule
  const getFiredRuleExplanation = () => {
    const rules = [];
    if ((alert.bp_systolic ?? 0) >= 160 || (alert.bp_diastolic ?? 0) >= 110) {
      rules.push(
        `BP ${alert.bp_systolic}/${alert.bp_diastolic} meets or exceeds Urgent threshold (160/110)`,
      );
    } else if (
      (alert.bp_systolic ?? 0) >= 140 ||
      (alert.bp_diastolic ?? 0) >= 90
    ) {
      rules.push(
        `BP ${alert.bp_systolic}/${alert.bp_diastolic} meets or exceeds Refer threshold (140/90)`,
      );
    }

    if (alert.hemoglobin && alert.hemoglobin < 7.0) {
      rules.push(
        `Haemoglobin ${alert.hemoglobin} g/dL is below critical Urgent threshold (< 7.0 g/dL)`,
      );
    } else if (alert.hemoglobin && alert.hemoglobin < 10.0) {
      rules.push(
        `Haemoglobin ${alert.hemoglobin} g/dL is below standard threshold (7.0 - 9.9 g/dL)`,
      );
    }

    if (alert.symptoms && alert.symptoms.length > 0) {
      rules.push(
        `Reported danger symptoms: ${alert.symptoms.join(", ").replace(/_/g, " ")}`,
      );
    }

    return rules.length > 0
      ? rules
      : ["Flagged by demo rules. Clinician review is required."];
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label={`Case details for ${alert.patient_name}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="polish-case-drawer fixed inset-0 m-0 p-0 border-0 max-w-none max-h-none w-full h-dvh z-50 bg-black/50 backdrop-blur-xs flex justify-end"
    >
      <div className="bg-white w-full max-w-xl h-full shadow-2xl flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-250">
        {/* Header */}
        <div className="p-6 border-b border-gray-100 flex items-start justify-between bg-page-bg/50">
          <div>
            <div className="flex items-center gap-2.5 mb-1.5">
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                Case File #{alert.id.slice(0, 8)}
              </span>
              <RiskBadge
                ruleVersion={alert.rule_version}
                level={alert.level as "Normal" | "Refer" | "Urgent"}
                size="sm"
              />
            </div>
            <h2 className="text-2xl font-black text-teal-950">
              {alert.patient_name}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Age {alert.patient_age} · {alert.village_name} · ASHA{" "}
              {alert.asha_name}
            </p>
            <p className="text-[11px] mt-1 font-semibold">
              {alert.delivery_status === "sent" ? (
                <span className="text-green-700">
                  Telegram sent
                  {alert.delivery_attempted_at
                    ? ` at ${new Date(alert.delivery_attempted_at).toLocaleTimeString()}`
                    : ""}
                </span>
              ) : alert.delivery_status === "failed" ? (
                <span className="text-red-700">
                  Telegram not delivered
                  {alert.delivery_error ? `: ${alert.delivery_error}` : ""}
                </span>
              ) : alert.delivery_status === "pending" ? (
                <span className="text-amber-700">Telegram sending…</span>
              ) : (
                <span className="text-gray-500">
                  Dashboard only (no message sent)
                </span>
              )}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close case details"
            className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Urgent Escalation Timer Banner */}
          {alert.level === "Urgent" && alert.status === "new" && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Clock className="w-5 h-5 text-red-600 animate-spin" />
                <div>
                  <span className="text-xs font-bold text-red-900 block">
                    Demo escalation timer
                  </span>
                  <span className="text-xs text-red-700">
                    No call or SMS is sent
                    {alert.delivery_status === "sent"
                      ? " · Telegram message sent"
                      : ""}
                  </span>
                </div>
              </div>
              <span className="text-lg font-black font-mono text-red-700 bg-white px-3 py-1 rounded-xl border border-red-200 tabular-nums">
                {countdown}
              </span>
            </div>
          )}

          {/* Exact Deterministic Rule That Fired */}
          <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-4 space-y-2">
            <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider block">
              ⚠️ Deterministic Rule Triggered (Rule v1.0)
            </span>
            {getFiredRuleExplanation().map((rule, idx) => (
              <p
                key={idx}
                className="text-xs font-semibold text-amber-950 leading-relaxed"
              >
                • {rule}
              </p>
            ))}
          </div>

          {/* Vitals Cards */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-gray-50 rounded-2xl p-3.5 border border-gray-100 text-center">
              <span className="text-[11px] text-gray-400 font-semibold uppercase block">
                Blood Pressure
              </span>
              <span className="text-2xl font-black text-gray-900 tabular-nums mt-1 block">
                {alert.bp_systolic && alert.bp_diastolic
                  ? `${alert.bp_systolic}/${alert.bp_diastolic}`
                  : "—"}
              </span>
              <span className="text-[10px] text-gray-400">mmHg</span>
            </div>

            <div className="bg-gray-50 rounded-2xl p-3.5 border border-gray-100 text-center">
              <span className="text-[11px] text-gray-400 font-semibold uppercase block">
                Haemoglobin
              </span>
              <span className="text-2xl font-black text-gray-900 tabular-nums mt-1 block">
                {alert.hemoglobin ? alert.hemoglobin : "—"}
              </span>
              <span className="text-[10px] text-gray-400">g/dL</span>
            </div>

            <div className="bg-gray-50 rounded-2xl p-3.5 border border-gray-100 text-center">
              <span className="text-[11px] text-gray-400 font-semibold uppercase block">
                Gestation
              </span>
              <span className="text-2xl font-black text-gray-900 tabular-nums mt-1 block">
                {alert.gestation_months ?? "—"}m
              </span>
              <span className="text-[10px] text-gray-400">Month</span>
            </div>
          </div>

          {/* Audio Player & Transcript */}
          <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-teal-900 uppercase tracking-wide">
                Original transcript · before corrections
              </span>
              <button
                onClick={playRecordedAudio}
                className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 text-xs font-bold transition-all ${
                  isPlayingAudio
                    ? "bg-teal-700 text-white border-teal-700 animate-pulse"
                    : "bg-teal-50 text-teal-800 border-teal-200"
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{isPlayingAudio ? "Stop" : "Listen"}</span>
              </button>
            </div>

            <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 text-xs text-gray-700 font-medium italic">
              &quot;{alert.raw_transcript || "No transcript recorded."}&quot;
            </div>
            {audioError && (
              <p className="text-[11px] text-amber-700">
                No voice available for this language right now. Read the
                transcript above.
              </p>
            )}

            <div className="text-[11px] text-gray-400">
              <span className="font-semibold text-gray-600">
                Confirmed readings:{" "}
              </span>
              BP {alert.bp_systolic ?? "—"}/{alert.bp_diastolic ?? "—"} · Hb{" "}
              {alert.hemoglobin ?? "—"} g/dL · Gestation{" "}
              {alert.gestation_months ?? "—"} months.
              {alert.other_complaints?.length ? (
                <p>
                  Other complaints (not used by the rules):{" "}
                  {alert.other_complaints.join(", ")}
                </p>
              ) : null}
              {alert.negative_symptoms?.length ? (
                <p>
                  Reported absent:{" "}
                  {alert.negative_symptoms.join(", ").replaceAll("_", " ")}
                </p>
              ) : null}
              {alert.reading_sources && (
                <p>
                  Reading sources:{" "}
                  {Object.entries(alert.reading_sources)
                    .map(
                      ([field, source]) =>
                        `${field}: ${source.replace("_", " ")}`,
                    )
                    .join(" · ")}
                </p>
              )}
              {alert.assessment_incomplete && (
                <p className="text-amber-800">
                  Incomplete assessment. Missing or unverified information needs
                  review.
                </p>
              )}
            </div>
          </div>

          {/* Vitals Trend Mini View */}
          <div className="border border-gray-100 rounded-2xl p-4 bg-gray-50/50 space-y-2">
            <span className="text-xs font-bold text-gray-600 uppercase tracking-wider block">
              Patient History & BP Trend
            </span>
            {history.map((visit) => (
              <div
                key={visit.id}
                className="flex justify-between gap-4 text-sm py-2 border-b border-gray-200/60"
              >
                <span>{new Date(visit.visit_date).toLocaleDateString()}</span>
                <strong>
                  {visit.structured.bp_systolic ?? "—"}/
                  {visit.structured.bp_diastolic ?? "—"} mmHg ·{" "}
                  {visit.structured.hemoglobin ?? "—"} Hb
                </strong>
              </div>
            ))}
            {!history.length && (
              <p className="text-sm text-gray-500">
                {historyError
                  ? "History unavailable."
                  : "No earlier records received."}
              </p>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-6 border-t border-gray-100 bg-page-bg/40 space-y-3">
          {actionError && (
            <p role="alert" className="text-sm text-red-700">
              {actionError}
            </p>
          )}
          <div className="flex gap-2">
            {alert.status === "new" && (
              <button
                disabled={busy}
                onClick={() => onAcknowledge(alert.id)}
                className="flex-1 h-12 bg-teal-800 hover:bg-teal-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Acknowledge Alert</span>
              </button>
            )}

            {alert.status === "closed" && (
              <p className="flex-1 h-12 flex items-center justify-center text-sm font-bold text-gray-500">
                Case closed. No further action.
              </p>
            )}
            {(alert.status === "new" || alert.status === "acknowledged") && (
            <button
              disabled={busy}
              onClick={() => onRefer(alert.id)}
              className="flex-1 h-12 bg-white border border-teal-700 text-teal-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all"
            >
              <ArrowRight className="w-4 h-4" />
              <span>Mark Referred to MO</span>
            </button>
            )}

            {alert.status !== "closed" && (
              <button
                disabled={busy}
                onClick={() => onCloseCase(alert.id)}
                className="px-4 h-12 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-xl text-xs font-bold"
              >
                Close case
              </button>
            )}
          </div>

          <div className="flex items-center justify-center gap-1 text-[11px] text-gray-400 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-700" />
            <span>
              Flags only. Does not diagnose. · {"v"}
              {alert.rule_version ?? "—"}
            </span>
          </div>
        </div>
      </div>
    </dialog>
  );
}
