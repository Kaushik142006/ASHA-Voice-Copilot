"use client";

import React, { useEffect, useState } from "react";
import { Check, Edit3, Volume2, Mic, AlertCircle, RefreshCw } from "lucide-react";
import { ExtractedFields, ConfidenceMap } from "@/lib/llm/schema";
import { RiskBadge } from "@/components/ui/RiskBadge";

interface ConfirmScreenProps {
  record: ExtractedFields;
  confidence: ConfidenceMap;
  missingFields: string[];
  language: string;
  onConfirm: () => void;
  onStartCorrection: (field: keyof ExtractedFields) => void;
  onReplayTts?: () => void;
}

export function ConfirmScreen({
  record,
  confidence,
  missingFields,
  language,
  onConfirm,
  onStartCorrection,
  onReplayTts,
}: ConfirmScreenProps) {
  const [isPlayingTts, setIsPlayingTts] = useState(false);

  // Trigger audio read-back simulation
  const speakReadBack = React.useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const bpStr =
        record.bp_systolic && record.bp_diastolic
          ? `${record.bp_systolic} by ${record.bp_diastolic}`
          : "not recorded";
      const hbStr = record.hemoglobin ? `${record.hemoglobin}` : "not recorded";
      const gestStr = record.gestation_months ? `${record.gestation_months}` : "";

      let text = `Blood pressure ${bpStr}, hemoglobin ${hbStr}. Is this correct?`;
      if (language === "mr") {
        text = `रक्तदाब ${record.bp_systolic || ""} बाय ${record.bp_diastolic || ""}, हिमोग्लोबिन ${record.hemoglobin || ""}, बरोबर आहे का?`;
      } else if (language === "hi") {
        text = `ब्लड प्रेशर ${record.bp_systolic || ""} बटा ${record.bp_diastolic || ""}, हीमोग्लोबिन ${record.hemoglobin || ""}, क्या यह सही है?`;
      }

      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.95;
      u.onstart = () => setIsPlayingTts(true);
      u.onend = () => setIsPlayingTts(false);
      u.onerror = () => setIsPlayingTts(false);
      window.speechSynthesis.speak(u);
    }
  }, [record, language]);

  useEffect(() => {
    speakReadBack();
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [speakReadBack]);

  const isLowConfidence = (field: string) => {
    const val = confidence[field];
    return val !== undefined && val < 0.8;
  };

  return (
    <div className="flex flex-col min-h-[812px] h-full justify-between p-5 bg-page-bg">
      {/* Header with speaker badge */}
      <div className="pt-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-teal-800 uppercase tracking-wider">
            तपासणी आणि पुष्टी (Confirm Record)
          </span>
          <button
            onClick={() => {
              speakReadBack();
              onReplayTts?.();
            }}
            className={`p-2 rounded-full border flex items-center gap-1.5 text-xs font-semibold ${
              isPlayingTts
                ? "bg-teal-600 text-white border-teal-600 animate-pulse"
                : "bg-white text-teal-800 border-teal-200"
            }`}
          >
            <Volume2 className="w-4 h-4" />
            <span>{isPlayingTts ? "वाचत आहे..." : "पुन्हा ऐका"}</span>
          </button>
        </div>

        <h1 className="text-xl font-extrabold text-teal-950">
          नोंदवलेली माहिती बरोबर आहे का?
        </h1>
        <p className="text-xs text-gray-500 mt-0.5">
          Please confirm the extracted health data before saving
        </p>
      </div>

      {/* Structured Card with Amber outlines for low-confidence */}
      <div className="my-auto py-3 space-y-3">
        {missingFields.length > 0 && (
          <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3 flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900">
              <span className="font-bold block">काही माहिती आढळली नाही (Missing fields):</span>
              <span>
                {missingFields.includes("bp") && "रक्तदाब (BP) "}
                {missingFields.includes("hemoglobin") && "हिमोग्लोबिन (Hb) "}
                {missingFields.includes("gestation_months") && "गर्भावस्थेचा महिना "}
              </span>
            </div>
          </div>
        )}

        <div className="bg-white rounded-3xl p-5 shadow-card border border-gray-100 space-y-4">
          {/* Patient and village */}
          <div className="flex justify-between items-start pb-3 border-b border-gray-100">
            <div>
              <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
                लाभार्थीचे नाव (Beneficiary)
              </span>
              <span className="text-lg font-bold text-gray-900 block mt-0.5">
                {record.name || "Sunita Shinde"}
              </span>
              <span className="text-xs text-gray-500">{record.village || "Rampur"}</span>
            </div>
            <button
              onClick={() => onStartCorrection("name")}
              className="p-2 text-teal-700 hover:bg-teal-50 rounded-xl"
              title="Edit name"
            >
              <Edit3 className="w-4 h-4" />
            </button>
          </div>

          {/* Gestation month */}
          <div
            className={`p-3 rounded-2xl border transition-all flex items-center justify-between ${
              isLowConfidence("gestation_months")
                ? "border-amber-400 bg-amber-50/50 ring-2 ring-amber-300/30"
                : "border-gray-100 bg-gray-50/50"
            }`}
          >
            <div>
              <span className="text-xs text-gray-500 block">गर्भावस्थेचा महिना (Gestation)</span>
              <span className="text-lg font-extrabold text-gray-900 tabular-nums">
                {record.gestation_months ? `${record.gestation_months} महिने (Months)` : "नोंद नाही (Not spoken)"}
              </span>
              {isLowConfidence("gestation_months") && (
                <span className="text-[11px] text-amber-700 font-semibold block mt-0.5">
                  ⚠️ कमी अचूकता - कृपया तपासा (Low confidence)
                </span>
              )}
            </div>
            <button
              onClick={() => onStartCorrection("gestation_months")}
              className="text-xs font-semibold text-teal-700 bg-white px-2.5 py-1.5 rounded-xl border border-gray-200"
            >
              दुरुस्त
            </button>
          </div>

          {/* Large BP & Hb (Min 18px on mobile & tabular nums) */}
          <div className="grid grid-cols-2 gap-3">
            {/* BP Card */}
            <div
              className={`p-3.5 rounded-2xl border transition-all ${
                isLowConfidence("bp_systolic") || isLowConfidence("bp_diastolic")
                  ? "border-amber-400 bg-amber-50/50 ring-2 ring-amber-300/30"
                  : "border-gray-100 bg-gray-50/50"
              }`}
            >
              <div className="flex justify-between items-start">
                <span className="text-xs text-gray-500 font-medium">रक्तदाब (BP)</span>
                <button
                  onClick={() => onStartCorrection("bp_systolic")}
                  className="text-teal-700"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="mt-1">
                <span className="text-2xl font-black text-gray-900 tabular-nums tracking-tight">
                  {record.bp_systolic && record.bp_diastolic
                    ? `${record.bp_systolic}/${record.bp_diastolic}`
                    : "—"}
                </span>
                <span className="text-[11px] text-gray-400 block">mmHg</span>
              </div>
              {isLowConfidence("bp_systolic") && (
                <span className="text-[10px] text-amber-700 font-bold block mt-1">
                  तपासा (Low conf)
                </span>
              )}
            </div>

            {/* Hb Card */}
            <div
              className={`p-3.5 rounded-2xl border transition-all ${
                isLowConfidence("hemoglobin")
                  ? "border-amber-400 bg-amber-50/50 ring-2 ring-amber-300/30"
                  : "border-gray-100 bg-gray-50/50"
              }`}
            >
              <div className="flex justify-between items-start">
                <span className="text-xs text-gray-500 font-medium">हिमोग्लोबिन (Hb)</span>
                <button
                  onClick={() => onStartCorrection("hemoglobin")}
                  className="text-teal-700"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="mt-1">
                <span className="text-2xl font-black text-gray-900 tabular-nums tracking-tight">
                  {record.hemoglobin ? record.hemoglobin : "—"}
                </span>
                <span className="text-[11px] text-gray-400 block">g/dL</span>
              </div>
              {isLowConfidence("hemoglobin") && (
                <span className="text-[10px] text-amber-700 font-bold block mt-1">
                  तपासा (Low conf)
                </span>
              )}
            </div>
          </div>

          {/* Symptoms Reported */}
          <div className="pt-2">
            <span className="text-xs text-gray-500 font-medium block mb-1.5">
              सांगितलेली लक्षणे (Symptoms)
            </span>
            {record.symptoms && record.symptoms.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {record.symptoms.map((s, idx) => (
                  <span
                    key={idx}
                    className="text-xs font-semibold bg-red-50 text-red-700 border border-red-200 px-2.5 py-1 rounded-full"
                  >
                    ⚠️ {s.replace(/_/g, " ")}
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-xs text-gray-400 italic">
                कोणतेही धोक्याचे लक्षण नाही (No danger symptoms reported)
              </span>
            )}
          </div>
        </div>

        <p className="text-[11px] text-gray-400 text-center">
          पिवळी सीमा असलेली माहिती कमी स्पष्ट आहे, कृपया एकदा तपासून घ्या.
        </p>
      </div>

      {/* Two Huge Buttons: Yes (Confirm) and Correct (Voice Correction) */}
      <div className="grid grid-cols-2 gap-3 pb-6">
        <button
          onClick={() => onStartCorrection("bp_systolic")}
          className="h-16 bg-white border-2 border-teal-700 text-teal-800 rounded-3xl font-extrabold text-base flex items-center justify-center gap-2 active:scale-95 transition-all shadow-sm"
        >
          <Mic className="w-5 h-5 text-teal-700" />
          <span>नाही, दुरुस्त करा (Correct)</span>
        </button>

        <button
          onClick={onConfirm}
          className="h-16 bg-teal-800 text-white rounded-3xl font-extrabold text-base flex items-center justify-center gap-2 active:scale-95 transition-all shadow-lg shadow-teal-900/20"
        >
          <Check className="w-6 h-6 stroke-[3]" />
          <span>हो, बरोबर आहे (Confirm)</span>
        </button>
      </div>
    </div>
  );
}

interface CorrectionModalProps {
  field: keyof ExtractedFields | null;
  currentValue: unknown;
  language: string;
  onApply: (field: keyof ExtractedFields, val: unknown) => void;
  onCancel: () => void;
}

export function CorrectionModal({
  field,
  currentValue,
  language,
  onApply,
  onCancel,
}: CorrectionModalProps) {
  const [val, setVal] = useState(String(currentValue ?? ""));
  const [isVoiceListening, setIsVoiceListening] = useState(false);

  if (!field) return null;

  const handleSimulatedVoiceCorrection = () => {
    setIsVoiceListening(true);
    setTimeout(() => {
      // Mock correction parser
      if (field === "bp_systolic") {
        setVal("138");
      } else if (field === "bp_diastolic") {
        setVal("90");
      } else if (field === "hemoglobin") {
        setVal("8.5");
      } else if (field === "gestation_months") {
        setVal("8");
      }
      setIsVoiceListening(false);
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
      <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-5 animate-in slide-in-from-bottom duration-200">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-teal-900 text-lg">
            माहिती दुरुस्त करा (Voice Correction)
          </h3>
          <span className="text-xs bg-teal-100 text-teal-800 px-2 py-0.5 rounded-full font-bold">
            {String(field)}
          </span>
        </div>

        <p className="text-xs text-gray-500">
          माइकवर दाबून योग्य संख्या बोला (उदा. &quot;नाही, १३८&quot;) किंवा खाली टाईप करा
        </p>

        {/* Big Voice Correction Button */}
        <button
          onClick={handleSimulatedVoiceCorrection}
          className={`w-full py-4 rounded-2xl border-2 flex items-center justify-center gap-3 font-bold text-sm transition-all ${
            isVoiceListening
              ? "bg-red-50 border-red-500 text-red-600 animate-pulse"
              : "bg-teal-50 border-teal-600 text-teal-800 hover:bg-teal-100"
          }`}
        >
          <Mic className="w-5 h-5" />
          <span>{isVoiceListening ? "ऐकत आहे... (उदा. 138 बोला)" : "आवाजाने दुरुस्त करा (Speak value)"}</span>
        </button>

        {/* Direct input fallback */}
        <div>
          <label className="text-[11px] font-semibold text-gray-400 block mb-1 uppercase">
            किंवा थेट संख्या टाका (Or enter value)
          </label>
          <input
            type="text"
            value={val}
            onChange={(e) => setVal(e.target.value)}
            className="w-full h-12 px-4 rounded-xl border border-gray-300 text-xl font-bold tabular-nums text-gray-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="flex gap-3 pt-2">
          <button
            onClick={onCancel}
            className="flex-1 py-3 text-sm font-semibold text-gray-600 bg-gray-100 rounded-xl"
          >
            रद्द करा (Cancel)
          </button>
          <button
            onClick={() => {
              const num = parseFloat(val);
              const finalVal = isNaN(num) ? val : num;
              onApply(field, finalVal);
            }}
            className="flex-1 py-3 text-sm font-bold text-white bg-teal-800 rounded-xl shadow-md"
          >
            जतन करा (Save)
          </button>
        </div>
      </div>
    </div>
  );
}
