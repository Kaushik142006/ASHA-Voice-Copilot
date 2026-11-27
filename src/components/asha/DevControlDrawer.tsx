"use client";

import React, { useState } from "react";
import { Sliders, X, Check, Globe, Mic, Cpu, Wifi, WifiOff } from "lucide-react";

interface DevControlDrawerProps {
  scenario: "sunita" | "anita" | "kavita" | "pooja" | "generic";
  language: string;
  sttProvider: "mock" | "wispr" | "sarvam" | "whisper";
  llmProvider: "mock" | "claude";
  isOffline: boolean;
  simulateMicFailure: boolean;
  onSelectScenario: (s: "sunita" | "anita" | "kavita" | "pooja" | "generic") => void;
  onSelectLanguage: (l: string) => void;
  onSelectSttProvider: (p: "mock" | "wispr" | "sarvam" | "whisper") => void;
  onSelectLlmProvider: (p: "mock" | "claude") => void;
  onToggleOffline: (val: boolean) => void;
  onToggleMicFailure: (val: boolean) => void;
}

export function DevControlDrawer({
  scenario,
  language,
  sttProvider,
  llmProvider,
  isOffline,
  simulateMicFailure,
  onSelectScenario,
  onSelectLanguage,
  onSelectSttProvider,
  onSelectLlmProvider,
  onToggleOffline,
  onToggleMicFailure,
}: DevControlDrawerProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {/* Floating Trigger Pill */}
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-3 right-3 z-40 bg-teal-900/90 hover:bg-teal-900 text-teal-200 border border-teal-700/80 rounded-full px-3 py-1.5 text-[11px] font-bold shadow-xl backdrop-blur flex items-center gap-1.5 active:scale-95 transition-all"
      >
        <Sliders className="w-3.5 h-3.5" />
        <span>Dev Controls</span>
      </button>

      {/* Drawer Overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end">
          <div className="bg-white w-full max-w-xs h-full p-5 overflow-y-auto shadow-2xl space-y-5 animate-in slide-in-from-right duration-200">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div>
                <h3 className="font-extrabold text-teal-950 text-base">Dev Control Panel</h3>
                <span className="text-[11px] text-gray-400">Pipeline & Scenario Injector</span>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 1. Pick Test Scenario */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-gray-700 block uppercase tracking-wider">
                1. Test Patient Scenario
              </span>
              <div className="space-y-1.5">
                {[
                  { id: "sunita", label: "Sunita (Refer - BP 135/88, Hb 8.2)", risk: "Refer" },
                  { id: "anita", label: "Anita (Urgent - BP 152/104, Headache)", risk: "Urgent" },
                  { id: "kavita", label: "Kavita (Normal - BP 118/76, Hb 11.2)", risk: "Normal" },
                  { id: "pooja", label: "Pooja (Urgent - Hb 6.4 Critical)", risk: "Urgent" },
                ].map((s) => (
                  <button
                    key={s.id}
                    onClick={() => onSelectScenario(s.id as "sunita" | "anita" | "kavita" | "pooja")}
                    className={`w-full p-2.5 rounded-xl border text-left text-xs font-semibold flex items-center justify-between transition-all ${
                      scenario === s.id
                        ? "bg-teal-50 border-teal-600 text-teal-900 shadow-xs"
                        : "bg-gray-50/60 border-gray-200 text-gray-600"
                    }`}
                  >
                    <span>{s.label}</span>
                    {scenario === s.id && <Check className="w-3.5 h-3.5 text-teal-700" />}
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Pick Language */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-gray-700 block uppercase tracking-wider">
                2. Test Language
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { code: "mr", label: "Marathi (मरा)" },
                  { code: "hi", label: "Hindi (हिं)" },
                  { code: "kn", label: "Kannada (ಕನ್ನ)" },
                  { code: "ta", label: "Tamil (தமி)" },
                  { code: "en", label: "English" },
                ].map((l) => (
                  <button
                    key={l.code}
                    onClick={() => onSelectLanguage(l.code)}
                    className={`p-2 rounded-xl border text-center text-xs font-bold transition-all ${
                      language === l.code
                        ? "bg-teal-700 text-white border-teal-700"
                        : "bg-gray-50 border-gray-200 text-gray-700"
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. STT Provider switch */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                  3. STT Provider
                </span>
                <span className="text-[10px] text-teal-700 font-bold bg-teal-50 px-2 py-0.5 rounded-full">
                  Zero-key fallback active
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: "mock", label: "Mock (Deterministic)" },
                  { id: "wispr", label: "Wispr Flow (API)" },
                  { id: "sarvam", label: "Sarvam AI (API)" },
                  { id: "whisper", label: "Whisper (API)" },
                ].map((p) => (
                  <button
                    key={p.id}
                    onClick={() => onSelectSttProvider(p.id as "mock" | "wispr" | "sarvam" | "whisper")}
                    className={`p-2 rounded-xl border text-left text-xs font-bold transition-all ${
                      sttProvider === p.id
                        ? "bg-teal-700 text-white border-teal-700"
                        : "bg-gray-50 border-gray-200 text-gray-700"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 4. LLM Provider switch */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-gray-700 block uppercase tracking-wider">
                4. LLM Provider (Extraction)
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: "mock", label: "Mock Extractor" },
                  { id: "claude", label: "Claude 3.5 Sonnet" },
                ].map((p) => (
                  <button
                    key={p.id}
                    onClick={() => onSelectLlmProvider(p.id as "mock" | "claude")}
                    className={`p-2 rounded-xl border text-center text-xs font-bold transition-all ${
                      llmProvider === p.id
                        ? "bg-teal-700 text-white border-teal-700"
                        : "bg-gray-50 border-gray-200 text-gray-700"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 5. Toggles: Offline & Mic failure */}
            <div className="space-y-2 pt-2 border-t border-gray-100">
              <span className="text-xs font-bold text-gray-700 block uppercase tracking-wider">
                5. Simulated Errors & Offline
              </span>

              <button
                onClick={() => onToggleOffline(!isOffline)}
                className={`w-full p-2.5 rounded-xl border flex items-center justify-between text-xs font-bold transition-all ${
                  isOffline
                    ? "bg-amber-100 border-amber-400 text-amber-900"
                    : "bg-gray-50 border-gray-200 text-gray-700"
                }`}
              >
                <div className="flex items-center gap-2">
                  {isOffline ? <WifiOff className="w-4 h-4 text-amber-700" /> : <Wifi className="w-4 h-4 text-gray-500" />}
                  <span>Simulate Offline Mode</span>
                </div>
                <span>{isOffline ? "ON" : "OFF"}</span>
              </button>

              <button
                onClick={() => onToggleMicFailure(!simulateMicFailure)}
                className={`w-full p-2.5 rounded-xl border flex items-center justify-between text-xs font-bold transition-all ${
                  simulateMicFailure
                    ? "bg-red-100 border-red-400 text-red-900"
                    : "bg-gray-50 border-gray-200 text-gray-700"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Mic className="w-4 h-4 text-red-600" />
                  <span>Simulate Mic Permission Denied</span>
                </div>
                <span>{simulateMicFailure ? "TRIGGERED" : "OFF"}</span>
              </button>
            </div>

            <div className="pt-3">
              <a
                href="/dev/lab"
                className="w-full h-11 bg-teal-900 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
              >
                <span>Open /dev/lab Voice Testbench →</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
