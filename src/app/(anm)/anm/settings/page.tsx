"use client";

import React, { useState } from "react";
import { AppShell } from "@/components/ui/AppShell";
import { Settings, ShieldCheck, User, Bell, Lock } from "lucide-react";

export default function AnmSettingsPage() {
  const [escalationTime, setEscalationTime] = useState("10 min");
  const [notifyPhone, setNotifyPhone] = useState("+91 98220 12345");
  const [autoSync, setAutoSync] = useState(true);

  return (
    <AppShell mode="anm">
      <div className="space-y-6 max-w-3xl mx-auto">
        <div>
          <h1 className="text-2xl font-black text-teal-950">ANM Facility Settings</h1>
          <p className="text-xs text-gray-500 mt-0.5">Primary Health Centre Rampur escalation, notifications & language</p>
        </div>

        <div className="space-y-4">
          <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-card space-y-4">
            <h3 className="text-base font-extrabold text-teal-950 pb-2 border-b border-gray-100">
              Escalation Configuration
            </h3>

            <div className="flex items-center justify-between text-xs">
              <div>
                <span className="font-bold text-gray-800 block">Urgent Alert Escalation Window</span>
                <span className="text-gray-500">Unacknowledged urgent cases automatically escalate to MO</span>
              </div>
              <select
                value={escalationTime}
                onChange={(e) => setEscalationTime(e.target.value)}
                className="bg-gray-50 border border-gray-200 text-teal-900 font-bold px-3 py-1.5 rounded-xl"
              >
                <option value="5 min">5 Minutes</option>
                <option value="10 min">10 Minutes (Default)</option>
                <option value="15 min">15 Minutes</option>
              </select>
            </div>

            <div className="flex items-center justify-between text-xs pt-2">
              <div>
                <span className="font-bold text-gray-800 block">ANM Emergency Alert SMS / Telegram</span>
                <span className="text-gray-500">Phone receiving real-time SMS / messaging triggers</span>
              </div>
              <input
                type="text"
                value={notifyPhone}
                onChange={(e) => setNotifyPhone(e.target.value)}
                className="bg-gray-50 border border-gray-200 text-gray-800 font-mono font-bold px-3 py-1.5 rounded-xl text-xs"
              >
              </input>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-card space-y-3">
            <h3 className="text-base font-extrabold text-teal-950 pb-2 border-b border-gray-100">
              Clinical Policy Safeguards
            </h3>
            <div className="flex items-center gap-2 text-xs text-teal-900 font-semibold">
              <ShieldCheck className="w-4 h-4 text-teal-700" />
              <span>Deterministic Rule Version 1.0 Locked · Zero AI Discretion in Risk Assignment</span>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
