"use client";

import React, { useState, useEffect } from "react";
import { AppShell } from "@/components/ui/AppShell";
import { Users, Phone, MapPin, Globe, CheckCircle2, AlertTriangle, Clock } from "lucide-react";
import { MOCK_ASHAS, Asha } from "@/lib/db/schema";
import { SyncPill } from "@/components/ui/SyncPill";

export default function AshasPage() {
  const [ashas] = useState<Asha[]>(MOCK_ASHAS);

  const ashaDetails = [
    {
      ...MOCK_ASHAS[0],
      village: "Rampur",
      visitsToday: 4,
      visitsMonth: 18,
      status: "online" as const,
      lastSync: "3 min ago",
      alertsRaised: 2,
    },
    {
      ...MOCK_ASHAS[1],
      village: "Shirur",
      visitsToday: 2,
      visitsMonth: 12,
      status: "online" as const,
      lastSync: "15 min ago",
      alertsRaised: 0,
    },
    {
      ...MOCK_ASHAS[2],
      village: "Wadgaon",
      visitsToday: 3,
      visitsMonth: 14,
      status: "online" as const,
      lastSync: "25 min ago",
      alertsRaised: 1,
    },
    {
      ...MOCK_ASHAS[3],
      village: "Nimgaon",
      visitsToday: 1,
      visitsMonth: 9,
      status: "offline" as const,
      lastSync: "2 hours ago",
      alertsRaised: 0,
    },
  ];

  return (
    <AppShell mode="anm">
      <div className="space-y-6 max-w-[1400px] mx-auto">
        <div>
          <h1 className="text-2xl font-black text-teal-950">ASHA Field Workers ({ashas.length})</h1>
          <p className="text-xs text-gray-500 mt-0.5">Sub-centre field staff, language competencies and sync status</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {ashaDetails.map((a) => (
            <div key={a.id} className="bg-white rounded-3xl p-6 border border-gray-100 shadow-card flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-3">
                  <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center font-bold text-teal-800 text-sm">
                    {a.full_name.split(" ").map((n) => n[0]).join("")}
                  </div>
                  <SyncPill status={a.status} lastSync={a.lastSync} />
                </div>

                <h3 className="text-base font-extrabold text-teal-950">{a.full_name}</h3>
                <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-teal-700" />
                  <span>Village {a.village}</span>
                </p>

                <div className="mt-4 pt-3 border-t border-gray-100 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-gray-400 block text-[11px]">Primary Lang</span>
                    <span className="font-bold uppercase text-teal-900">{a.language}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[11px]">This Month</span>
                    <span className="font-bold text-gray-900 tabular-nums">{a.visitsMonth} Visits</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                <span className="text-gray-500 font-medium">Alerts Raised</span>
                <span className={`px-2 py-0.5 rounded-full font-bold tabular-nums ${
                  a.alertsRaised > 0 ? "bg-rose-50 text-rose-700 border border-rose-200" : "bg-gray-100 text-gray-600"
                }`}>
                  {a.alertsRaised} Cases
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
