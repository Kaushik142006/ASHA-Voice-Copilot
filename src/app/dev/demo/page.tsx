"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  Play,
  RotateCcw,
  BellRing,
  Wifi,
  WifiOff,
  Mic,
  Volume2,
  FileText,
  Layers,
  Sparkles,
  Smartphone,
  Monitor,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ExternalLink,
} from "lucide-react";

type ScenarioId = "sunita" | "anita" | "kavita" | "pooja";

export default function DemoStudioPage() {
  const [scenario, setScenario] = useState<ScenarioId>("sunita");
  const [language, setLanguage] = useState<string>("mr");
  const [isOffline, setIsOffline] = useState<boolean>(false);
  const [audioSource, setAudioSource] = useState<"live" | "fixture">("fixture");
  const [isScriptRunning, setIsScriptRunning] = useState<boolean>(false);
  const [scriptStep, setScriptStep] = useState<number>(0);
  const [scriptMessage, setScriptMessage] = useState<string | null>(null);
  const [urgentSimLoading, setUrgentSimLoading] = useState<boolean>(false);
  const [resetLoading, setResetLoading] = useState<boolean>(false);

  const ashaIframeRef = useRef<HTMLIFrameElement>(null);
  const anmIframeRef = useRef<HTMLIFrameElement>(null);

  // Scripted Demo Auto-Run Sequence
  useEffect(() => {
    let timer: NodeJS.Timeout;

    if (isScriptRunning) {
      if (scriptStep === 0) {
        setScriptMessage("Act 1: Setting up Marathi checkup for Sunita Shinde (Gestational Anemia)...");
        setScenario("sunita");
        setLanguage("mr");
        timer = setTimeout(() => setScriptStep(1), 2500);
      } else if (scriptStep === 1) {
        setScriptMessage("Act 1: ASHA speaks home visit: 'सुनिता शिंदे, रामपूर, सात महिने, BP 135/88, Hb 8.2'...");
        timer = setTimeout(() => setScriptStep(2), 3000);
      } else if (scriptStep === 2) {
        setScriptMessage("Act 1: Speech extracted into structured record. Audio Read-Back begins...");
        timer = setTimeout(() => setScriptStep(3), 3000);
      } else if (scriptStep === 3) {
        setScriptMessage("Act 1b: Voice correction triggered: 'नाही, बीपी 138 आहे' (Updating systolic to 138)...");
        timer = setTimeout(() => setScriptStep(4), 3000);
      } else if (scriptStep === 4) {
        setScriptMessage("Act 1c: Confirmed! Deterministic Risk Engine flags Refer (Hb 8.2 < 11.0). Local referral advice shown.");
        timer = setTimeout(() => setScriptStep(5), 3500);
      } else if (scriptStep === 5) {
        setScriptMessage("Act 2: Urgent emergency! Recording Anita Pawar (BP 152/104 + severe headache)...");
        setScenario("anita");
        timer = setTimeout(() => setScriptStep(6), 3000);
      } else if (scriptStep === 6) {
        setScriptMessage("Act 3: Urgent alert created! Real-time WebSocket dispatching to ANM Savita's dashboard...");
        handleSimulateUrgentAlert();
        timer = setTimeout(() => setScriptStep(7), 3500);
      } else if (scriptStep === 7) {
        setScriptMessage("Complete: ANM Dashboard received live toast alert and highlighted Kavalur map pin!");
        setIsScriptRunning(false);
      }
    }

    return () => clearTimeout(timer);
  }, [isScriptRunning, scriptStep]);

  // Trigger Urgent alert via API directly to test real-time pipeline
  const handleSimulateUrgentAlert = async () => {
    setUrgentSimLoading(true);
    try {
      const clientId = `urgent-sim-${Date.now()}`;
      await fetch("/api/visits/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: clientId,
          beneficiary_name: "Anita Pawar",
          village_name: "Rampur",
          language: "mr",
          raw_transcript: "अनिता पवार, आठ महिने गर्भवती, ब्लड प्रेशर 154/104, तीव्र डोकेदुखी",
          structured: {
            name: "Anita Pawar",
            village: "Rampur",
            gestation_months: 8,
            bp_systolic: 154,
            bp_diastolic: 104,
            hemoglobin: 9.2,
            symptoms: ["severe_headache"],
          },
          field_confidence: {},
          confirmed_at: new Date().toISOString(),
        }),
      });

      // Reload ANM iframe if available
      if (anmIframeRef.current) {
        anmIframeRef.current.src = anmIframeRef.current.src;
      }
    } catch (e) {
      console.error("Failed to simulate urgent alert", e);
    } finally {
      setUrgentSimLoading(false);
    }
  };

  // Reset all state to clean initial database
  const handleResetData = async () => {
    setResetLoading(true);
    setIsScriptRunning(false);
    setScriptStep(0);
    setScriptMessage(null);
    try {
      await fetch("/api/dev/reset", { method: "POST" });
      if (ashaIframeRef.current) {
        ashaIframeRef.current.src = "/asha";
      }
      if (anmIframeRef.current) {
        anmIframeRef.current.src = "/anm/dashboard";
      }
    } catch (e) {
      console.error("Reset failed", e);
    } finally {
      setResetLoading(false);
    }
  };

  const handleStartScriptedRun = () => {
    setScriptStep(0);
    setIsScriptRunning(true);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none">
      {/* Top Demo Studio Control Strip */}
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-3.5 z-20">
        <div className="flex flex-col xl:flex-row items-center justify-between gap-4">
          {/* Title & Badge */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#0B3B3F] to-[#0F766E] flex items-center justify-center font-bold text-white shadow-md">
              <Layers className="w-5 h-5 text-teal-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold text-white tracking-tight">
                  ASHA Voice Copilot
                </h1>
                <span className="text-[10px] bg-teal-500/20 text-teal-300 border border-teal-500/30 px-2 py-0.5 rounded-full font-bold">
                  Demo Studio
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Split-screen live testbed: ASHA Mobile & ANM Realtime Dashboard
              </p>
            </div>
          </div>

          {/* Scenario & Config Selectors */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* Scenario Picker */}
            <div className="flex items-center bg-slate-800/80 rounded-xl p-1 border border-slate-700/80">
              <span className="text-[10px] text-slate-400 font-bold px-2">Scenario:</span>
              <select
                value={scenario}
                onChange={(e) => setScenario(e.target.value as ScenarioId)}
                className="bg-slate-900 text-teal-300 font-semibold rounded-lg px-2.5 py-1 text-xs border border-slate-700 focus:outline-none"
              >
                <option value="sunita">Sunita (Marathi - Anemia Refer)</option>
                <option value="anita">Anita (Marathi - Pre-eclampsia Urgent)</option>
                <option value="kavita">Kavita (Marathi - Normal)</option>
                <option value="pooja">Pooja (Hindi - Normal)</option>
              </select>
            </div>

            {/* Language Selector */}
            <div className="flex items-center bg-slate-800/80 rounded-xl p-1 border border-slate-700/80">
              <span className="text-[10px] text-slate-400 font-bold px-2">Lang:</span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="bg-slate-900 text-slate-200 font-semibold rounded-lg px-2.5 py-1 text-xs border border-slate-700 focus:outline-none"
              >
                <option value="mr">मराठी (Marathi)</option>
                <option value="hi">हिंदी (Hindi)</option>
                <option value="kn">ಕನ್ನಡ (Kannada)</option>
                <option value="ta">தமிழ் (Tamil)</option>
                <option value="en">English</option>
              </select>
            </div>

            {/* Audio Mode Toggle */}
            <button
              onClick={() => setAudioSource(audioSource === "live" ? "fixture" : "live")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                audioSource === "fixture"
                  ? "bg-teal-900/40 text-teal-300 border-teal-500/50"
                  : "bg-slate-800 text-slate-300 border-slate-700"
              }`}
              title="Toggle audio intake fixture vs real microphone"
            >
              {audioSource === "fixture" ? (
                <>
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Audio Fixtures</span>
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5 text-red-400" />
                  <span>Live Mic</span>
                </>
              )}
            </button>

            {/* Offline Simulator Switch */}
            <button
              onClick={() => setIsOffline(!isOffline)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                isOffline
                  ? "bg-amber-900/40 text-amber-300 border-amber-500/50"
                  : "bg-slate-800 text-slate-300 border-slate-700"
              }`}
              title="Toggle simulated network disconnection"
            >
              {isOffline ? (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                  <span>Offline Mode</span>
                </>
              ) : (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Online</span>
                </>
              )}
            </button>
          </div>

          {/* Action Triggers */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Play Scripted Run */}
            <button
              onClick={handleStartScriptedRun}
              disabled={isScriptRunning}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-sm transition-all ${
                isScriptRunning
                  ? "bg-teal-600 text-white animate-pulse"
                  : "bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-500 hover:to-teal-600 text-white"
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>{isScriptRunning ? "Script Running..." : "Play Scripted Run (3m)"}</span>
            </button>

            {/* Simulate Urgent Alert Button */}
            <button
              onClick={handleSimulateUrgentAlert}
              disabled={urgentSimLoading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600/30 hover:bg-rose-600/50 text-rose-300 border border-rose-500/40 transition-all"
              title="Dispatches an urgent alert directly to test realtime alerts"
            >
              <BellRing className="w-3.5 h-3.5 text-rose-400" />
              <span>{urgentSimLoading ? "Sending..." : "Simulate Urgent Alert"}</span>
            </button>

            {/* Reset All Data */}
            <button
              onClick={handleResetData}
              disabled={resetLoading}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-all"
              title="Reset mock database to clean seed state"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>

            <Link href="/dev/recordings" className="px-3 py-2 text-xs font-semibold text-teal-200 underline">Record demo audio</Link>
            {/* Architecture Link */}
            <Link
              href="/architecture"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-teal-400 border border-slate-700 transition-all"
            >
              <span>Architecture</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Scripted Run Status Strip */}
        {scriptMessage && (
          <div className="mt-3 px-4 py-2 bg-teal-950/80 border border-teal-500/40 rounded-xl flex items-center justify-between text-xs text-teal-200">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-400 animate-spin" />
              <span className="font-semibold">{scriptMessage}</span>
            </div>
            <span className="text-[10px] text-teal-400 uppercase tracking-wider font-bold">
              Script Step {scriptStep} / 7
            </span>
          </div>
        )}
      </header>

      {/* Main Split-Screen Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 items-start overflow-hidden">
        {/* Left Side: ASHA Mobile Viewport (390px phone frame) */}
        <div className="lg:col-span-4 xl:col-span-4 flex flex-col items-center">
          <div className="w-full max-w-[390px] flex items-center justify-between pb-2 text-xs font-bold text-slate-400">
            <span className="flex items-center gap-1.5 text-teal-400">
              <Smartphone className="w-4 h-4" />
              <span>ASHA Worker App (Mobile)</span>
            </span>
            <Link
              href="/asha"
              target="_blank"
              className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1"
            >
              <span>Open tab</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>

          {/* Phone Mockup Frame */}
          <div className="w-[390px] h-[780px] bg-slate-900 rounded-[3rem] p-3 shadow-2xl border-4 border-slate-800 relative flex flex-col overflow-hidden">
            {/* Phone Speaker Notch */}
            <div className="absolute top-4 left-1/2 -translate-x-1/2 w-28 h-4 bg-slate-950 rounded-full z-30 flex items-center justify-center">
              <div className="w-3 h-3 rounded-full bg-slate-900 mr-2" />
              <div className="w-10 h-1 bg-slate-800 rounded-full" />
            </div>

            {/* Embedded ASHA Application iframe */}
            <div className="w-full h-full rounded-[2.5rem] overflow-hidden bg-white z-10">
              <iframe
                ref={ashaIframeRef}
                src="/asha"
                title="ASHA Mobile Copilot"
                className="w-full h-full border-0"
              />
            </div>
          </div>
        </div>

        {/* Right Side: ANM Supervising Realtime Dashboard */}
        <div className="lg:col-span-8 xl:col-span-8 flex flex-col h-[820px]">
          <div className="flex items-center justify-between pb-2 text-xs font-bold text-slate-400">
            <span className="flex items-center gap-1.5 text-emerald-400">
              <Monitor className="w-4 h-4" />
              <span>ANM Supervising Dashboard (Real-time Realworld View)</span>
            </span>
            <div className="flex items-center gap-3">
              <span className="text-[11px] text-slate-400">
                Auto-syncs via WebSocket &bull; Primary Health Centre, Kavalur
              </span>
              <Link
                href="/anm/dashboard"
                target="_blank"
                className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1"
              >
                <span>Fullscreen</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>

          {/* Desktop Monitor Frame */}
          <div className="w-full flex-1 bg-slate-900 rounded-2xl p-2 shadow-2xl border border-slate-800 overflow-hidden flex flex-col">
            <div className="w-full h-full rounded-xl overflow-hidden bg-white">
              <iframe
                ref={anmIframeRef}
                src="/anm/dashboard"
                title="ANM Supervising Dashboard"
                className="w-full h-full border-0"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
