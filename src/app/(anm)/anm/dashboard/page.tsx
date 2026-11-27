"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Users,
  Home,
  AlertTriangle,
  CheckCircle,
  ChevronRight,
  MapPin,
  Clock,
  ArrowUpRight,
  TrendingUp,
} from "lucide-react";
import { AppShell } from "@/components/ui/AppShell";
import { KpiCard } from "@/components/ui/KpiCard";
import { Card } from "@/components/ui/Card";
import { RiskBadge } from "@/components/ui/RiskBadge";
import { DonutChart } from "@/components/ui/DonutChart";
import { EnrichedAlert, EnrichedVisit } from "@/lib/db/mockStore";
import { CaseDetailDrawer } from "@/components/anm/CaseDetailDrawer";
import { realtimeHub } from "@/lib/realtime/hub";

export default function AnmDashboardPage() {
  const [alerts, setAlerts] = useState<EnrichedAlert[]>([]);
  const [visits, setVisits] = useState<EnrichedVisit[]>([]);
  const [selectedAlert, setSelectedAlert] = useState<EnrichedAlert | null>(null);
  const [kpis, setKpis] = useState({
    totalBeneficiaries: 247,
    visitsThisMonth: 48,
    highRiskCases: 3,
    syncSuccessRate: 100,
  });
  const [showToast, setShowToast] = useState<{ message: string; level: string } | null>(null);

  // Load initial seeded data
  const loadData = async () => {
    try {
      const res = await fetch("/api/anm/data");
      const data = await res.json();
      if (data.alerts) setAlerts(data.alerts);
      if (data.visits) setVisits(data.visits);
      if (data.kpis) setKpis(data.kpis);
    } catch (e) {
      console.error("Failed to load dashboard data", e);
    }
  };

  useEffect(() => {
    loadData();

    // Subscribe to realtime visit confirmation events
    const unsub = realtimeHub.subscribe((event) => {
      if (event.type === "VISIT_CONFIRMED") {
        const payload = event.payload as { visit: EnrichedVisit; alert?: EnrichedAlert };
        if (payload.alert) {
          setAlerts((prev) => [payload.alert!, ...prev]);
          setKpis((prev) => ({
            ...prev,
            highRiskCases: prev.highRiskCases + 1,
            visitsThisMonth: prev.visitsThisMonth + 1,
          }));

          // Trigger Live Realtime Toast
          setShowToast({
            message: `New High-Risk Alert: ${payload.alert.patient_name} (${payload.alert.level})`,
            level: payload.alert.level,
          });
          setTimeout(() => setShowToast(null), 5000);
        }
      } else if (event.type === "ALERT_STATUS_CHANGED" || event.type === "ALERT_UPDATE") {
        loadData();
      }
    });

    return unsub;
  }, []);

  const handleAcknowledgeAlert = async (alertId: string) => {
    try {
      await fetch("/api/visits/confirm", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alert_id: alertId, action: "acknowledge" }),
      });
      loadData();
      if (selectedAlert) {
        setSelectedAlert({ ...selectedAlert, status: "acknowledged" });
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleReferAlert = async (alertId: string) => {
    try {
      await fetch("/api/visits/confirm", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alert_id: alertId, action: "refer" }),
      });
      loadData();
      if (selectedAlert) setSelectedAlert({ ...selectedAlert, status: "referred" });
    } catch (e) {
      console.error(e);
    }
  };

  const handleCloseAlert = async (alertId: string) => {
    try {
      await fetch("/api/visits/confirm", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alert_id: alertId, action: "close" }),
      });
      loadData();
      setSelectedAlert(null);
    } catch (e) {
      console.error(e);
    }
  };

  // Donut chart calculations
  const stateOverviewData = [
    { name: "Normal", value: 92, color: "#16A34A" },
    { name: "Refer",  value: 5,  color: "#D97706" },
    { name: "Urgent", value: 3,  color: "#DC2626" },
  ];

  const languageDistData = [
    { name: "Marathi", value: 32, color: "#0F766E" },
    { name: "Kannada", value: 28, color: "#0EA5E9" },
    { name: "Hindi",   value: 25, color: "#8B5CF6" },
    { name: "Tamil",   value: 15, color: "#EC4899" },
  ];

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
        {/* ——— Four Pastel Tinted KPI Cards (Matching /reference/dashboard.png) ——— */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <KpiCard
            variant="blue"
            icon={<Users className="w-7 h-7" />}
            value={kpis.totalBeneficiaries}
            label="Total Beneficiaries"
            delta="5%"
            deltaUp
          />
          <KpiCard
            variant="sky"
            icon={<Home className="w-7 h-7" />}
            value={kpis.visitsThisMonth}
            label="Visits This Month"
            delta="12%"
            deltaUp
          />
          <KpiCard
            variant="red"
            icon={<AlertTriangle className="w-7 h-7" />}
            value={kpis.highRiskCases}
            label="High Risk Cases"
            delta="1"
            deltaUp
          />
          <KpiCard
            variant="mint"
            icon={<CheckCircle className="w-7 h-7" />}
            value={`${kpis.syncSuccessRate}%`}
            label="Sync Success Rate"
            delta="0%"
            deltaUp
          />
        </div>

        {/* ——— Row 2: High Risk Alerts Panel & Visit Coverage / State Overview ——— */}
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
                    onClick={() => setSelectedAlert(a)}
                    className="bg-white/90 hover:bg-white p-4 rounded-2xl border border-rose-100/70 shadow-xs flex items-center justify-between cursor-pointer transition-all active:scale-98"
                  >
                    <div className="flex items-start gap-3">
                      <div className="text-left w-16 flex-shrink-0 pt-0.5">
                        <span className="text-xs font-bold text-gray-800 tabular-nums block">
                          10:24 AM
                        </span>
                        <span className="text-[10px] text-gray-400">Today</span>
                      </div>

                      <div className="h-9 w-0.5 bg-rose-200 rounded-full flex-shrink-0" />

                      <div>
                        <span className="text-sm font-bold text-gray-900 block leading-tight">
                          {a.patient_name}
                        </span>
                        <span className="text-xs text-gray-500 mt-0.5 block">
                          {a.village_name} · {a.gestation_months || 7} Months · BP {a.bp_systolic || 135}/{a.bp_diastolic || 88} · Hb {a.hemoglobin || 8.2}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <RiskBadge level={a.level as "Normal" | "Refer" | "Urgent"} size="sm" />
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

          {/* Right: Visit Coverage Card (Stylized Region Map) + State Overview Donut */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-gray-100 shadow-card flex flex-col justify-between">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-teal-700" />
                <h2 className="text-base font-extrabold text-teal-950">
                  Visit Coverage
                </h2>
              </div>
              <span className="text-xs bg-gray-50 border border-gray-200 text-gray-600 px-3 py-1 rounded-full font-semibold">
                Last 30 Days ▾
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              {/* Stylized Region Map with colored risk pins & interactive tooltip */}
              <div className="md:col-span-7 relative h-64 bg-[#EAF5F4] rounded-2xl border border-teal-100/70 overflow-hidden flex items-center justify-center p-4">
                {/* Stylized geometric district polygon background */}
                <svg viewBox="0 0 300 240" className="w-full h-full text-teal-200/50 fill-current opacity-70">
                  <path d="M 40 40 Q 90 20, 160 30 Q 240 40, 270 90 Q 280 170, 220 210 Q 140 230, 80 200 Q 20 150, 40 40 Z" />
                </svg>

                {/* Village Risk Pins near Pune */}
                {/* 1. Rampur Pin (Normal green) */}
                <div className="absolute top-16 left-16 flex items-center gap-1 group cursor-pointer">
                  <div className="w-3.5 h-3.5 rounded-full bg-green-500 ring-4 ring-green-200/80 shadow-md" />
                  <span className="text-[10px] font-bold text-teal-900 bg-white/90 px-1.5 py-0.5 rounded shadow-xs">
                    Rampur
                  </span>
                </div>

                {/* 2. Shirur Pin (Amber refer) */}
                <div className="absolute bottom-16 left-28 flex items-center gap-1 group cursor-pointer">
                  <div className="w-3.5 h-3.5 rounded-full bg-amber-500 ring-4 ring-amber-200/80 shadow-md" />
                  <span className="text-[10px] font-bold text-teal-900 bg-white/90 px-1.5 py-0.5 rounded shadow-xs">
                    Shirur
                  </span>
                </div>

                {/* 3. Nimgaon Pin (Normal green) */}
                <div className="absolute bottom-20 right-20 flex items-center gap-1 group cursor-pointer">
                  <div className="w-3.5 h-3.5 rounded-full bg-green-500 ring-4 ring-green-200/80 shadow-md" />
                  <span className="text-[10px] font-bold text-teal-900 bg-white/90 px-1.5 py-0.5 rounded shadow-xs">
                    Nimgaon
                  </span>
                </div>

                {/* 4. Wadgaon Pin (Active Tooltip matching reference) */}
                <div className="absolute top-12 right-24 z-10">
                  {/* Tooltip Card */}
                  <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-2.5 text-left mb-1.5 min-w-[120px] animate-bounce [animation-duration:3s]">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                      <span className="text-xs font-bold text-gray-900">Wadgaon</span>
                    </div>
                    <span className="text-[11px] text-gray-500 font-medium block mt-0.5">
                      2 High Risk Cases
                    </span>
                  </div>
                  {/* Pin dot */}
                  <div className="w-4 h-4 rounded-full bg-red-600 ring-4 ring-red-300 animate-pulse mx-auto" />
                </div>
              </div>

              {/* State Overview Donut side */}
              <div className="md:col-span-5 flex flex-col items-center text-center pl-2">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                  State Overview
                </span>

                <DonutChart
                  data={stateOverviewData}
                  centerValue="92%"
                  centerLabel="Visits Completed"
                  size={140}
                />

                <div className="space-y-1.5 text-xs w-full mt-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" />
                      <span className="text-gray-600 font-medium">Normal</span>
                    </div>
                    <span className="font-extrabold tabular-nums text-gray-900">92%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" />
                      <span className="text-gray-600 font-medium">Refer</span>
                    </div>
                    <span className="font-extrabold tabular-nums text-gray-900">5%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" />
                      <span className="text-gray-600 font-medium">Urgent</span>
                    </div>
                    <span className="font-extrabold tabular-nums text-gray-900">3%</span>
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
                    const bp = v.structured.bp_systolic && v.structured.bp_diastolic
                      ? `${v.structured.bp_systolic}/${v.structured.bp_diastolic}`
                      : "—";
                    const hb = v.structured.hemoglobin || "—";
                    const level = v.risk_level || "Normal";

                    return (
                      <tr key={v.id} className="hover:bg-gray-50/60 transition-colors">
                        <td className="py-3 px-3 font-semibold text-gray-700 tabular-nums">
                          {new Date(v.visit_date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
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
                          {v.structured.gestation_months || 7} Months
                        </td>
                        <td className="py-3 px-3 font-bold font-mono tabular-nums text-gray-800">
                          {bp}
                        </td>
                        <td className="py-3 px-3 font-bold font-mono tabular-nums text-gray-800">
                          {hb}
                        </td>
                        <td className="py-3 px-3">
                          <RiskBadge level={level as "Normal" | "Refer" | "Urgent"} size="sm" />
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
              <span className="text-xs text-gray-400 font-medium">All visits</span>
            </div>

            <div className="flex flex-col items-center text-center my-auto py-4">
              <DonutChart
                data={languageDistData}
                centerValue="1.2K"
                centerLabel="Total Visits"
                size={150}
              />

              <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs w-full mt-4">
                {languageDistData.map((d) => (
                  <div key={d.name} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                      <span className="text-gray-600 font-medium">{d.name}</span>
                    </div>
                    <span className="font-extrabold tabular-nums text-gray-900">{d.value}%</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 text-center text-[11px] text-gray-400">
              Multilingual ASHA Home Visit Dictations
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
      />
    </AppShell>
  );
}
