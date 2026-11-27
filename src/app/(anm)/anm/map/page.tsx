"use client";

import React, { useState, useEffect } from "react";
import { AppShell } from "@/components/ui/AppShell";
import { RiskBadge } from "@/components/ui/RiskBadge";
import { EnrichedAlert } from "@/lib/db/mockStore";
import { MapPin, Navigation, Eye, Layers, AlertTriangle } from "lucide-react";
import { CaseDetailDrawer } from "@/components/anm/CaseDetailDrawer";

export default function VisitMapPage() {
  const [alerts, setAlerts] = useState<EnrichedAlert[]>([]);
  const [selectedAlert, setSelectedAlert] = useState<EnrichedAlert | null>(null);
  const [activeVillage, setActiveVillage] = useState<string>("Wadgaon");
  const [showHeatmap, setShowHeatmap] = useState(false);

  useEffect(() => {
    fetch("/api/anm/data?type=alerts")
      .then((r) => r.json())
      .then((d) => d.alerts && setAlerts(d.alerts))
      .catch(console.error);
  }, []);

  const villages = [
    { name: "Rampur",  lat: 18.5204, lng: 73.8567, riskCount: 1, level: "Refer" as const,  cases: ["Sunita Shinde"] },
    { name: "Shirur",  lat: 18.8266, lng: 74.3661, riskCount: 0, level: "Normal" as const, cases: ["Kavita Kamble"] },
    { name: "Wadgaon", lat: 18.6830, lng: 73.7697, riskCount: 2, level: "Urgent" as const, cases: ["Anita Pawar", "Pooja Jadhav"] },
    { name: "Nimgaon", lat: 18.9105, lng: 74.1123, riskCount: 0, level: "Normal" as const, cases: [] },
    { name: "Kharda",  lat: 18.7441, lng: 73.9284, riskCount: 0, level: "Normal" as const, cases: [] },
  ];

  const currentVillageData = villages.find((v) => v.name === activeVillage) || villages[0];

  return (
    <AppShell mode="anm">
      <div className="space-y-6 max-w-[1400px] mx-auto h-[calc(100vh-140px)] flex flex-col">
        <div className="flex items-center justify-between pb-1 flex-shrink-0">
          <div>
            <h1 className="text-2xl font-black text-teal-950">Visit Coverage Map (Pune Sub-District)</h1>
            <p className="text-xs text-gray-500 mt-0.5">Realtime risk clusters, nearest PHC routing & ASHA territories</p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowHeatmap(!showHeatmap)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all ${
                showHeatmap
                  ? "bg-rose-50 border-rose-300 text-rose-800"
                  : "bg-white border-gray-200 text-gray-700"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Heatmap {showHeatmap ? "ON" : "OFF"}</span>
            </button>
          </div>
        </div>

        {/* Map + Side Panel Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 min-h-0">
          {/* Main Visual Map Canvas */}
          <div className="lg:col-span-8 bg-[#E6F3F2] rounded-3xl border border-teal-100 shadow-card relative overflow-hidden flex flex-col justify-between p-6">
            {/* Top map controls */}
            <div className="relative z-10 flex items-center justify-between bg-white/90 backdrop-blur px-4 py-2 rounded-2xl border border-gray-100 shadow-xs max-w-sm">
              <span className="text-xs font-bold text-teal-900">
                Primary Centre: PHC Rampur
              </span>
              <span className="text-[11px] text-gray-500 font-medium">5 Sub-Centres Active</span>
            </div>

            {/* Stylized Region Canvas Visual */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <svg viewBox="0 0 800 600" className="w-full h-full text-teal-100/60 fill-current">
                <path d="M 120 80 Q 300 40, 520 70 Q 720 90, 760 250 Q 740 450, 600 520 Q 350 560, 200 500 Q 60 380, 120 80 Z" />
                {/* Nearest facility lines */}
                <line x1="260" y1="220" x2="480" y2="180" stroke="#0F766E" strokeWidth="2" strokeDasharray="4 4" strokeOpacity="0.4" />
                <line x1="260" y1="220" x2="380" y2="380" stroke="#0F766E" strokeWidth="2" strokeDasharray="4 4" strokeOpacity="0.4" />
              </svg>
            </div>

            {/* Interactive Pins on Map */}
            {/* PHC Centre Marker */}
            <div className="absolute top-[35%] left-[30%] z-20 flex flex-col items-center">
              <div className="bg-teal-900 text-white px-2.5 py-1 rounded-xl text-xs font-black shadow-md flex items-center gap-1">
                <span>🏥 PHC Rampur</span>
              </div>
              <div className="w-3.5 h-3.5 bg-teal-900 rounded-full mt-1 border-2 border-white shadow-sm" />
            </div>

            {/* 1. Wadgaon (Urgent Pin) */}
            <div
              onClick={() => setActiveVillage("Wadgaon")}
              className="absolute top-[28%] right-[35%] z-20 flex flex-col items-center cursor-pointer group"
            >
              <div className="bg-white rounded-xl shadow-lg border border-red-200 p-2 text-left mb-1 group-hover:scale-105 transition-transform">
                <span className="text-xs font-bold text-gray-900 block">Wadgaon</span>
                <span className="text-[10px] text-red-600 font-bold">2 Urgent Cases</span>
              </div>
              <div className="w-5 h-5 rounded-full bg-red-600 ring-4 ring-red-200 animate-pulse" />
            </div>

            {/* 2. Rampur (Refer Pin) */}
            <div
              onClick={() => setActiveVillage("Rampur")}
              className="absolute bottom-[35%] left-[25%] z-20 flex flex-col items-center cursor-pointer group"
            >
              <div className="bg-white rounded-xl shadow-md border border-amber-200 p-1.5 text-left mb-1">
                <span className="text-xs font-bold text-gray-900 block">Rampur</span>
                <span className="text-[10px] text-amber-700 font-semibold">1 Refer Case</span>
              </div>
              <div className="w-4 h-4 rounded-full bg-amber-500 ring-4 ring-amber-200" />
            </div>

            {/* 3. Shirur (Normal Pin) */}
            <div
              onClick={() => setActiveVillage("Shirur")}
              className="absolute bottom-[28%] right-[25%] z-20 flex flex-col items-center cursor-pointer group"
            >
              <div className="bg-white rounded-xl shadow-xs border border-green-200 p-1.5 text-left mb-1">
                <span className="text-xs font-bold text-gray-900 block">Shirur</span>
                <span className="text-[10px] text-green-700 font-semibold">All Normal</span>
              </div>
              <div className="w-3.5 h-3.5 rounded-full bg-green-500 ring-4 ring-green-100" />
            </div>

            {/* Bottom Legend */}
            <div className="relative z-10 flex items-center gap-4 bg-white/90 backdrop-blur px-4 py-2 rounded-2xl border border-gray-100 shadow-xs self-start text-xs font-semibold text-gray-700">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
                <span>Normal</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <span>Refer</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
                <span>Urgent</span>
              </div>
            </div>
          </div>

          {/* Right: Side Panel of Visible Cases Synced to Viewport */}
          <div className="lg:col-span-4 bg-white rounded-3xl p-6 border border-gray-100 shadow-card flex flex-col justify-between overflow-y-auto">
            <div>
              <div className="pb-3 border-b border-gray-100 mb-4">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">
                  Village Cases
                </span>
                <h3 className="text-lg font-black text-teal-950 mt-0.5">
                  {currentVillageData.name} ({currentVillageData.riskCount} High Risk)
                </h3>
                <p className="text-xs text-gray-500">
                  Distance to PHC Rampur: 6.2 km (Approx 14 min)
                </p>
              </div>

              {/* Case Cards for this village */}
              <div className="space-y-3">
                {alerts
                  .filter((a) => a.village_name.toLowerCase() === currentVillageData.name.toLowerCase())
                  .map((a) => (
                    <div
                      key={a.id}
                      onClick={() => setSelectedAlert(a)}
                      className="p-3.5 rounded-2xl bg-gray-50/80 hover:bg-teal-50/50 border border-gray-100 transition-all cursor-pointer"
                    >
                      <div className="flex justify-between items-start mb-1">
                        <span className="font-extrabold text-sm text-gray-900">
                          {a.patient_name}
                        </span>
                        <RiskBadge level={a.level as "Normal" | "Refer" | "Urgent"} size="sm" />
                      </div>
                      <div className="text-xs text-gray-600">
                        BP {a.bp_systolic}/{a.bp_diastolic} · Hb {a.hemoglobin} g/dL
                      </div>
                      <div className="text-[11px] text-gray-400 mt-1">
                        ASHA: {a.asha_name}
                      </div>
                    </div>
                  ))}

                {alerts.filter((a) => a.village_name.toLowerCase() === currentVillageData.name.toLowerCase()).length === 0 && (
                  <div className="p-6 text-center text-xs text-gray-400">
                    No active high-risk alerts in {currentVillageData.name}. All readings routine.
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100 text-[11px] text-gray-400 text-center">
              Flags only. Does not diagnose.
            </div>
          </div>
        </div>
      </div>

      <CaseDetailDrawer
        alert={selectedAlert}
        onClose={() => setSelectedAlert(null)}
        onAcknowledge={() => {}}
        onRefer={() => {}}
        onCloseCase={() => setSelectedAlert(null)}
      />
    </AppShell>
  );
}
