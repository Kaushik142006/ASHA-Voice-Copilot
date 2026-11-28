"use client";

import React, { useState, useEffect } from "react";
import { AppShell } from "@/components/ui/AppShell";
import { RiskBadge } from "@/components/ui/RiskBadge";
import { StatusPill } from "@/components/ui/StatusPill";
import { CaseDetailDrawer } from "@/components/anm/CaseDetailDrawer";
import { EnrichedAlert } from "@/lib/db/mockStore";
import { useLiveRecords } from "@/lib/realtime/useLiveRecords";
import {
  Search,
  Filter,
  Clock,
  ChevronRight,
  AlertTriangle,
} from "lucide-react";

export default function AlertsInboxPage() {
  const [alerts, setAlerts] = useState<EnrichedAlert[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [selectedAlert, setSelectedAlert] = useState<EnrichedAlert | null>(
    null,
  );

  const loadAlerts = async () => {
    try {
      const res = await fetch("/api/anm/data?type=alerts", {
        cache: "no-store",
      });
      const data = await res.json();
      if (data.alerts) setAlerts(data.alerts);
    } catch {
      // Keep the last list; the next live change or poll retries.
    }
  };

  // Deep link from the Telegram message: /anm/alerts?alert=<id> opens that case.
  const [deepLink] = useState(() =>
    typeof window === "undefined"
      ? null
      : new URLSearchParams(window.location.search).get("alert"),
  );
  useEffect(() => {
    loadAlerts();
  }, []);
  useEffect(() => {
    if (!deepLink || selectedAlert) return;
    const target = alerts.find((a) => a.id === deepLink);
    if (target) setSelectedAlert(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alerts, deepLink]);
  useLiveRecords(loadAlerts);

  const filteredAlerts = alerts.filter((a) => {
    if (filter === "all") return true;
    if (filter === "urgent") return a.level === "Urgent";
    if (filter === "refer") return a.level === "Refer";
    if (filter === "acknowledged") return a.status === "acknowledged";
    if (filter === "closed") return a.status === "closed";
    return true;
  });

  return (
    <AppShell mode="anm">
      <div className="space-y-6 max-w-[1400px] mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-teal-950">
              High Risk Alerts Inbox
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Real-time flagged cases awaiting ANM review
            </p>
          </div>

          {/* Filter Chips */}
          <div className="flex flex-wrap gap-2">
            {[
              { id: "all", label: `All (${alerts.length})` },
              {
                id: "urgent",
                label: "Urgent",
                count: alerts.filter((a) => a.level === "Urgent").length,
              },
              {
                id: "refer",
                label: "Refer",
                count: alerts.filter((a) => a.level === "Refer").length,
              },
              { id: "acknowledged", label: "Acknowledged" },
              { id: "closed", label: "Closed" },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                  filter === f.id
                    ? "bg-teal-800 text-white shadow-xs"
                    : "bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Alerts Table */}
        <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-gray-400 font-bold uppercase tracking-wider border-b border-gray-100">
                  <th className="py-3 px-3">Time Flagged</th>
                  <th className="py-3 px-3">Patient</th>
                  <th className="py-3 px-3">Village</th>
                  <th className="py-3 px-3">ASHA Worker</th>
                  <th className="py-3 px-3">BP</th>
                  <th className="py-3 px-3">Hb</th>
                  <th className="py-3 px-3">Risk Level</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredAlerts.map((a) => (
                  <tr
                    key={a.id}
                    onClick={() => setSelectedAlert(a)}
                    className="hover:bg-gray-50/70 transition-colors cursor-pointer"
                  >
                    <td className="py-4 px-3 font-semibold text-gray-700 tabular-nums">
                      {new Date(a.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="py-4 px-3 font-extrabold text-teal-950 text-sm">
                      {a.patient_name}
                    </td>
                    <td className="py-4 px-3 text-gray-600 font-medium">
                      {a.village_name}
                    </td>
                    <td className="py-4 px-3 text-gray-600">{a.asha_name}</td>
                    <td className="py-4 px-3 font-mono font-bold tabular-nums text-gray-900">
                      {a.bp_systolic && a.bp_diastolic
                        ? `${a.bp_systolic}/${a.bp_diastolic}`
                        : "—"}
                    </td>
                    <td className="py-4 px-3 font-mono font-bold tabular-nums text-gray-900">
                      {a.hemoglobin || "—"}
                    </td>
                    <td className="py-4 px-3">
                      <RiskBadge
                        ruleVersion={a.rule_version}
                        level={a.level as "Normal" | "Refer" | "Urgent"}
                        size="sm"
                      />
                    </td>
                    <td className="py-4 px-3">
                      <StatusPill
                        status={
                          a.status as
                            "new" | "acknowledged" | "referred" | "closed"
                        }
                        label={a.status}
                      />
                    </td>
                    <td className="py-4 px-3 text-right">
                      <button className="text-teal-700 hover:text-teal-900 font-bold flex items-center gap-1 ml-auto">
                        <span>Details</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <CaseDetailDrawer
        alert={selectedAlert}
        onClose={() => setSelectedAlert(null)}
        onAcknowledge={async (id) => {
          await fetch("/api/visits/confirm", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ alert_id: id, action: "acknowledge" }),
          });
          loadAlerts();
          if (selectedAlert)
            setSelectedAlert({ ...selectedAlert, status: "acknowledged" });
        }}
        onRefer={async (id) => {
          await fetch("/api/visits/confirm", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ alert_id: id, action: "refer" }),
          });
          loadAlerts();
          if (selectedAlert)
            setSelectedAlert({ ...selectedAlert, status: "referred" });
        }}
        onCloseCase={async (id) => {
          await fetch("/api/visits/confirm", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ alert_id: id, action: "close" }),
          });
          loadAlerts();
          setSelectedAlert(null);
        }}
      />
    </AppShell>
  );
}
