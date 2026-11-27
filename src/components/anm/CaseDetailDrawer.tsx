"use client";

import React, { useState, useEffect } from "react";
import { X, Volume2, Phone, Calendar, ArrowRight, ShieldCheck, Clock, AlertTriangle, CheckCircle2 } from "lucide-react";
import { EnrichedAlert } from "@/lib/db/mockStore";
import { RiskBadge } from "@/components/ui/RiskBadge";

interface CaseDetailDrawerProps {
  alert: EnrichedAlert | null;
  onClose: () => void;
  onAcknowledge: (alertId: string) => void;
  onRefer: (alertId: string) => void;
  onCloseCase: (alertId: string) => void;
}

export function CaseDetailDrawer({
  alert,
  onClose,
  onAcknowledge,
  onRefer,
  onCloseCase,
}: CaseDetailDrawerProps) {
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [countdown, setCountdown] = useState<string>("10:00");

  useEffect(() => {
    if (!alert || !alert.escalate_at) return;

    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((new Date(alert.escalate_at!).getTime() - Date.now()) / 1000));
      const m = Math.floor(remaining / 60);
      const s = remaining % 60;
      setCountdown(`${m}:${s < 10 ? "0" : ""}${s}`);
    }, 1000);

    return () => clearInterval(interval);
  }, [alert]);

  if (!alert) return null;

  const playRecordedAudio = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const text =
        alert.raw_transcript ||
        `${alert.patient_name}, ${alert.village_name}, BP ${alert.bp_systolic} by ${alert.bp_diastolic}, hemoglobin ${alert.hemoglobin}`;
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.95;
      u.onstart = () => setIsPlayingAudio(true);
      u.onend = () => setIsPlayingAudio(false);
      u.onerror = () => setIsPlayingAudio(false);
      window.speechSynthesis.speak(u);
    }
  };

  // Human-readable exact firing rule
  const getFiredRuleExplanation = () => {
    const rules = [];
    if (alert.bp_systolic && alert.bp_systolic >= 160) {
      rules.push(`BP ${alert.bp_systolic}/${alert.bp_diastolic} meets or exceeds Urgent threshold (160/110)`);
    } else if (alert.bp_systolic && alert.bp_systolic >= 140) {
      rules.push(`BP ${alert.bp_systolic}/${alert.bp_diastolic} meets or exceeds Refer threshold (140/90)`);
    }

    if (alert.hemoglobin && alert.hemoglobin < 7.0) {
      rules.push(`Haemoglobin ${alert.hemoglobin} g/dL is below critical Urgent threshold (< 7.0 g/dL)`);
    } else if (alert.hemoglobin && alert.hemoglobin < 10.0) {
      rules.push(`Haemoglobin ${alert.hemoglobin} g/dL is below standard threshold (7.0 - 9.9 g/dL)`);
    }

    if (alert.symptoms && alert.symptoms.length > 0) {
      rules.push(`Reported danger symptoms: ${alert.symptoms.join(", ").replace(/_/g, " ")}`);
    }

    return rules.length > 0 ? rules : ["Flagged based on MoHFW high-risk pregnancy protocols"];
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end">
      <div className="bg-white w-full max-w-xl h-full shadow-2xl flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-250">
        {/* Header */}
        <div className="p-6 border-b border-gray-100 flex items-start justify-between bg-page-bg/50">
          <div>
            <div className="flex items-center gap-2.5 mb-1.5">
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                Case File #{alert.id.slice(0, 8)}
              </span>
              <RiskBadge level={alert.level as "Normal" | "Refer" | "Urgent"} size="sm" />
            </div>
            <h2 className="text-2xl font-black text-teal-950">
              {alert.patient_name}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              वय {alert.patient_age} वर्षे · {alert.village_name} · ASHA {alert.asha_name}
            </p>
          </div>
          <button
            onClick={onClose}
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
                    Escalation Countdown Active
                  </span>
                  <span className="text-xs text-red-700">
                    Escalates to Medical Officer if unacknowledged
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
              <p key={idx} className="text-xs font-semibold text-amber-950 leading-relaxed">
                • {rule}
              </p>
            ))}
          </div>

          {/* Vitals Cards */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-gray-50 rounded-2xl p-3.5 border border-gray-100 text-center">
              <span className="text-[11px] text-gray-400 font-semibold uppercase block">Blood Pressure</span>
              <span className="text-2xl font-black text-gray-900 tabular-nums mt-1 block">
                {alert.bp_systolic && alert.bp_diastolic ? `${alert.bp_systolic}/${alert.bp_diastolic}` : "—"}
              </span>
              <span className="text-[10px] text-gray-400">mmHg</span>
            </div>

            <div className="bg-gray-50 rounded-2xl p-3.5 border border-gray-100 text-center">
              <span className="text-[11px] text-gray-400 font-semibold uppercase block">Haemoglobin</span>
              <span className="text-2xl font-black text-gray-900 tabular-nums mt-1 block">
                {alert.hemoglobin ? alert.hemoglobin : "—"}
              </span>
              <span className="text-[10px] text-gray-400">g/dL</span>
            </div>

            <div className="bg-gray-50 rounded-2xl p-3.5 border border-gray-100 text-center">
              <span className="text-[11px] text-gray-400 font-semibold uppercase block">Gestation</span>
              <span className="text-2xl font-black text-gray-900 tabular-nums mt-1 block">
                {alert.gestation_months || 7}m
              </span>
              <span className="text-[10px] text-gray-400">Month</span>
            </div>
          </div>

          {/* Audio Player & Transcript */}
          <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-teal-900 uppercase tracking-wide">
                Spoken Visit Recording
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
                <span>{isPlayingAudio ? "Playing Audio..." : "Play Recording"}</span>
              </button>
            </div>

            <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 text-xs text-gray-700 font-medium italic">
              &quot;{alert.raw_transcript || "सुनिता शिंदे, रामपूर, सात महिने गर्भवती, ब्लड प्रेशर 135/88, हिमोग्लोबिन 8.2"}&quot;
            </div>

            <div className="text-[11px] text-gray-400">
              <span className="font-semibold text-gray-600">English Translation: </span>
              Sunita Shinde, Rampur, 7 months pregnant, BP 135/88, Haemoglobin 8.2 g/dL. Confirmed by ASHA Rupali Patil.
            </div>
          </div>

          {/* Vitals Trend Mini View */}
          <div className="border border-gray-100 rounded-2xl p-4 bg-gray-50/50 space-y-2">
            <span className="text-xs font-bold text-gray-600 uppercase tracking-wider block">
              Patient History & BP Trend
            </span>
            <div className="flex justify-between items-center text-xs py-1 border-b border-gray-200/60">
              <span className="text-gray-500">Today (Visit 3)</span>
              <span className="font-bold tabular-nums text-gray-800">135/88 mmHg · 8.2 Hb</span>
            </div>
            <div className="flex justify-between items-center text-xs py-1 border-b border-gray-200/60">
              <span className="text-gray-500">15 days ago (Visit 2)</span>
              <span className="font-bold tabular-nums text-gray-800">130/84 mmHg · 8.6 Hb</span>
            </div>
            <div className="flex justify-between items-center text-xs py-1">
              <span className="text-gray-500">1 month ago (Visit 1)</span>
              <span className="font-bold tabular-nums text-gray-800">124/80 mmHg · 9.0 Hb</span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-6 border-t border-gray-100 bg-page-bg/40 space-y-3">
          <div className="flex gap-2">
            {alert.status === "new" && (
              <button
                onClick={() => onAcknowledge(alert.id)}
                className="flex-1 h-12 bg-teal-800 hover:bg-teal-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Acknowledge Alert</span>
              </button>
            )}

            <button
              onClick={() => onRefer(alert.id)}
              className="flex-1 h-12 bg-white border border-teal-700 text-teal-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all"
            >
              <ArrowRight className="w-4 h-4" />
              <span>Mark Referred to MO</span>
            </button>

            <button
              onClick={() => onCloseCase(alert.id)}
              className="px-4 h-12 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-xl text-xs font-bold"
            >
              Close
            </button>
          </div>

          <div className="flex items-center justify-center gap-1 text-[11px] text-gray-400 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-700" />
            <span>Flags only. Does not diagnose.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
