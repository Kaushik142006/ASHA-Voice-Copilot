"use client";

import React from "react";
import { AppShell } from "@/components/ui/AppShell";
import {
  ShieldCheck,
  Info,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Clock,
} from "lucide-react";
import {
  RULE_VERSION,
  BP_THRESHOLDS,
  HB_THRESHOLDS,
  DANGER_SYMPTOMS,
} from "@/lib/risk";

export default function RulesPage() {
  return (
    <AppShell mode="anm">
      <div className="space-y-6 max-w-4xl mx-auto">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black text-teal-950">
              Deterministic Clinical Risk Rules
            </h1>
            <span className="bg-teal-100 text-teal-900 text-xs font-black px-2.5 py-0.5 rounded-full border border-teal-300">
              v{RULE_VERSION}
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            Hardcoded deterministic threshold criteria · Zero AI involvement in
            clinical scoring
          </p>
        </div>

        {/* Clinical Safety Guarantee Banner */}
        <div className="bg-teal-900 text-white rounded-3xl p-6 shadow-md space-y-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-teal-300" />
            <h2 className="text-lg font-black tracking-tight">
              Deterministic Rules. No AI Diagnosis.
            </h2>
          </div>
          <p className="text-xs text-teal-100 leading-relaxed max-w-2xl">
            In compliance with National Health Mission (NHM) digital health
            guidelines, the Large Language Model (LLM) is strictly confined to
            speech transcription and clinical entity extraction. All risk
            categorizations (Normal, Refer, Urgent) are computed exclusively by
            a deterministic, transparent TypeScript engine verified with unit
            test suites.
          </p>
          <div className="pt-2 text-[11px] text-teal-300 font-semibold border-t border-teal-800 flex items-center justify-between">
            <span>
              Verify Source: MoHFW ANC Guidelines & PMSMA High-Risk Pregnancy
              Criteria
            </span>
            <span>Flags only. Does not diagnose.</span>
          </div>
        </div>

        {/* Threshold Details Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* BP Thresholds */}
          <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-card space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
              <span className="text-xl">🩺</span>
              <h3 className="font-extrabold text-teal-950 text-base">
                Blood Pressure Rules
              </h3>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-red-50/80 rounded-2xl border border-red-200">
                <span className="font-bold text-red-900 block mb-0.5">
                  Urgent Threshold:
                </span>
                <span className="text-red-800 font-medium">
                  Systolic ≥ {BP_THRESHOLDS.URGENT_SYSTOLIC} mmHg OR Diastolic ≥{" "}
                  {BP_THRESHOLDS.URGENT_DIASTOLIC} mmHg
                </span>
              </div>

              <div className="p-3 bg-amber-50/80 rounded-2xl border border-amber-200">
                <span className="font-bold text-amber-900 block mb-0.5">
                  Refer Threshold:
                </span>
                <span className="text-amber-800 font-medium">
                  Systolic ≥ {BP_THRESHOLDS.REFER_SYSTOLIC} mmHg OR Diastolic ≥{" "}
                  {BP_THRESHOLDS.REFER_DIASTOLIC} mmHg
                </span>
              </div>

              <div className="p-3 bg-green-50/80 rounded-2xl border border-green-200">
                <span className="font-bold text-green-900 block mb-0.5">
                  Normal:
                </span>
                <span className="text-green-800 font-medium">
                  Systolic &lt; {BP_THRESHOLDS.REFER_SYSTOLIC} mmHg AND
                  Diastolic &lt; {BP_THRESHOLDS.REFER_DIASTOLIC} mmHg
                </span>
              </div>
            </div>
          </div>

          {/* Hb Thresholds */}
          <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-card space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
              <span className="text-xl">🩸</span>
              <h3 className="font-extrabold text-teal-950 text-base">
                Haemoglobin (Hb) Rules
              </h3>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-red-50/80 rounded-2xl border border-red-200">
                <span className="font-bold text-red-900 block mb-0.5">
                  Urgent (Severe Anaemia):
                </span>
                <span className="text-red-800 font-medium">
                  Hb &lt; {HB_THRESHOLDS.URGENT_MAX} g/dL (Immediate hospital
                  referral)
                </span>
              </div>

              <div className="p-3 bg-amber-50/80 rounded-2xl border border-amber-200">
                <span className="font-bold text-amber-900 block mb-0.5">
                  Refer (Moderate Anaemia):
                </span>
                <span className="text-amber-800 font-medium">
                  Hb {HB_THRESHOLDS.REFER_MIN} to{" "}
                  {(HB_THRESHOLDS.REFER_MAX - 0.1).toFixed(1)} g/dL
                </span>
              </div>

              <div className="p-3 bg-green-50/80 rounded-2xl border border-green-200">
                <span className="font-bold text-green-900 block mb-0.5">
                  Normal (Mild Anaemia Monitor):
                </span>
                <span className="text-green-800 font-medium">
                  Hb ≥ {HB_THRESHOLDS.MILD_ANAEMIA_MIN.toFixed(1)} g/dL (Hb{" "}
                  {HB_THRESHOLDS.MILD_ANAEMIA_MIN.toFixed(1)}–
                  {HB_THRESHOLDS.MILD_ANAEMIA_MAX} flags advisory for IFA
                  tablets)
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Danger Symptoms Card */}
        <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-card space-y-3">
          <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            <h3 className="font-extrabold text-teal-950 text-base">
              Non-Negotiable Danger Symptoms (Triggers Immediate Urgent)
            </h3>
          </div>
          <p className="text-xs text-gray-500">
            Any patient reporting one of these symptoms is immediately
            categorized as Urgent, regardless of vitals:
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            {DANGER_SYMPTOMS.map((s) => (
              <span
                key={s}
                className="bg-red-50 border border-red-200 text-red-800 text-xs font-bold px-3 py-1.5 rounded-full"
              >
                ⚠ {s.replace(/_/g, " ")}
              </span>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
