"use client";

import React, { useEffect, useState } from "react";
import { Square, Sparkles, RefreshCw, AlertTriangle } from "lucide-react";

interface ListeningScreenProps {
  duration: number;
  waveformValues: number[];
  liveTranscript: string;
  error?: string | null;
  onStop: () => void;
  onRetry?: () => void;
  mockScriptHint?: string;
}

export function ListeningScreen({
  duration,
  waveformValues,
  liveTranscript,
  error,
  onStop,
  onRetry,
  mockScriptHint,
}: ListeningScreenProps) {
  const [displayedText, setDisplayedText] = useState("");

  // In mock mode, if liveTranscript is provided, animate word by word
  useEffect(() => {
    if (!liveTranscript) {
      if (mockScriptHint) {
        // Stream simulated words
        const words = mockScriptHint.split(" ");
        let idx = 0;
        const interval = setInterval(() => {
          if (idx < words.length) {
            setDisplayedText(words.slice(0, idx + 1).join(" "));
            idx++;
          } else {
            clearInterval(interval);
          }
        }, 320);
        return () => clearInterval(interval);
      }
      return;
    }
    setDisplayedText(liveTranscript);
  }, [liveTranscript, mockScriptHint]);

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const s = sec % 60;
    return `${mins}:${s < 10 ? "0" : ""}${s}`;
  };

  return (
    <div className="flex flex-col min-h-[812px] h-full justify-between p-6 bg-gradient-to-b from-[#0B3B3F] to-[#072D30] text-white">
      {/* Top Header */}
      <div className="pt-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-red-500 animate-ping" />
          <span className="text-sm font-bold tracking-wider uppercase text-red-200">
            ऐकत आहे · Listening
          </span>
        </div>
        <div className="bg-black/30 backdrop-blur px-3 py-1 rounded-full text-sm font-mono tabular-nums text-teal-200">
          {formatTimer(duration)}
        </div>
      </div>

      {/* Center Waveform & Live Transcript */}
      <div className="my-auto space-y-8 flex flex-col items-center text-center">
        {/* Animated Audio Waveform Bars */}
        <div className="flex items-center justify-center gap-2 h-20 w-full max-w-xs">
          {waveformValues.map((height, i) => (
            <div
              key={i}
              style={{ height: `${height}%` }}
              className="w-2.5 bg-gradient-to-t from-teal-400 to-teal-100 rounded-full transition-all duration-150 ease-out shadow-sm"
            />
          ))}
        </div>

        {/* Live Transcript Display Box */}
        <div className="w-full bg-white/10 backdrop-blur rounded-3xl p-6 border border-white/15 min-h-[160px] flex flex-col justify-center shadow-inner">
          <span className="text-[11px] font-semibold text-teal-300 uppercase tracking-widest block mb-2">
            थेट प्रतिलेख · Live Transcript
          </span>

          <p className="text-xl font-medium leading-relaxed text-white">
            {displayedText || (
              <span className="text-teal-200/60 italic text-base">
                स्पष्ट आवाजात बोला... (e.g. &quot;सुनिता शिंदे, 7 महिने, BP 135/88, Hb 8.2&quot;)
              </span>
            )}
          </p>
        </div>

        {error && (
          <div className="w-full bg-red-900/60 border border-red-500/50 rounded-2xl p-4 flex items-center gap-3 text-left">
            <AlertTriangle className="w-5 h-5 text-red-300 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-xs font-semibold text-red-100">माइक त्रुटी (Audio Error)</p>
              <p className="text-xs text-red-200">{error}</p>
            </div>
            {onRetry && (
              <button
                onClick={onRetry}
                className="bg-red-700 hover:bg-red-600 px-3 py-1.5 rounded-xl text-xs font-bold text-white"
              >
                पुन्हा प्रयत्न
              </button>
            )}
          </div>
        )}
      </div>

      {/* Big Stop Button (One-Thumb Target) */}
      <div className="pb-8">
        <button
          onClick={onStop}
          className="w-full h-16 bg-red-600 hover:bg-red-500 text-white rounded-3xl font-extrabold text-lg flex items-center justify-center gap-3 shadow-xl shadow-red-900/40 active:scale-95 transition-all"
        >
          <Square className="w-6 h-6 fill-current" />
          <span>थांबवा आणि नोंद करा (Done Speaking)</span>
        </button>
      </div>
    </div>
  );
}

interface ProcessingScreenProps {
  stepText?: string;
}

export function ProcessingScreen({ stepText = "माहिती समजून घेत आहे..." }: ProcessingScreenProps) {
  return (
    <div className="flex flex-col min-h-[812px] h-full items-center justify-center p-6 bg-page-bg text-center">
      <div className="relative mb-6">
        <div className="w-24 h-24 rounded-full bg-teal-100 flex items-center justify-center animate-spin">
          <RefreshCw className="w-10 h-10 text-teal-700" />
        </div>
        <div className="absolute inset-0 flex items-center justify-center">
          <Sparkles className="w-6 h-6 text-teal-800 animate-pulse" />
        </div>
      </div>

      <h2 className="text-2xl font-bold text-teal-900 mb-2">
        {stepText}
      </h2>
      <p className="text-sm text-gray-500 max-w-xs">
        Extracting clinical entities and computing high-risk checks...
      </p>

      <div className="mt-8 flex gap-2">
        <span className="w-2.5 h-2.5 rounded-full bg-teal-600 animate-bounce [animation-delay:-0.3s]" />
        <span className="w-2.5 h-2.5 rounded-full bg-teal-600 animate-bounce [animation-delay:-0.15s]" />
        <span className="w-2.5 h-2.5 rounded-full bg-teal-600 animate-bounce" />
      </div>
    </div>
  );
}
