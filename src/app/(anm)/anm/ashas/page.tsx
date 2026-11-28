"use client";

import React, { useMemo } from "react";
import { AppShell } from "@/components/ui/AppShell";
import { MapPin, Clock } from "lucide-react";
import { ashaSummaries, timeAgo } from "@/lib/anm/stats";
import { useAnmData } from "@/lib/anm/useAnmData";

export default function AshasPage() {
  const { data, error } = useAnmData();
  const now = data ? Date.parse(data.generated_at) : Date.now();
  const ashas = useMemo(
    () => (data ? ashaSummaries(data, new Date(now)) : []),
    [data, now],
  );

  return (
    <AppShell mode="anm">
      <div className="space-y-6 max-w-[1400px] mx-auto">
        <div>
          <h1 className="text-2xl font-black text-teal-950">
            ASHA field workers{data ? ` (${ashas.length})` : ""}
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            {data?.facility?.name ?? "Facility"} · last active = latest synced
            visit
          </p>
        </div>
        {error && (
          <p className="rounded-2xl bg-red-50 border border-red-200 p-3 text-xs text-red-800">
            Records could not be loaded.
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {ashas.map((a) => (
            <div
              key={a.id}
              className="bg-white rounded-3xl p-6 border border-gray-100 shadow-card flex flex-col justify-between"
            >
              <div>
                <div className="flex justify-between items-start mb-3">
                  <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center font-bold text-teal-800 text-sm">
                    {a.full_name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .slice(0, 2)}
                  </div>
                  <span className="text-[11px] text-gray-500 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {timeAgo(a.lastActive, now)}
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-teal-950">
                  {a.full_name}
                </h3>
                <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-teal-700" /> {a.village}
                </p>
                <div className="mt-4 pt-3 border-t border-gray-100 space-y-1.5 text-xs">
                  <Stat label="Language" value={a.language.toUpperCase()} />
                  <Stat label="Visits today" value={`${a.visitsToday}`} />
                  <Stat label="Visits this month" value={`${a.visitsMonth}`} />
                </div>
              </div>
              <div className="mt-5 pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                <span className="text-gray-500 font-medium">
                  Alerts raised (open)
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full font-bold tabular-nums ${
                    a.openAlerts
                      ? "bg-rose-50 text-rose-700 border border-rose-200"
                      : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {a.alertsRaised} ({a.openAlerts})
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-gray-400">{label}</span>
      <span className="font-bold text-gray-900 tabular-nums">{value}</span>
    </div>
  );
}
