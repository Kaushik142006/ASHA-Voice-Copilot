"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import "leaflet/dist/leaflet.css";
import { AppShell } from "@/components/ui/AppShell";
import { RiskBadge } from "@/components/ui/RiskBadge";
import type { EnrichedAlert } from "@/lib/db/mockStore";
import { CaseDetailDrawer } from "@/components/anm/CaseDetailDrawer";
import { villagePins } from "@/lib/anm/stats";
import { useAnmData } from "@/lib/anm/useAnmData";

const COLOR = {
  Urgent: "bg-red-600",
  Refer: "bg-amber-500",
  Normal: "bg-green-500",
} as const;

// Leaflet needs the browser (window), so the map loads client-side only.
const VillageMap = dynamic(
  () => import("@/components/anm/VillageMap").then((m) => m.VillageMap),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex items-center justify-center text-xs text-gray-500">
        Loading map…
      </div>
    ),
  },
);

export default function VisitMapPage() {
  const { data, error, stale, reload } = useAnmData();
  const [selectedAlert, setSelectedAlert] = useState<EnrichedAlert | null>(
    null,
  );
  const [active, setActive] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  const pins = useMemo(() => (data ? villagePins(data) : []), [data]);
  const current =
    pins.find((p) => p.id === active) ??
    [...pins].sort((a, b) => b.open.length - a.open.length)[0];
  const unplaced = pins.filter((p) => p.lat == null || p.lng == null);

  const act = async (action: "acknowledge" | "refer" | "close") => {
    if (!selectedAlert) return;
    setActionError("");
    const res = await fetch("/api/visits/confirm", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ alert_id: selectedAlert.id, action }),
    }).catch(() => null);
    if (!res?.ok) {
      setActionError("Action was not saved. Try again.");
      return;
    }
    setSelectedAlert(null);
    reload();
  };

  return (
    <AppShell mode="anm">
      <div className="space-y-6 max-w-[1400px] mx-auto h-[calc(100vh-140px)] flex flex-col">
        <div className="pb-1 flex-shrink-0">
          <h1 className="text-2xl font-black text-teal-950">Visit map</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            {data?.facility?.name ?? "Facility"} · villages coloured by open
            alerts ·{" "}
            {data
              ? `Data as of ${new Date(data.generated_at).toLocaleTimeString()}`
              : "Loading…"}
          </p>
          {(error || actionError) && (
            <p className="mt-2 text-xs text-red-700">
              {actionError || "Records could not be loaded."}
            </p>
          )}
          {stale && !error && (
            <p className="mt-2 text-xs text-amber-700">
              Connection lost: showing the last data. It refreshes on the next
              change.
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 min-h-0">
          <div className="lg:col-span-8 min-h-[360px] bg-[#E6F3F2] rounded-3xl border border-teal-100 shadow-card relative overflow-hidden">
            <VillageMap
              pins={pins}
              selectedId={current?.id ?? null}
              onSelect={setActive}
            />
            <span className="absolute top-4 right-4 z-[500] flex items-center gap-1.5 bg-white/95 px-3 py-1 rounded-full border border-gray-100 text-[11px] font-bold text-teal-800">
              <span
                className={`w-2 h-2 rounded-full ${stale ? "bg-amber-500" : "bg-green-500 animate-pulse"}`}
              />
              {stale ? "Reconnecting" : "Live"}
            </span>
            <div className="absolute bottom-4 left-4 right-4 z-[500] flex flex-wrap items-center gap-x-4 gap-y-1 bg-white/90 px-4 py-2 rounded-2xl border border-gray-100 text-xs font-semibold text-gray-700">
              {(["Normal", "Refer", "Urgent"] as const).map((l) => (
                <span key={l} className="flex items-center gap-1.5">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${COLOR[l].split(" ")[0]}`}
                  />
                  {l === "Normal" ? "No open alerts" : l}
                </span>
              ))}
              <span className="w-px h-4 bg-gray-200" />
              {(
                [
                  ["PHC", "bg-teal-700"],
                  ["CHC", "bg-blue-600"],
                  ["Hospital", "bg-violet-600"],
                ] as const
              ).map(([label, bg]) => (
                <span key={label} className="flex items-center gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-[3px] ${bg}`} />
                  {label}
                </span>
              ))}
              <span className="text-[10px] font-medium text-gray-400">
                straight-line distance · fictional facilities
              </span>
            </div>
            {unplaced.length > 0 && (
              <p className="absolute top-4 left-4 z-[500] text-[11px] text-gray-500 bg-white/90 rounded-xl px-3 py-1">
                No location stored: {unplaced.map((p) => p.name).join(", ")}
              </p>
            )}
          </div>

          <div className="lg:col-span-4 bg-white rounded-3xl p-6 border border-gray-100 shadow-card flex flex-col overflow-y-auto">
            <div className="pb-3 border-b border-gray-100 mb-4">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">
                Open cases
              </span>
              <h3 className="text-lg font-black text-teal-950 mt-0.5">
                {current ? `${current.name} (${current.open.length})` : "—"}
              </h3>
            </div>
            <div className="space-y-3">
              {current?.open.map((a) => (
                <button
                  key={a.id}
                  onClick={() => setSelectedAlert(a)}
                  className="w-full text-left p-3.5 rounded-2xl bg-gray-50/80 hover:bg-teal-50/50 border border-gray-100"
                >
                  <div className="flex justify-between items-start mb-1">
                    <span className="font-extrabold text-sm text-gray-900">
                      {a.patient_name}
                    </span>
                    <RiskBadge
                      level={a.level}
                      ruleVersion={a.rule_version}
                      size="sm"
                    />
                  </div>
                  <div className="text-xs text-gray-600">
                    {a.bp_systolic != null
                      ? `BP ${a.bp_systolic}/${a.bp_diastolic ?? "?"}`
                      : "BP not recorded"}
                    {a.hemoglobin != null && ` · Hb ${a.hemoglobin} g/dL`}
                  </div>
                  <div className="text-[11px] text-gray-400 mt-1">
                    ASHA: {a.asha_name} · {a.status}
                  </div>
                </button>
              ))}
              {current && current.open.length === 0 && (
                <p className="p-6 text-center text-xs text-gray-400">
                  No open alerts in {current.name}.
                </p>
              )}
            </div>
            <p className="mt-auto pt-4 border-t border-gray-100 text-[11px] text-gray-400 text-center">
              Flags only. Does not diagnose.
            </p>
          </div>
        </div>
      </div>

      <CaseDetailDrawer
        alert={selectedAlert}
        onClose={() => setSelectedAlert(null)}
        onAcknowledge={() => act("acknowledge")}
        onRefer={() => act("refer")}
        onCloseCase={() => act("close")}
      />
    </AppShell>
  );
}
