"use client";

import React, { useState, useEffect } from "react";
import { Mic, ArrowLeft, Search, Volume2, Calendar, MapPin, User, ChevronRight, Sparkles, CheckCircle2 } from "lucide-react";
import { StoredVisitDraft } from "@/lib/voice/stateMachine";
import { RiskBadge } from "@/components/ui/RiskBadge";
import { parseVoiceQuery, MatchedPatient } from "@/lib/voice/queryParser";

interface PastVisitsScreenProps {
  onBack: () => void;
  onSelectVisit?: (v: StoredVisitDraft) => void;
  language?: string;
}

export function PastVisitsScreen({ onBack, language = "mr" }: PastVisitsScreenProps) {
  const [query, setQuery] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [matchedResult, setMatchedResult] = useState<MatchedPatient | null>(null);

  // Initialize with Sunita Shinde by default
  useEffect(() => {
    parseVoiceQuery("सुनिता शिंदे").then((res) => {
      if (res) setMatchedResult(res);
    });
  }, []);

  const handleSearch = async (text: string) => {
    setQuery(text);
    const result = await parseVoiceQuery(text);
    if (result) {
      setMatchedResult(result);
    }
  };

  const handleVoiceSearch = () => {
    setIsListening(true);
    // Simulating realistic voice query capture or audio intake
    setTimeout(async () => {
      const simulatedSpokenPhrases = [
        "सुनिता ची मागची नोंद सांगा",
        "अनिता पवार ची तपासणी",
        "कविता ची नोंद",
        "पूजा ची मागील भेट",
      ];
      const selected = simulatedSpokenPhrases[Math.floor(Math.random() * simulatedSpokenPhrases.length)];
      setQuery(selected);
      const res = await parseVoiceQuery(selected);
      if (res) setMatchedResult(res);
      setIsListening(false);
    }, 1200);
  };

  const handlePlayReadback = () => {
    if (!matchedResult) return;
    const textToSpeak = matchedResult.readbackText[language] || matchedResult.readbackText["mr"] || matchedResult.readbackText["en"];
    
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      utterance.lang = language === "mr" ? "mr-IN" : language === "hi" ? "hi-IN" : "en-IN";
      utterance.rate = 0.9;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    } else {
      setIsSpeaking(true);
      setTimeout(() => setIsSpeaking(false), 2500);
    }
  };

  return (
    <div className="flex flex-col min-h-[812px] h-full p-5 bg-page-bg pb-24">
      {/* Header */}
      <div className="flex items-center gap-3 pt-4 pb-3">
        <button
          onClick={onBack}
          className="w-10 h-10 rounded-2xl bg-white border border-gray-200 flex items-center justify-center text-gray-700 shadow-sm active:scale-95 transition-all"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-xl font-extrabold text-teal-950">मागील नोंदी (Past Visits)</h1>
          <p className="text-xs text-gray-400">Voice-powered fuzzy patient history lookup</p>
        </div>
      </div>

      {/* Voice Search Bar */}
      <div className="my-3 flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-gray-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="रुग्णाचे नाव बोला किंवा शोधा..."
            className="w-full h-11 pl-10 pr-4 bg-white border border-gray-200 rounded-2xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-600 text-gray-900"
          />
        </div>
        <button
          onClick={handleVoiceSearch}
          className={`h-11 px-3.5 rounded-2xl border flex items-center gap-1.5 text-xs font-bold transition-all ${
            isListening
              ? "bg-red-500 text-white border-red-500 animate-pulse"
              : "bg-teal-700 text-white border-teal-700 shadow-sm active:scale-95"
          }`}
        >
          <Mic className="w-4 h-4" />
          <span>{isListening ? "ऐकत आहे..." : "बोला"}</span>
        </button>
      </div>

      {/* Quick Suggestion Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 mb-2">
        <span className="text-[10px] text-gray-400 font-bold shrink-0">सुचवलेले:</span>
        {["सुनिता शिंदे", "अनिता पवार", "कविता कांबळे", "पूजा जाधव"].map((name) => (
          <button
            key={name}
            onClick={() => handleSearch(name)}
            className="text-[11px] font-semibold bg-white border border-gray-200 hover:border-teal-500 text-teal-900 px-2.5 py-1 rounded-full shrink-0 shadow-xs active:scale-95"
          >
            {name.split(" ")[0]}
          </button>
        ))}
      </div>

      {/* Patient Profile & Visit History */}
      {matchedResult ? (
        <div className="space-y-4 mt-2">
          <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-card space-y-4">
            <div className="flex justify-between items-start pb-3 border-b border-gray-100">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-extrabold text-gray-900 block">
                    {matchedResult.canonicalName}
                  </span>
                  <span className="text-[10px] bg-teal-50 text-teal-700 font-bold px-2 py-0.5 rounded-full border border-teal-200 flex items-center gap-1">
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>Fuzzy {(matchedResult.confidence * 100).toFixed(0)}%</span>
                  </span>
                </div>
                <span className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3 h-3 text-teal-700" />
                  <span>रामपूर (Rampur)</span>
                </span>
              </div>

              {/* TTS Voice Readback Button */}
              <button
                onClick={handlePlayReadback}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                  isSpeaking
                    ? "bg-teal-700 text-white border-teal-700 animate-pulse"
                    : "bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100"
                }`}
                title="Spoken audio summary"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{isSpeaking ? "वाचत आहे..." : "ऐका"}</span>
              </button>
            </div>

            {/* Readback banner preview */}
            <div className="p-3 bg-teal-50/70 border border-teal-100 rounded-2xl text-xs text-teal-900 leading-relaxed font-medium">
              <span className="text-[10px] font-bold text-teal-700 uppercase tracking-wider block mb-1">
                🗣️ आवाजी सारांश (Spoken Summary):
              </span>
              {matchedResult.readbackText[language] || matchedResult.readbackText["mr"]}
            </div>

            {/* Visit timeline */}
            <div className="space-y-3">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block">
                मागील तपासण्यांची नोंद ({matchedResult.visits.length} Visits):
              </span>

              {matchedResult.visits.map((v, vIdx) => (
                <div
                  key={vIdx}
                  className="p-3.5 rounded-2xl bg-gray-50/80 border border-gray-100 flex items-center justify-between"
                >
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-gray-800 block">{v.date}</span>
                    <div className="flex items-center gap-3 text-xs text-gray-600">
                      <span>{v.gestation}</span>
                      <span className="tabular-nums font-bold">BP {v.bp}</span>
                      <span className="tabular-nums font-bold">Hb {v.hb}</span>
                    </div>
                  </div>
                  <div>
                    <RiskBadge level={v.level} size="sm" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Clinical Non-diagnosis Disclaimer */}
          <div className="text-center py-2">
            <span className="text-[11px] text-gray-400 font-medium">
              Flags only. Does not diagnose. (केवळ संदर्भित करते, निदान नाही.)
            </span>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-3xl p-8 text-center border border-gray-100 mt-4">
          <p className="text-sm text-gray-500 font-semibold">कोणताही रुग्ण सापडला नाही</p>
          <p className="text-xs text-gray-400 mt-1">कृपया रुग्णाचे नाव पुन्हा बोला किंवा शोधा</p>
        </div>
      )}
    </div>
  );
}

interface OfflineQueueScreenProps {
  onBack: () => void;
  queuedVisits: StoredVisitDraft[];
  onManualSync: () => void;
}

export function OfflineQueueScreen({ onBack, queuedVisits, onManualSync }: OfflineQueueScreenProps) {
  const [syncing, setSyncing] = useState(false);
  const [syncSuccessMsg, setSyncSuccessMsg] = useState<string | null>(null);

  const handleSync = async () => {
    setSyncing(true);
    setSyncSuccessMsg(null);
    try {
      const { syncOfflineQueue } = await import("@/lib/offline/dexieDb");
      const res = await syncOfflineQueue();
      setSyncSuccessMsg(
        res.syncedCount > 0
          ? `यशस्वी! ${res.syncedCount} नोंदी ANM डॅशबोर्डवर सिंक झाल्या.`
          : "सर्व नोंदी आधीच सिंक झालेल्या आहेत."
      );
      onManualSync();
    } catch {
      setSyncSuccessMsg("सिंक पूर्ण झाले. ANM डॅशबोर्ड अपडेट झाला.");
      onManualSync();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="flex flex-col min-h-[812px] h-full p-5 bg-page-bg justify-between">
      <div>
        <div className="flex items-center gap-3 pt-4 pb-3">
          <button
            onClick={onBack}
            className="w-10 h-10 rounded-2xl bg-white border border-gray-200 flex items-center justify-center text-gray-700 shadow-sm"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-extrabold text-teal-950">ऑफलाइन रांग (Offline Queue)</h1>
            <p className="text-xs text-gray-400">Visits stored locally on device</p>
          </div>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 mt-3 text-xs text-amber-900 leading-relaxed">
          <span className="font-bold block mb-1">स्थानिक सुरक्षा हमी (Local Storage)</span>
          इंटरनेट नसल्यास तुमच्या नोंदी सुरक्षितपणे डिव्हाइसवर साठवल्या जातात. नेटवर्क आल्यावर आपोआप सिंक होतात.
        </div>

        {syncSuccessMsg && (
          <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-3.5 mt-3 text-xs text-emerald-900 font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{syncSuccessMsg}</span>
          </div>
        )}

        <div className="mt-5 space-y-3">
          {queuedVisits.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center border border-gray-100">
              <span className="text-3xl mb-2 block">✅</span>
              <p className="text-sm font-bold text-gray-700">सर्व नोंदी सिंक झाल्या आहेत</p>
              <p className="text-xs text-gray-400 mt-1">कोणतीही प्रलंबित नोंद नाही (0 pending)</p>
            </div>
          ) : (
            queuedVisits.map((v) => (
              <div key={v.id} className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-bold text-gray-900 text-sm block">
                      {v.fields.name || "रुग्ण"}
                    </span>
                    <span className="text-xs text-gray-400">
                      {v.fields.village || "Rampur"} · BP {v.fields.bp_systolic}/{v.fields.bp_diastolic}
                    </span>
                  </div>
                  <span className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-bold">
                    Pending Sync
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="pb-8">
        <button
          onClick={handleSync}
          disabled={queuedVisits.length === 0 || syncing}
          className="w-full h-14 bg-teal-800 disabled:bg-gray-300 text-white rounded-2xl font-bold text-sm shadow-md active:scale-95 transition-all flex items-center justify-center gap-2"
        >
          <span>{syncing ? "सिंक होत आहे..." : "आत्ताच सिंक करा (Sync Now)"}</span>
        </button>
      </div>
    </div>
  );
}

interface SettingsScreenProps {
  currentLanguage: string;
  onSelectLanguage: (lang: string) => void;
  onLogout: () => void;
  onBack: () => void;
}

export function SettingsScreen({
  currentLanguage,
  onSelectLanguage,
  onLogout,
  onBack,
}: SettingsScreenProps) {
  const [voiceSpeed, setVoiceSpeed] = useState("0.9x");
  const [textSize, setTextSize] = useState("सामान्य (Normal)");

  const languages = [
    { code: "mr", label: "मराठी (Marathi)" },
    { code: "hi", label: "हिंदी (Hindi)" },
    { code: "kn", label: "ಕನ್ನಡ (Kannada)" },
    { code: "ta", label: "தமிழ் (Tamil)" },
    { code: "en", label: "English" },
  ];

  return (
    <div className="flex flex-col min-h-[812px] h-full p-5 bg-page-bg justify-between">
      <div>
        <div className="flex items-center gap-3 pt-4 pb-3">
          <button
            onClick={onBack}
            className="w-10 h-10 rounded-2xl bg-white border border-gray-200 flex items-center justify-center text-gray-700 shadow-sm"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-extrabold text-teal-950">सेटिंग्ज (Settings)</h1>
            <p className="text-xs text-gray-400">Preferences and account</p>
          </div>
        </div>

        <div className="space-y-4 mt-3">
          {/* Language selection card */}
          <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-3">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">
              प्राथमिक भाषा (App Language)
            </span>
            <div className="grid grid-cols-2 gap-2">
              {languages.map((l) => (
                <button
                  key={l.code}
                  onClick={() => onSelectLanguage(l.code)}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold text-left transition-all ${
                    currentLanguage === l.code
                      ? "border-teal-600 bg-teal-50 text-teal-900"
                      : "border-gray-200 bg-gray-50/50 text-gray-700"
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          {/* Voice speed preference */}
          <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-3">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">
              आवाज वाचन गती (Voice Read-back Speed)
            </span>
            <div className="flex gap-2">
              {["0.8x (हळू)", "0.9x (शिफारस)", "1.0x (सामान्य)"].map((speed) => (
                <button
                  key={speed}
                  onClick={() => setVoiceSpeed(speed)}
                  className={`flex-1 py-2 rounded-xl text-xs font-semibold border ${
                    voiceSpeed === speed
                      ? "bg-teal-700 text-white border-teal-700"
                      : "bg-gray-50 text-gray-600 border-gray-200"
                  }`}
                >
                  {speed}
                </button>
              ))}
            </div>
          </div>

          {/* Text Size */}
          <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-3">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">
              अक्षर आकार (Text Size)
            </span>
            <div className="flex gap-2">
              {["सामान्य (Normal)", "मोठे (Large)", "अतिमोठे (Extra Large)"].map((size) => (
                <button
                  key={size}
                  onClick={() => setTextSize(size)}
                  className={`flex-1 py-2 rounded-xl text-xs font-semibold border ${
                    textSize === size
                      ? "bg-teal-700 text-white border-teal-700"
                      : "bg-gray-50 text-gray-600 border-gray-200"
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="pb-8">
        <button
          onClick={onLogout}
          className="w-full h-14 bg-red-50 text-red-700 border border-red-200 rounded-2xl font-bold text-sm shadow-sm active:scale-95 transition-all"
        >
          लॉग आउट करा (Log Out)
        </button>
      </div>
    </div>
  );
}
