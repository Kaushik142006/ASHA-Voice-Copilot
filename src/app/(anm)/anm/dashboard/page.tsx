"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Users,
  Home,
  AlertTriangle,
  CheckCircle,
  ChevronRight,
  MapPin,
} from "lucide-react";
import { ImpactPanel } from "@/components/anm/ImpactPanel";
import type { ImpactRecords } from "@/lib/anm/impact";
import { AppShell } from "@/components/ui/AppShell";
import { KpiCard } from "@/components/ui/KpiCard";
import { RiskBadge } from "@/components/ui/RiskBadge";
import { DonutChart } from "@/components/ui/DonutChart";
import { EnrichedAlert, EnrichedVisit } from "@/lib/db/mockStore";
import { CaseDetailDrawer } from "@/components/anm/CaseDetailDrawer";
import { useLiveRecords } from "@/lib/realtime/useLiveRecords";

export default function AnmDashboardPage() {
  const [impactSnapshot, setImpactSnapshot] = useState<{
    records: ImpactRecords;
    asOf: string;
  } | null>(null);
  const [alerts, setAlerts] = useState<EnrichedAlert[]>([]);
  const [visits, setVisits] = useState<EnrichedVisit[]>([]);
  const [selectedAlert, setSelectedAlert] = useState<EnrichedAlert | null>(
    null,
  );
  const [kpis, setKpis] = useState({
    totalBeneficiaries: 0,
    visitsThisMonth: 0,
    highRiskCases: 0,
    syncSuccessRate: 0,
  });
  const [loadError, setLoadError] = useState(false);
  const [storage, setStorage] = useState<"memory" | "supabase" | null>(null);
  const [showToast, setShowToast] = useState<{
    message: string;
    level: string;
  } | null>(null);

  // Alert ids already shown; a new Refer/Urgent id after the first load raises a toast.
  const seenAlerts = useRef<Set<string> | null>(null);
  const loadData = async () => {
    try {
      const res = await fetch("/api/anm/data", { cache: "no-store" });
      if (!res.ok) throw new Error("Dashboard unavailable");
      const data = await res.json();
      setLoadError(false);
      setImpactSnapshot({
        records: {
          visits: data.visits ?? [],
          alerts: data.alerts ?? [],
          beneficiaries: data.beneficiaries ?? [],
        },
        asOf: data.generated_at,
      });
      if (data.alerts) {
        const list = data.alerts as EnrichedAlert[];
        const seen = seenAlerts.current;
        const fresh = seen
          ? list.filter((a) => !seen.has(a.id) && a.status === "new")
          : [];
        seenAlerts.current = new Set(list.map((a) => a.id));
        setAlerts(list);
        if (fresh.length) {
          const top = fresh.find((a) => a.level === "Urgent") ?? fresh[0];
          setShowToast({
            message: `New High-Risk Alert: ${top.patient_name} (${top.level})`,
            level: top.level,
          });
          setTimeout(() => setShowToast(null), 5000);
        }
      }
      if (data.visits) setVisits(data.visits);
      if (data.kpis) setKpis(data.kpis);
      if (data.storage) setStorage(data.storage);
    } catch {
      setLoadError(true);
    }
  };

  useEffect(() => {
    loadData();
  }, []);
  useLiveRecords(loadData);

  const [updating, setUpdating] = useState(false);
  const [actionError, setActionError] = useState("");
  const updateAlert = async (
    alertId: string,
    action: "acknowledge" | "refer" | "close",
  ) => {
    if (updating) return;
    setUpdating(true);
    setActionError("");
    try {
      const response = await fetch("/api/visits/confirm", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ alert_id: alertId, action }),
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (!data.alert?.status) throw new Error();
      await loadData();
      if (action === "close") setSelectedAlert(null);
      else
        setSelectedAlert((prev) => (prev ? { ...prev, ...data.alert } : null));
    } catch {
      setActionError(
        "The action was not confirmed by the server. Please retry.",
      );
    } finally {
      setUpdating(false);
    }
  };
  const handleAcknowledgeAlert = (id: string) =>
    void updateAlert(id, "acknowledge");
  const handleReferAlert = (id: string) => void updateAlert(id, "refer");
  const handleCloseAlert = (id: string) => void updateAlert(id, "close");

  // Donut chart calculations
  const stateOverviewData = [
    {
      name: "Normal",
      value: visits.filter((v) => v.risk_level === "Normal").length,
      color: "#16A34A",
    },
    {
      name: "Refer",
      value: visits.filter((v) => v.risk_level === "Refer").length,
      color: "#D97706",
    },
    {
      name: "Urgent",
      value: visits.filter((v) => v.risk_level === "Urgent").length,
      color: "#DC2626",
    },
  ];
  const languageDistData = [
    { code: "mr", name: "Marathi", color: "#0F766E" },
    { code: "kn", name: "Kannada", color: "#0EA5E9" },
    { code: "hi", name: "Hindi", color: "#8B5CF6" },
    { code: "ta", name: "Tamil", color: "#EC4899" },
  ].map((l) => ({
    ...l,
    value: visits.filter((v) => v.language === l.code).length,
  }));
  const percentage = (name: string) =>
    visits.length
      ? Math.round(
          (100 * (stateOverviewData.find((d) => d.name === name)?.value ?? 0)) /
            visits.length,
        )
      : 0;

  return (
    <AppShell mode="anm" liveAlertCount={kpis.highRiskCases}>
      {/* Realtime Toast notification */}
      {showToast && (
        <div className="fixed top-6 right-8 z-50 animate-in slide-in-from-top duration-300">
          <div className="bg-red-600 text-white px-5 py-3.5 rounded-2xl shadow-xl flex items-center gap-3 border border-red-500">
            <span className="w-2.5 h-2.5 rounded-full bg-white animate-ping" />
            <div className="text-xs font-bold">{showToast.message}</div>
          </div>
        </div>
      )}

      <div className="space-y-6 max-w-[1400px] mx-auto">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Demo workspace · fictional data · alerts appear on this dashboard; no
          SMS is sent.{" "}
          {storage === "supabase"
            ? "Records are saved in the database."
            : storage === "memory"
              ? "Records are kept in server memory and reset on restart."
              : ""}
        </div>
        {loadError && (
          <div
            role="status"
            className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm"
          >
            Unable to refresh. Showing the last received records.{" "}
            <button className="underline" onClick={() => void loadData()}>
              Retry
            </button>
          </div>
        )}
        {/* ——— Four Pastel Tinted KPI Cards (Matching /reference/dashboard.png) ——— */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <KpiCard
            variant="blue"
            icon={<Users className="w-7 h-7" />}
            value={kpis.totalBeneficiaries}
            label="Total Beneficiaries"
          />
          <KpiCard
            variant="sky"
            icon={<Home className="w-7 h-7" />}
            value={kpis.visitsThisMonth}
            label="Visits This Month"
          />
          <KpiCard
            variant="red"
            icon={<AlertTriangle className="w-7 h-7" />}
            value={kpis.highRiskCases}
            label="High Risk Cases"
          />
          <KpiCard
            variant="mint"
            icon={<CheckCircle className="w-7 h-7" />}
            value={`${kpis.syncSuccessRate}%`}
            label="Sync Success Rate"
          />
        </div>

        <ImpactPanel
          records={impactSnapshot?.records ?? null}
          asOf={impactSnapshot?.asOf ?? null}
          stale={loadError}
        />

        {/* ——— Row 2: High Risk Alerts Panel & Visit Coverage / Recorded readings ——— */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Red-Tinted "High Risk Alerts" Panel (Matches Visual Reference) */}
          <div className="lg:col-span-5 bg-[#FFF5F5] rounded-3xl p-6 border border-rose-100 shadow-card flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 mb-3 border-b border-rose-100/80">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <h2 className="text-base font-extrabold text-rose-950">
                    High Risk Alerts
                  </h2>
                </div>
                <Link
                  href="/anm/alerts"
                  className="text-xs font-bold text-rose-700 hover:text-rose-900 bg-white px-3 py-1.5 rounded-full border border-rose-200 shadow-xs flex items-center gap-1"
                >
                  <span>View All</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Alerts Timeline Rows with chevron */}
              <div className="space-y-3">
                {alerts.slice(0, 3).map((a) => (
                  <div
                    key={a.id}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelectedAlert(a);
                      }
                    }}
                    onClick={() => setSelectedAlert(a)}
                    className="bg-white/90 hover:bg-white p-4 rounded-2xl border border-rose-100/70 shadow-xs flex items-center justify-between cursor-pointer transition-all active:scale-98"
                  >
                    <div className="flex items-start gap-3">
                      <div className="text-left w-16 flex-shrink-0 pt-0.5">
                        <span className="text-xs font-bold text-gray-800 tabular-nums block">
                          {new Date(a.created_at).toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        <span className="text-[10px] text-gray-400">
                          {new Date(a.created_at).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                          })}
                        </span>
                      </div>

                      <div className="h-9 w-0.5 bg-rose-200 rounded-full flex-shrink-0" />

                      <div>
                        <span className="text-sm font-bold text-gray-900 block leading-tight">
                          {a.patient_name}
                        </span>
                        <span className="text-xs text-gray-500 mt-0.5 block">
                          {a.village_name} · {a.gestation_months ?? "—"} Months
                          · BP {a.bp_systolic ?? "—"}/{a.bp_diastolic ?? "—"} ·
                          Hb {a.hemoglobin ?? "—"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <RiskBadge
                        ruleVersion={a.rule_version}
                        level={a.level as "Normal" | "Refer" | "Urgent"}
                        size="sm"
                      />
                      <ChevronRight className="w-4 h-4 text-gray-300" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 text-center">
              <span className="text-[11px] text-gray-400 font-medium">
                Flags only. Does not diagnose.
              </span>
            </div>
          </div>

          {/* Right: Visit Coverage Card (Stylized Region Map) + Recorded readings Donut */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-gray-100 shadow-card flex flex-col justify-between">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-teal-700" />
                <h2 className="text-base font-extrabold text-teal-950">
                  Visit Coverage
                </h2>
              </div>
              <span className="text-xs bg-gray-50 border border-gray-200 text-gray-600 px-3 py-1 rounded-full font-semibold">
                Demo records
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-7 rounded-2xl border border-teal-100 bg-teal-50/50 p-5 space-y-4">
                <p className="text-sm font-semibold text-teal-950">
                  Visits by village
                </p>
                {[...new Set(visits.map((v) => v.village_name))].map(
                  (village) => (
                    <div
                      key={village}
                      className="flex justify-between text-sm border-b border-teal-100 pb-2"
                    >
                      <span>{village}</span>
                      <strong>
                        {
                          visits.filter((v) => v.village_name === village)
                            .length
                        }
                      </strong>
                    </div>
                  ),
                )}
                {!visits.length && (
                  <p className="text-sm text-gray-500">No visits received.</p>
                )}
              </div>

              {/* Recorded readings Donut side */}
              <div className="md:col-span-5 flex flex-col items-center text-center pl-2">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                  Recorded readings
                </span>

                <DonutChart
                  data={stateOverviewData}
                  centerValue={`${percentage("Normal")}%`}
                  centerLabel="No flag"
                  size={140}
                />

                <div className="space-y-1.5 text-xs w-full mt-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" />
                      <span className="text-gray-600 font-medium">No flag</span>
                    </div>
                    <span className="font-extrabold tabular-nums text-gray-900">
                      {percentage("Normal")} %
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" />
                      <span className="text-gray-600 font-medium">Refer</span>
                    </div>
                    <span className="font-extrabold tabular-nums text-gray-900">
                      {percentage("Refer")} %
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" />
                      <span className="text-gray-600 font-medium">Urgent</span>
                    </div>
                    <span className="font-extrabold tabular-nums text-gray-900">
                      {percentage("Urgent")} %
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ——— Row 3: Clean Recent Visits Table & Language Distribution Donut ——— */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Recent Visits Table */}
          <div className="lg:col-span-8 bg-white rounded-3xl p-6 border border-gray-100 shadow-card">
            <div className="flex items-center justify-between pb-4 mb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-teal-50 text-teal-800 flex items-center justify-center font-bold">
                  📋
                </div>
                <h2 className="text-base font-extrabold text-teal-950">
                  Recent Visits
                </h2>
              </div>
              <Link
                href="/anm/patients"
                className="text-xs font-bold text-teal-700 hover:text-teal-900 flex items-center gap-1"
              >
                <span>View All</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-gray-400 font-bold uppercase tracking-wider border-b border-gray-100">
                    <th className="py-3 px-3">Time</th>
                    <th className="py-3 px-3">ASHA Worker</th>
                    <th className="py-3 px-3">Beneficiary</th>
                    <th className="py-3 px-3">Village</th>
                    <th className="py-3 px-3">Gestation</th>
                    <th className="py-3 px-3">BP</th>
                    <th className="py-3 px-3">Hb</th>
                    <th className="py-3 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {visits.slice(0, 5).map((v) => {
                    const bp =
                      v.structured.bp_systolic && v.structured.bp_diastolic
                        ? `${v.structured.bp_systolic}/${v.structured.bp_diastolic}`
                        : "—";
                    const hb = v.structured.hemoglobin || "—";
                    const level = v.risk_level || "Normal";

                    return (
                      <tr
                        key={v.id}
                        className="hover:bg-gray-50/60 transition-colors"
                      >
                        <td className="py-3 px-3 font-semibold text-gray-700 tabular-nums">
                          {new Date(v.visit_date).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="py-3 px-3 font-semibold text-gray-800">
                          {v.asha_name}
                        </td>
                        <td className="py-3 px-3 font-extrabold text-teal-950">
                          {v.patient_name}
                        </td>
                        <td className="py-3 px-3 text-gray-500">
                          {v.village_name}
                        </td>
                        <td className="py-3 px-3 text-gray-600">
                          {v.structured.gestation_months ?? "—"} Months
                        </td>
                        <td className="py-3 px-3 font-bold font-mono tabular-nums text-gray-800">
                          {bp}
                        </td>
                        <td className="py-3 px-3 font-bold font-mono tabular-nums text-gray-800">
                          {hb}
                        </td>
                        <td className="py-3 px-3">
                          <RiskBadge
                            incomplete={v.assessment_incomplete}
                            level={level as "Normal" | "Refer" | "Urgent"}
                            size="sm"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Language Distribution Card */}
          <div className="lg:col-span-4 bg-white rounded-3xl p-6 border border-gray-100 shadow-card flex flex-col justify-between">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <h2 className="text-base font-extrabold text-teal-950">
                Language Distribution
              </h2>
              <span className="text-xs text-gray-400 font-medium">
                All visits
              </span>
            </div>

            <div className="flex flex-col items-center text-center my-auto py-4">
              <DonutChart
                data={languageDistData}
                centerValue={String(visits.length)}
                centerLabel="Total Visits"
                size={150}
              />

              <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs w-full mt-4">
                {languageDistData.map((d) => (
                  <div
                    key={d.name}
                    className="flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: d.color }}
                      />
                      <span className="text-gray-600 font-medium">
                        {d.name}
                      </span>
                    </div>
                    <span className="font-extrabold tabular-nums text-gray-900">
                      {d.value} visits
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 text-center text-[11px] text-gray-400">
              Demo data · counts reflect the records shown
            </div>
          </div>
        </div>
      </div>

      {/* Case Detail Drawer */}
      <CaseDetailDrawer
        alert={selectedAlert}
        onClose={() => setSelectedAlert(null)}
        onAcknowledge={handleAcknowledgeAlert}
        onRefer={handleReferAlert}
        onCloseCase={handleCloseAlert}
        busy={updating}
        actionError={actionError}
      />
    </AppShell>
  );
}
