"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mic,
  Cpu,
  FileCheck2,
  Volume2,
  ShieldAlert,
  BellRing,
  TrendingUp,
  HeartPulse,
  WifiOff,
  Search,
  Globe2,
  LayoutDashboard,
  CheckCircle2,
  AlertTriangle,
  Play,
  RotateCcw,
  ArrowRight,
  ShieldCheck,
  Check,
  Info,
  ExternalLink,
} from "lucide-react";

type ScenarioType = "sunita" | "anita" | "correction";

export default function ArchitecturePage() {
  const [activeStep, setActiveStep] = useState<number>(0);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [selectedScenario, setSelectedScenario] =
    useState<ScenarioType>("sunita");

  const scenarios: Record<
    ScenarioType,
    {
      title: string;
      desc: string;
      speakerText: string;
      sttOutput: string;
      jsonOutput: Record<string, unknown>;
      readbackText: string;
      hasCorrection?: boolean;
      correctedValue?: string;
      riskLevel: "Normal" | "Refer" | "Urgent";
      riskRules: string[];
      alertAction: string;
    }
  > = {
    sunita: {
      title: "Sunita Shinde (Moderate Anemia)",
      desc: "Gestational anemia checkup in Marathi resulting in Refer flag",
      speakerText:
        "सुनिता शिंदे, रामपूर, सात महिने गर्भवती, ब्लड प्रेशर 135/88, हिमोग्लोबिन 8.2",
      sttOutput:
        "सुनिता शिंदे, रामपूर, सात महिने गर्भवती, ब्लड प्रेशर 135/88, हिमोग्लोबिन 8.2",
      jsonOutput: {
        name: "Sunita Shinde",
        village: "Rampur",
        gestation_months: 7,
        bp_systolic: 135,
        bp_diastolic: 88,
        hemoglobin: 8.2,
        symptoms: [],
      },
      readbackText: "ब्लड प्रेशर 135/88, हिमोग्लोबिन 8.2, बरोबर आहे का?",
      riskLevel: "Refer",
      riskRules: [
        "HB_LOW_REFER (Hb 8.2 < 11.0 g/dL)",
        "BP_ELEVATED (135/88 mmHg)",
      ],
      alertAction:
        "Non-urgent ANM task created. Spoken referral advice: Visit PHC within 48h.",
    },
    anita: {
      title: "Anita Pawar (Severe Pre-eclampsia)",
      desc: "Emergency BP 152/104 + severe headache triggering Urgent alert",
      speakerText: "अनिता पवार, रामपूर, आठ महिने, बीपी 152/104, तीव्र डोकेदुखी",
      sttOutput: "अनिता पवार, रामपूर, आठ महिने, बीपी 152/104, तीव्र डोकेदुखी",
      jsonOutput: {
        name: "Anita Pawar",
        village: "Rampur",
        gestation_months: 8,
        bp_systolic: 152,
        bp_diastolic: 104,
        hemoglobin: 9.1,
        symptoms: ["severe_headache"],
      },
      readbackText: "ब्लड प्रेशर 152/104, तीव्र डोकेदुखी, बरोबर आहे का?",
      riskLevel: "Urgent",
      riskRules: [
        "BP_SYSTOLIC_URGENT (152 >= 140 mmHg)",
        "BP_DIASTOLIC_URGENT (104 >= 90 mmHg)",
        "DANGER_SYMPTOM_HEADACHE",
      ],
      alertAction:
        "Real-time ANM dashboard alert. Telegram message is planned, not live.",
    },
    correction: {
      title: "Voice Correction Loop (135 -> 138)",
      desc: "ASHA corrects misheard systolic number before clinical confirmation",
      speakerText: "नाही, बीपी 138 आहे (No, BP is 138)",
      sttOutput: "नाही बीपी 138 आहे",
      jsonOutput: {
        name: "Sunita Shinde",
        village: "Rampur",
        gestation_months: 7,
        bp_systolic: 138,
        bp_diastolic: 88,
        hemoglobin: 8.2,
        corrected_field: "bp_systolic",
      },
      readbackText: "दुरुस्त केलेले ब्लड प्रेशर 138/88, बरोबर आहे का?",
      hasCorrection: true,
      correctedValue: "Systolic updated from 135 to 138",
      riskLevel: "Refer",
      riskRules: ["HB_LOW_REFER", "BP_ELEVATED"],
      alertAction:
        "Audit logged with correction trail. Risk evaluated on confirmed 138/88.",
    },
  };

  const currentData = scenarios[selectedScenario];

  // Auto-step simulation timer
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isRunning) {
      timer = setInterval(() => {
        setActiveStep((prev) => {
          if (prev >= 6) {
            setIsRunning(false);
            return 6;
          }
          return prev + 1;
        });
      }, 2000);
    }
    return () => clearInterval(timer);
  }, [isRunning]);

  const handleStartSimulation = (scenario: ScenarioType) => {
    setSelectedScenario(scenario);
    setActiveStep(1);
    setIsRunning(true);
  };

  const handleReset = () => {
    setIsRunning(false);
    setActiveStep(0);
  };

  return (
    <div className="min-h-screen bg-[#EEF6F8] text-slate-800 flex flex-col font-sans">
      {/* Top Banner Navigation */}
      <header className="bg-white border-b border-slate-200/80 sticky top-0 z-30 px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#0B3B3F] to-[#0F766E] flex items-center justify-center text-white font-bold shadow-md shadow-teal-900/10">
              <HeartPulse className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-extrabold text-[#0B3B3F] tracking-tight">
                  ASHA Voice Copilot
                </h1>
                <span className="text-xs bg-teal-100 text-teal-800 font-bold px-2.5 py-0.5 rounded-full">
                  Architecture Flow
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium">
                Speak • Record • Alert • Care — From a Voice to a Healthier
                India
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/dev/demo"
              className="text-xs font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 px-3.5 py-2 rounded-xl border border-teal-200 transition-all flex items-center gap-1.5"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Split-Screen Demo</span>
            </Link>
            <Link
              href="/asha"
              className="text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200 transition-all flex items-center gap-1.5 shadow-xs"
            >
              <Mic className="w-3.5 h-3.5 text-teal-700" />
              <span>ASHA App</span>
            </Link>
            <Link
              href="/anm/dashboard"
              className="text-xs font-bold text-white bg-gradient-to-r from-[#0B3B3F] to-[#0F766E] hover:opacity-95 px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5"
            >
              <span>ANM Dashboard</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 space-y-8">
        {/* Interactive Playback Control Bar */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#0B3B3F]">
              Interactive Simulation:
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleStartSimulation("sunita")}
                className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-all ${
                  selectedScenario === "sunita"
                    ? "bg-[#0B3B3F] text-white border-[#0B3B3F] shadow-xs"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                1. Sunita (Refer)
              </button>
              <button
                onClick={() => handleStartSimulation("anita")}
                className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-all ${
                  selectedScenario === "anita"
                    ? "bg-red-600 text-white border-red-600 shadow-xs"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                2. Anita (Urgent)
              </button>
              <button
                onClick={() => handleStartSimulation("correction")}
                className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-all ${
                  selectedScenario === "correction"
                    ? "bg-teal-700 text-white border-teal-700 shadow-xs"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                3. Voice Correction Loop
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (isRunning) setIsRunning(false);
                else {
                  if (activeStep >= 6) setActiveStep(1);
                  setIsRunning(true);
                }
              }}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-2 shadow-sm transition-all"
            >
              <Play className="w-3.5 h-3.5" />
              <span>
                {isRunning
                  ? "Pause Flow"
                  : activeStep > 0
                    ? "Resume Flow"
                    : "Start Simulation"}
              </span>
            </button>
            <button
              onClick={handleReset}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* 7-Stage Architectural Pipeline (Faithful to /reference/architecture.png) */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm relative overflow-hidden">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-extrabold text-[#0B3B3F] tracking-tight">
              End-to-End Pipeline Architecture
            </h2>
            <p className="text-xs text-slate-500 mt-1 max-w-xl mx-auto">
              Every stage is governed by strict deterministic clinical rules,
              confirmation gates, and multilingual adapters.
            </p>
          </div>

          {/* Grid of the 7 stages */}
          <div className="grid grid-cols-1 md:grid-cols-7 gap-3 items-stretch relative">
            {/* Stage 1: ASHA Worker */}
            <motion.div
              animate={{
                scale: activeStep === 1 ? 1.03 : 1,
                borderColor: activeStep === 1 ? "#0F766E" : "#E2E8F0",
              }}
              className={`rounded-2xl p-4 border flex flex-col justify-between transition-all ${
                activeStep === 1
                  ? "bg-teal-50/80 shadow-md ring-2 ring-teal-500/30"
                  : "bg-white/90"
              }`}
            >
              <div>
                <div className="w-8 h-8 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center font-bold mb-3">
                  <Mic className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-bold tracking-wider uppercase text-teal-700 block">
                  Stage 1
                </span>
                <h3 className="text-xs font-extrabold text-slate-900 mt-0.5">
                  ASHA Worker
                </h3>
                <p className="text-[11px] text-slate-500 mt-1">
                  Speak Naturally
                </p>
                <div className="mt-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-600">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-400" />{" "}
                    Hindi
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-600">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />{" "}
                    Marathi
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-600">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />{" "}
                    Kannada
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-600">
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />{" "}
                    Tamil
                  </div>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100">
                <span className="text-[9px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md block text-center">
                  Live Mic or Offline
                </span>
              </div>
            </motion.div>

            {/* Stage 2: STT Engine */}
            <motion.div
              animate={{
                scale: activeStep === 2 ? 1.03 : 1,
                borderColor: activeStep === 2 ? "#0F766E" : "#E2E8F0",
              }}
              className={`rounded-2xl p-4 border flex flex-col justify-between transition-all ${
                activeStep === 2
                  ? "bg-teal-50/80 shadow-md ring-2 ring-teal-500/30"
                  : "bg-white/90"
              }`}
            >
              <div>
                <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center font-bold mb-3">
                  <Cpu className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-bold tracking-wider uppercase text-blue-700 block">
                  Stage 2
                </span>
                <h3 className="text-xs font-extrabold text-slate-900 mt-0.5">
                  Gnani Prisma v3.0
                </h3>
                <p className="text-[11px] text-slate-500 mt-1">
                  Fallback: browser speech or typing
                </p>
                <div className="mt-3 space-y-1 text-[10px] text-slate-600">
                  <p className="flex items-center gap-1">
                    <Check className="w-3 h-3 text-emerald-600" /> Indian
                    Dialects
                  </p>
                  <p className="flex items-center gap-1">
                    <Check className="w-3 h-3 text-emerald-600" /> Code-mixed
                    speech
                  </p>
                  <p className="flex items-center gap-1">
                    <Check className="w-3 h-3 text-emerald-600" /> Works with no
                    key
                  </p>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100">
                <span className="text-[9px] font-bold bg-blue-50 text-blue-800 px-2 py-0.5 rounded-md block text-center">
                  Prisma / Timbre (when configured) · Browser fallback
                </span>
              </div>
            </motion.div>

            {/* Stage 3: LLM Extraction */}
            <motion.div
              animate={{
                scale: activeStep === 3 ? 1.03 : 1,
                borderColor: activeStep === 3 ? "#0F766E" : "#E2E8F0",
              }}
              className={`rounded-2xl p-4 border flex flex-col justify-between transition-all ${
                activeStep === 3
                  ? "bg-teal-50/80 shadow-md ring-2 ring-teal-500/30"
                  : "bg-white/90"
              }`}
            >
              <div>
                <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center font-bold mb-3">
                  <FileCheck2 className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-bold tracking-wider uppercase text-purple-700 block">
                  Stage 3
                </span>
                <h3 className="text-xs font-extrabold text-slate-900 mt-0.5">
                  LLM Extraction
                </h3>
                <p className="text-[11px] text-slate-500 mt-1">
                  Structured JSON
                </p>
                <div className="mt-3 bg-slate-50 p-2 rounded-xl font-mono text-[9px] text-slate-700 leading-tight border border-slate-200">
                  &#123;&quot;bp_sys&quot;: 135, &quot;hb&quot;: 8.2&#125;
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100">
                <span className="text-[9px] font-bold bg-purple-50 text-purple-800 px-2 py-0.5 rounded-md block text-center">
                  Zod Validated
                </span>
              </div>
            </motion.div>

            {/* Stage 4: Read-Back Confirmation */}
            <motion.div
              animate={{
                scale: activeStep === 4 ? 1.03 : 1,
                borderColor: activeStep === 4 ? "#0F766E" : "#E2E8F0",
              }}
              className={`rounded-2xl p-4 border flex flex-col justify-between transition-all ${
                activeStep === 4
                  ? "bg-teal-50/80 shadow-md ring-2 ring-teal-500/30"
                  : "bg-white/90"
              }`}
            >
              <div>
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold mb-3">
                  <Volume2 className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-bold tracking-wider uppercase text-amber-700 block">
                  Stage 4
                </span>
                <h3 className="text-xs font-extrabold text-slate-900 mt-0.5">
                  Read-Back Gate
                </h3>
                <p className="text-[11px] text-slate-500 mt-1">
                  Audio TTS + Verify
                </p>
                <div className="mt-3 space-y-1.5">
                  <span className="text-[10px] text-slate-600 font-medium block">
                    &quot;BP 135/88, Hb 8.2, बरोबर?&quot;
                  </span>
                  <div className="flex gap-1">
                    <span className="text-[9px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded">
                      Yes
                    </span>
                    <span className="text-[9px] bg-slate-100 text-slate-600 font-bold px-1.5 py-0.5 rounded">
                      No (Fix)
                    </span>
                  </div>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100">
                <span className="text-[9px] font-bold bg-amber-50 text-amber-800 px-2 py-0.5 rounded-md block text-center">
                  Voice Correction Loop
                </span>
              </div>
            </motion.div>

            {/* Stage 5: Deterministic Risk Engine */}
            <motion.div
              animate={{
                scale: activeStep === 5 ? 1.03 : 1,
                borderColor: activeStep === 5 ? "#0F766E" : "#E2E8F0",
              }}
              className={`rounded-2xl p-4 border flex flex-col justify-between transition-all ${
                activeStep === 5
                  ? "bg-teal-50/80 shadow-md ring-2 ring-teal-500/30"
                  : "bg-white/90"
              }`}
            >
              <div>
                <div className="w-8 h-8 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center font-bold mb-3">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-bold tracking-wider uppercase text-teal-700 block">
                  Stage 5
                </span>
                <h3 className="text-xs font-extrabold text-slate-900 mt-0.5">
                  Risk Engine
                </h3>
                <p className="text-[11px] text-slate-500 mt-1">
                  Deterministic Rules
                </p>
                <div className="mt-3 space-y-1 text-[10px] font-semibold">
                  <div className="flex items-center gap-1 text-emerald-700">
                    <CheckCircle2 className="w-3 h-3" /> Normal
                  </div>
                  <div className="flex items-center gap-1 text-amber-700">
                    <AlertTriangle className="w-3 h-3" /> Refer
                  </div>
                  <div className="flex items-center gap-1 text-red-700">
                    <AlertTriangle className="w-3 h-3" /> Urgent
                  </div>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100">
                <span className="text-[9px] font-bold bg-teal-100 text-teal-900 px-2 py-0.5 rounded-md block text-center">
                  100% Rules, 0% LLM
                </span>
              </div>
            </motion.div>

            {/* Stage 6: Alert & Notify */}
            <motion.div
              animate={{
                scale: activeStep === 6 ? 1.03 : 1,
                borderColor: activeStep === 6 ? "#0F766E" : "#E2E8F0",
              }}
              className={`rounded-2xl p-4 border flex flex-col justify-between transition-all ${
                activeStep === 6
                  ? "bg-teal-50/80 shadow-md ring-2 ring-teal-500/30"
                  : "bg-white/90"
              }`}
            >
              <div>
                <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-800 flex items-center justify-center font-bold mb-3">
                  <BellRing className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-bold tracking-wider uppercase text-rose-700 block">
                  Stage 6
                </span>
                <h3 className="text-xs font-extrabold text-slate-900 mt-0.5">
                  Alert & Notify
                </h3>
                <p className="text-[11px] text-slate-500 mt-1">
                  Real-time Dispatch
                </p>
                <div className="mt-3 space-y-1 text-[10px] text-slate-600">
                  <p>• ANM Dashboard</p>
                  <p>• Telegram (planned)</p>
                  <p>• Spoken Advice</p>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100">
                <span className="text-[9px] font-bold bg-rose-50 text-rose-800 px-2 py-0.5 rounded-md block text-center">
                  Instant Escalation
                </span>
              </div>
            </motion.div>

            {/* Stage 7: Health Impact */}
            <div className="rounded-2xl p-4 border border-slate-200 bg-gradient-to-b from-teal-900 to-[#0B3B3F] text-white flex flex-col justify-between shadow-xs">
              <div>
                <div className="w-8 h-8 rounded-xl bg-white/20 text-white flex items-center justify-center font-bold mb-3">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-bold tracking-wider uppercase text-teal-300 block">
                  Outcome
                </span>
                <h3 className="text-xs font-extrabold text-white mt-0.5">
                  Health Impact
                </h3>
                <p className="text-[11px] text-teal-200 mt-1">Faster Action</p>
                <div className="mt-3 space-y-1.5 text-[10px] text-teal-100 font-medium">
                  <p className="flex items-center gap-1">
                    <Check className="w-3 h-3 text-teal-300" /> Reduced Delays
                  </p>
                  <p className="flex items-center gap-1">
                    <Check className="w-3 h-3 text-teal-300" /> Zero Paperwork
                  </p>
                  <p className="flex items-center gap-1">
                    <Check className="w-3 h-3 text-teal-300" /> Safe Referrals
                  </p>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-teal-800">
                <span className="text-[9px] font-bold bg-white/10 text-teal-200 px-2 py-0.5 rounded-md block text-center">
                  Healthier Communities
                </span>
              </div>
            </div>
          </div>

          {/* Real Payload Inspector */}
          <div className="mt-8 bg-slate-900 text-slate-100 rounded-2xl p-5 border border-slate-800 shadow-inner">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Live Execution Trace: {currentData.title}
                </span>
              </div>
              <span className="text-[11px] text-teal-400 font-mono">
                Stage {activeStep || 1} of 6
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
              <div className="space-y-1">
                <span className="text-slate-400 text-[10px] uppercase font-bold block">
                  ASHA Spoken Audio:
                </span>
                <p className="p-2.5 bg-slate-950 rounded-xl text-teal-300 border border-slate-800">
                  &quot;{currentData.speakerText}&quot;
                </p>
              </div>

              <div className="space-y-1">
                <span className="text-slate-400 text-[10px] uppercase font-bold block">
                  Structured Zod Schema:
                </span>
                <pre className="p-2.5 bg-slate-950 rounded-xl text-amber-300 border border-slate-800 overflow-x-auto text-[11px]">
                  {JSON.stringify(currentData.jsonOutput, null, 2)}
                </pre>
              </div>

              <div className="space-y-1">
                <span className="text-slate-400 text-[10px] uppercase font-bold block">
                  Deterministic Rule Outcome:
                </span>
                <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300 font-bold">
                      Risk Level:
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        currentData.riskLevel === "Urgent"
                          ? "bg-red-500 text-white"
                          : currentData.riskLevel === "Refer"
                            ? "bg-amber-500 text-slate-950"
                            : "bg-emerald-500 text-white"
                      }`}
                    >
                      {currentData.riskLevel}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 space-y-0.5">
                    {currentData.riskRules.map((r, i) => (
                      <p key={i}>• {r}</p>
                    ))}
                  </div>
                  <p className="text-[10px] text-teal-400 pt-1 border-t border-slate-800">
                    {currentData.alertAction}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Highlight Feature Badges (Matching bottom row in reference image) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <WifiOff className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-extrabold text-slate-900">
                Offline Support
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Record offline, sync later via Dexie
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <Search className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-extrabold text-slate-900">
                Voice Query
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                &quot;Sunita&apos;s last visit?&quot; fuzzy lookup
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <Globe2 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-extrabold text-slate-900">
                Multi-Language
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Hindi • Marathi • Kannada • Tamil
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <LayoutDashboard className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-extrabold text-slate-900">
                ANM Dashboard
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Track, monitor, take immediate action
              </p>
            </div>
          </div>
        </div>

        {/* Safety by Design Panel */}
        <div className="bg-gradient-to-r from-teal-900 to-[#0B3B3F] text-white rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-teal-300" />
            <h3 className="text-lg font-extrabold text-white">
              Safety by Design: Non-Negotiable Clinical Safeguards
            </h3>
          </div>
          <p className="text-xs text-teal-100 max-w-3xl leading-relaxed">
            Healthcare AI in community health must prevent hallucination and
            maintain absolute traceability. ASHA Voice Copilot enforces strict
            architectural bounds:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div className="bg-white/10 rounded-2xl p-4 border border-white/10 space-y-2 backdrop-blur-xs">
              <span className="text-xs font-bold text-teal-200 block">
                1. Deterministic Rule Engine
              </span>
              <p className="text-[11px] text-slate-200 leading-relaxed">
                Risk level (Normal, Refer, Urgent) is computed{" "}
                <strong>strictly by pure TypeScript functions</strong>. LLMs
                extract data into structured numbers; they are never allowed to
                evaluate clinical risk.
              </p>
            </div>

            <div className="bg-white/10 rounded-2xl p-4 border border-white/10 space-y-2 backdrop-blur-xs">
              <span className="text-xs font-bold text-teal-200 block">
                2. Explicit Confirmation Gate
              </span>
              <p className="text-[11px] text-slate-200 leading-relaxed">
                No alert is created until the ASHA worker confirms the spoken
                read-back or corrects numbers (&quot;No, 138&quot;). The human
                worker remains in the loop.
              </p>
            </div>

            <div className="bg-white/10 rounded-2xl p-4 border border-white/10 space-y-2 backdrop-blur-xs">
              <span className="text-xs font-bold text-teal-200 block">
                3. Zero Diagnostic Language
              </span>
              <p className="text-[11px] text-slate-200 leading-relaxed">
                The UI never uses words like &quot;diagnosed with&quot;. Copy
                strictly uses &quot;flagged&quot;, &quot;high-risk
                reading&quot;, and &quot;refer&quot;, clearly stating{" "}
                <em>&quot;Flags only. Does not diagnose.&quot;</em>
              </p>
            </div>
          </div>

          <IntegrationStatus />
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500 font-medium">
        <p>A Voice-First Healthcare Solution for a Healthier, Stronger India</p>
      </footer>
    </div>
  );
}

const INTEGRATIONS: {
  name: string;
  status: "Live" | "Demo" | "Planned";
  note: string;
}[] = [
  {
    name: "Gnani Prisma v3.0 speech-to-text",
    status: "Demo",
    note: "Needs GNANI_API_KEY; browser speech or typing otherwise",
  },
  {
    name: "Gnani Timbre v3.0 read-back voice",
    status: "Demo",
    note: "Needs GNANI_API_KEY; Kannada voice Shruthi; live listening review pending",
  },
  {
    name: "Sarvam extraction and ANM questions",
    status: "Live",
    note: "Needs key; built-in rule parsers otherwise",
  },
  {
    name: "Deterministic risk rules",
    status: "Live",
    note: "Always on; AI never sets risk",
  },
  {
    name: "Supabase database and realtime",
    status: "Live",
    note: "When configured; in-memory fictional data otherwise",
  },
  {
    name: "Demo records and identities",
    status: "Demo",
    note: "Fictional seed; no login yet",
  },
  { name: "Telegram alerts to ANM", status: "Live", note: "When the bot is configured and the ANM picks Telegram" },
  { name: "Bhashini speech-to-text", status: "Demo", note: "Optional adapter implemented; credentials and live speech verification pending" },
  { name: "SMS / WhatsApp / IVR", status: "Planned", note: "Not implemented" },
  {
    name: "Wispr Flow, Whisper, Claude",
    status: "Planned",
    note: "Code paths exist but are not part of the demo flow",
  },
];

function IntegrationStatus() {
  const tone = {
    Live: "bg-emerald-50 text-emerald-800 border-emerald-200",
    Demo: "bg-amber-50 text-amber-800 border-amber-200",
    Planned: "bg-slate-100 text-slate-600 border-slate-200",
  } as const;
  return (
    <section className="mt-8 bg-white rounded-2xl border border-slate-200 p-5">
      <h2 className="text-sm font-extrabold text-slate-900 mb-3">
        Integration status
      </h2>
      <ul className="divide-y divide-slate-100 text-xs">
        {INTEGRATIONS.map((i) => (
          <li
            key={i.name}
            className="py-2 flex items-center justify-between gap-3"
          >
            <span>
              <span className="font-bold text-slate-800">{i.name}</span>
              <span className="text-slate-500"> — {i.note}</span>
            </span>
            <span
              className={`px-2 py-0.5 rounded-md border font-bold ${tone[i.status]}`}
            >
              {i.status}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
