"use client";

import React from "react";
import { Mic, Search, ChevronRight, Clock, MapPin, User, AlertCircle } from "lucide-react";
import { SyncPill } from "@/components/ui/SyncPill";
import { RiskBadge } from "@/components/ui/RiskBadge";
import { StoredVisitDraft } from "@/lib/voice/stateMachine";

interface HomeScreenProps {
  userName?: string;
  language: string;
  isOffline: boolean;
  pendingSyncCount: number;
  recentVisits: StoredVisitDraft[];
  onStartRecord: () => void;
  onOpenVoiceSearch: () => void;
  onSelectVisit: (v: StoredVisitDraft) => void;
  onChangeLanguage: (lang: string) => void;
}

export function HomeScreen({
  userName = "रुपाली पाटील (Rupali Patil)",
  language,
  isOffline,
  pendingSyncCount,
  recentVisits,
  onStartRecord,
  onOpenVoiceSearch,
  onSelectVisit,
  onChangeLanguage,
}: HomeScreenProps) {
  const langLabels: Record<string, string> = {
    mr: "मराठी",
    hi: "हिंदी",
    kn: "ಕನ್ನಡ",
    ta: "தமிழ்",
    en: "English",
  };

  return (
    <div className="flex flex-col min-h-[812px] h-full pb-20 bg-page-bg">
      {/* Top Header Card */}
      <div className="bg-gradient-to-r from-[#0B3B3F] to-[#0F766E] text-white px-5 pt-7 pb-6 rounded-b-[2rem] shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const nextLang =
                  language === "mr"
                    ? "hi"
                    : language === "hi"
                    ? "kn"
                    : language === "kn"
                    ? "ta"
                    : language === "ta"
                    ? "en"
                    : "mr";
                onChangeLanguage(nextLang);
              }}
              className="bg-white/15 hover:bg-white/20 active:scale-95 text-xs px-3 py-1.5 rounded-full font-bold flex items-center gap-1.5 backdrop-blur transition-all"
            >
              <span>🌐</span>
              <span>{langLabels[language] || "मराठी"}</span>
            </button>
          </div>

          <SyncPill
            status={isOffline ? "offline" : "online"}
            lastSync="2 min ago"
            pendingCount={pendingSyncCount}
          />
        </div>

        {/* Offline Warning Banner */}
        {isOffline && (
          <div className="mb-4 bg-amber-500/20 border border-amber-300/40 rounded-2xl p-2.5 flex items-center gap-2.5 backdrop-blur-sm text-amber-100 text-xs">
            <span className="text-base">📴</span>
            <div>
              <span className="font-bold block text-white">ऑफलाइन मोड (Offline Mode)</span>
              <span>Saved on phone. ANM will be alerted when you&apos;re online.</span>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-extrabold text-white leading-tight">
              नमस्ते, {userName.split(" ")[0]}
            </h1>
            <p className="text-xs text-teal-200 mt-0.5 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              <span>आरोग्य उपकेंद्र, रामपूर (Rampur)</span>
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center font-bold text-base">
            RP
          </div>
        </div>
      </div>

      {/* Main Big Voice Button (Centerpiece - One-Thumb Friendly) */}
      <div className="px-5 -mt-3 text-center">
        <div className="bg-white rounded-3xl p-6 shadow-md border border-gray-100 flex flex-col items-center">
          <span className="text-xs font-semibold text-teal-800 tracking-wide uppercase mb-3">
            नवीन घरभेट नोंद (New Home Visit)
          </span>

          {/* Giant Circular Teal Mic Button */}
          <div className="relative my-2">
            {/* Soft Ripple rings */}
            <div className="absolute inset-0 rounded-full bg-teal-500/20 animate-ping opacity-40 pointer-events-none" />
            <div className="absolute -inset-3 rounded-full bg-teal-100/50 pointer-events-none" />

            <button
              onClick={onStartRecord}
              className="relative w-28 h-28 rounded-full bg-gradient-to-tr from-[#0B3B3F] to-[#0F766E] text-white flex flex-col items-center justify-center shadow-xl shadow-teal-900/25 active:scale-95 transition-transform"
              aria-label="Tap and speak the visit"
            >
              <Mic className="w-12 h-12 mb-0.5 text-white stroke-[2.2]" />
            </button>
          </div>

          <p className="text-base font-bold text-gray-800 mt-4">
            माइक दाबा आणि बोला
          </p>
          <p className="text-xs text-gray-500 max-w-[240px] mt-0.5">
            Tap and speak the visit in your language
          </p>
        </div>
      </div>

      {/* Voice Query / Past visits search quick action */}
      <div className="px-5 mt-4">
        <button
          onClick={onOpenVoiceSearch}
          className="w-full bg-white/90 hover:bg-white border border-gray-200 rounded-2xl px-4 py-3 flex items-center justify-between text-left shadow-sm active:scale-98 transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <Search className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-semibold text-gray-800 block">
                आवाजाने मागील भेट शोधा
              </span>
              <span className="text-[11px] text-gray-400">
                उदा. &quot;सुनिताची मागील भेट&quot; (Voice search)
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-gray-400" />
        </button>
      </div>

      {/* Today's Visits Section */}
      <div className="px-5 mt-6 flex-1">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-gray-800">
              आजच्या नोंदी (Recent Visits)
            </h2>
            <span className="text-xs bg-teal-100 text-teal-800 font-bold px-2 py-0.5 rounded-full">
              {recentVisits.length}
            </span>
          </div>
        </div>

        {recentVisits.length === 0 ? (
          <div className="bg-white/60 rounded-2xl p-8 text-center border border-dashed border-gray-200">
            <User className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-gray-500">आज अजून कोणतीही नोंद नाही</p>
            <p className="text-xs text-gray-400 mt-1">
              वर दिलेल्या माइकवर टॅप करून पहिली भेट नोंदवा
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {recentVisits.slice(0, 4).map((visit) => {
              const riskLevel = visit.riskResult?.level || "Normal";
              const bp = visit.fields.bp_systolic && visit.fields.bp_diastolic
                ? `${visit.fields.bp_systolic}/${visit.fields.bp_diastolic}`
                : "—";
              const hb = visit.fields.hemoglobin ? `${visit.fields.hemoglobin} g/dL` : "—";

              return (
                <div
                  key={visit.id}
                  onClick={() => onSelectVisit(visit)}
                  className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm flex items-center justify-between active:scale-98 transition-transform cursor-pointer"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-gray-900 text-sm">
                        {visit.fields.name || "लाभार्थी (Patient)"}
                      </span>
                      <span className="text-xs text-gray-400">·</span>
                      <span className="text-xs text-gray-500">{visit.fields.village || "Rampur"}</span>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-gray-600">
                      <span>{visit.fields.gestation_months || 7} महिने</span>
                      <span className="tabular-nums font-semibold">BP {bp}</span>
                      <span className="tabular-nums font-semibold">Hb {hb}</span>
                    </div>

                    <div className="text-[11px] text-gray-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>{new Date(visit.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                      {visit.status === "queued" && (
                        <span className="text-amber-600 font-medium ml-1">· Offline queued</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <RiskBadge level={riskLevel} size="sm" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Non-diagnostic disclaimer footer */}
      <div className="px-5 py-3 text-center">
        <p className="text-[11px] text-gray-400 flex items-center justify-center gap-1">
          <AlertCircle className="w-3 h-3 text-gray-400" />
          <span>Flags only. Does not diagnose.</span>
        </p>
      </div>
    </div>
  );
}
