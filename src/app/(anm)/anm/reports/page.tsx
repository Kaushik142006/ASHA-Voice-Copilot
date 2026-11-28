"use client";

import React, { useMemo, useState } from "react";
import { AppShell } from "@/components/ui/AppShell";
import { Download, Printer } from "lucide-react";
import { buildReport, reportCsv } from "@/lib/anm/stats";
import { useAnmData } from "@/lib/anm/useAnmData";

const RANGES = [7, 30, 60] as const;
const fmtMin = (n: number | null) => (n === null ? "—" : `${n.toFixed(1)} min`);
const fmtPct = (n: number | null) => (n === null ? "—" : `${Math.round(n)}%`);

export default function ReportsPage() {
  const { data, error } = useAnmData();
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const report = useMemo(
    () =>
      data ? buildReport(data, days, Date.parse(data.generated_at)) : null,
    [data, days],
  );
  const facility = data?.facility?.name ?? "Facility";

  const exportCsv = () => {
    if (!report) return;
    const blob = new Blob([reportCsv(report)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `anm-report-${days}d-${new Date(report.to).toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const t = report?.totals;
  return (
    <AppShell mode="anm">
      <div className="space-y-6 max-w-[1400px] mx-auto print:max-w-none">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-teal-950">Reports</h1>
            <p className="text-xs text-gray-500 mt-0.5">
              {facility} · last {days} days ·{" "}
              {data
                ? `Data as of ${new Date(data.generated_at).toLocaleString()}`
                : "Loading…"}
              {data?.storage === "memory" && " · fictional demo records"}
            </p>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <div className="flex rounded-2xl border border-gray-200 bg-white p-1">
              {RANGES.map((r) => (
                <button
                  key={r}
                  onClick={() => setDays(r)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                    days === r ? "bg-teal-800 text-white" : "text-gray-600"
                  }`}
                >
                  {r} days
                </button>
              ))}
            </div>
            <button
              onClick={exportCsv}
              disabled={!report}
              className="bg-teal-800 hover:bg-teal-700 disabled:opacity-50 text-white px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2"
            >
              <Download className="w-4 h-4" /> CSV
            </button>
            <button
              onClick={() => window.print()}
              disabled={!report}
              className="bg-white border border-gray-200 text-teal-900 px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2"
            >
              <Printer className="w-4 h-4" /> Print / PDF
            </button>
          </div>
        </div>

        {error && (
          <p className="rounded-2xl bg-red-50 border border-red-200 p-3 text-xs text-red-800">
            Records could not be loaded. Figures are not shown rather than
            guessed.
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <Kpi
            label="Average time to acknowledge"
            value={t ? fmtMin(t.avgAckMin) : "…"}
            note={
              t ? `${t.acknowledged} of ${t.highRisk} alerts acknowledged` : ""
            }
          />
          <Kpi
            label="High-risk share of visits"
            value={
              t ? fmtPct(t.visits ? (100 * t.highRisk) / t.visits : null) : "…"
            }
            note={
              t
                ? `${t.highRisk} alerts (${t.urgent} urgent) from ${t.visits} visits`
                : ""
            }
          />
          <Kpi
            label="Coverage"
            value={t ? fmtPct(t.coveragePct) : "…"}
            note={
              t
                ? `${t.visitedWomen} of ${t.registered} registered women visited`
                : ""
            }
          />
        </div>

        <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-card">
          <h3 className="text-base font-extrabold text-teal-950 pb-4 mb-3 border-b border-gray-100">
            By village
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-gray-400 font-bold uppercase tracking-wider border-b border-gray-100">
                  <th className="py-3 px-3">Village</th>
                  <th className="py-3 px-3">Visits</th>
                  <th className="py-3 px-3">High-risk alerts</th>
                  <th className="py-3 px-3">Open now</th>
                  <th className="py-3 px-3">Avg time to acknowledge</th>
                  <th className="py-3 px-3">Coverage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {report &&
                  [...report.rows, report.totals].map((v) => (
                    <tr
                      key={v.village}
                      className={
                        v === report.totals ? "font-black bg-gray-50" : ""
                      }
                    >
                      <td className="py-3 px-3 font-extrabold text-teal-950 text-sm">
                        {v.village}
                      </td>
                      <td className="py-3 px-3 tabular-nums">{v.visits}</td>
                      <td className="py-3 px-3 tabular-nums">
                        <span
                          className={
                            v.highRisk
                              ? "text-red-600 font-bold"
                              : "text-gray-400"
                          }
                        >
                          {v.highRisk}
                        </span>
                        {v.urgent > 0 && (
                          <span className="text-gray-500">
                            {" "}
                            ({v.urgent} urgent)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 tabular-nums">{v.open}</td>
                      <td className="py-3 px-3 tabular-nums">
                        {fmtMin(v.avgAckMin)}
                      </td>
                      <td className="py-3 px-3 tabular-nums">
                        {fmtPct(v.coveragePct)}{" "}
                        <span className="text-gray-400">
                          ({v.visitedWomen}/{v.registered})
                        </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-[11px] text-gray-500">
            Coverage = registered women with at least one confirmed visit in the
            period. Risk levels come from the deterministic rule engine, not AI.
          </p>
        </div>
      </div>
    </AppShell>
  );
}

function Kpi({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-card">
      <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">
        {label}
      </span>
      <div className="text-3xl font-black text-teal-950 tabular-nums mt-1">
        {value}
      </div>
      <p className="text-xs text-gray-500 mt-1">{note}</p>
    </div>
  );
}
