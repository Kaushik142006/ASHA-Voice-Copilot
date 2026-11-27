"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, AlertTriangle, Clock, Volume2, Home, Share2, ShieldCheck, ChevronRight } from "lucide-react";
import { RiskResult, RiskLevel } from "@/lib/risk";
import { REFERRAL_INSTRUCTIONS } from "@/lib/risk/referral-instructions";
import { ExtractedFields } from "@/lib/llm/schema";
import { realtimeHub } from "@/lib/realtime/hub";

interface ResultScreenProps {
  record: ExtractedFields;
  riskResult: RiskResult;
  language: string;
  onDone: () => void;
  onNewVisit: () => void;
}

export function ResultScreen({
  record,
  riskResult,
  language,
  onDone,
  onNewVisit,
}: ResultScreenProps) {
  const [isPlayingTts, setIsPlayingTts] = useState(false);
  const [anmStatus, setAnmStatus] = useState("ANM सुनंदा जाधव यांना १०:४२ वाजता पाठवले (Notified 10:42)");

  const level: RiskLevel = riskResult.level || "Normal";
  const instructions = REFERRAL_INSTRUCTIONS[level]?.[language as "mr" | "hi" | "kn" | "ta" | "en"] || REFERRAL_INSTRUCTIONS[level].mr;

  const playSpokenAdvice = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(instructions.spoken);
      u.rate = 0.92;
      u.onstart = () => setIsPlayingTts(true);
      u.onend = () => setIsPlayingTts(false);
      u.onerror = () => setIsPlayingTts(false);
      window.speechSynthesis.speak(u);
    }
  };

  useEffect(() => {
    playSpokenAdvice();

    // Listen for live ANM Acknowledge event from dashboard
    const unsub = realtimeHub.subscribe((e) => {
      if (e.type === "ALERT_STATUS_CHANGED") {
        const payload = e.payload as { status?: string };
        if (payload?.status === "acknowledged") {
          setAnmStatus("ANM सुनंदा जाधव यांनी १०:४४ वाजता पाहिले (Seen 10:44)");
        }
      }
    });

    return () => {
      unsub();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const themeConfig = {
    Normal: {
      bg: "from-green-700 to-green-900",
      pillBg: "bg-green-100 text-green-900 border-green-300",
      icon: CheckCircle2,
      label: "सामान्य (Normal)",
      title: "सर्व वाचन सामान्य श्रेणीत आहे",
    },
    Refer: {
      bg: "from-amber-600 to-amber-900",
      pillBg: "bg-amber-100 text-amber-950 border-amber-300",
      icon: Clock,
      label: "रेफर करा (Refer to ANM/PHC)",
      title: "काही वाचनांवर लक्ष देणे गरजेचे आहे",
    },
    Urgent: {
      bg: "from-red-600 to-red-900",
      pillBg: "bg-red-100 text-red-950 border-red-300",
      icon: AlertTriangle,
      label: "तातडीने रेफर (Urgent Hospital Referral)",
      title: "गंभीर धोका वाचन आढळले - त्वरित संदर्भ द्या",
    },
  }[level];

  const IconComponent = themeConfig.icon;

  return (
    <div className={`flex flex-col min-h-[812px] h-full justify-between p-6 bg-gradient-to-b ${themeConfig.bg} text-white`}>
      {/* Top Header */}
      <div className="pt-6 flex items-center justify-between">
        <span className="text-xs bg-white/20 backdrop-blur px-3 py-1 rounded-full font-bold uppercase tracking-wider text-white">
          नोंद पूर्ण झाली · Visit Recorded
        </span>
        <button
          onClick={playSpokenAdvice}
          className="bg-white/20 hover:bg-white/30 p-2.5 rounded-full flex items-center gap-1.5 text-xs font-bold"
        >
          <Volume2 className={`w-4 h-4 ${isPlayingTts ? "animate-pulse text-amber-300" : ""}`} />
          <span>{isPlayingTts ? "ऐकवत आहे..." : "पुन्हा ऐका"}</span>
        </button>
      </div>

      {/* Hero Risk Status Card */}
      <div className="my-auto py-6 space-y-6 text-center">
        <div className="w-24 h-24 rounded-full bg-white/15 border border-white/20 flex items-center justify-center mx-auto shadow-2xl backdrop-blur">
          <IconComponent className="w-12 h-12 text-white stroke-[2.2]" />
        </div>

        <div>
          <span className={`inline-block px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest border shadow-sm ${themeConfig.pillBg}`}>
            {themeConfig.label}
          </span>

          <h1 className="text-2xl font-black mt-3 leading-snug">
            {themeConfig.title}
          </h1>
          <p className="text-white/80 text-xs mt-1">
            {record.name || "Sunita Shinde"} · {record.village || "Rampur"}
          </p>
        </div>

        {/* Spoken Action Instructions Card */}
        <div className="bg-white/10 backdrop-blur rounded-3xl p-5 border border-white/15 text-left space-y-3">
          <span className="text-[11px] font-bold text-teal-200 tracking-wider uppercase block">
            ASHA साठी सूचना (Action Instructions)
          </span>

          <p className="text-sm font-semibold leading-relaxed text-white">
            {instructions.instruction}
          </p>

          <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-white/90">
            <span className="font-medium">वेळमर्यादा (Timeline):</span>
            <span className="font-extrabold bg-white/20 px-2.5 py-1 rounded-lg tabular-nums">
              {instructions.timeline}
            </span>
          </div>
        </div>

        {/* ANM Real-Time Notification Status Line */}
        <div className="bg-black/25 backdrop-blur rounded-2xl p-3.5 border border-white/10 text-xs flex items-center justify-between text-left">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-400 animate-ping" />
            <span className="text-teal-100 font-medium">{anmStatus}</span>
          </div>
        </div>
      </div>

      {/* Action Footer & Disclaimer */}
      <div className="pb-6 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={onNewVisit}
            className="h-14 bg-white/15 border border-white/30 text-white rounded-2xl font-bold text-sm active:scale-95 transition-all"
          >
            नवीन नोंद (New Visit)
          </button>
          <button
            onClick={onDone}
            className="h-14 bg-white text-gray-900 rounded-2xl font-extrabold text-sm shadow-xl active:scale-95 transition-all"
          >
            मुख्यपृष्ठ (Go Home)
          </button>
        </div>

        <div className="text-center pt-2">
          <p className="text-[11px] text-white/60 flex items-center justify-center gap-1 font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Flags only. Does not diagnose.</span>
          </p>
        </div>
      </div>
    </div>
  );
}
