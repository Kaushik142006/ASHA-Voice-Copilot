"use client";

import React, { useState, useEffect } from "react";
import { AppShell } from "@/components/ui/AppShell";
import { Users, Search, MapPin, ChevronRight, Phone } from "lucide-react";
import { EnrichedVisit } from "@/lib/db/mockStore";
import { RiskBadge } from "@/components/ui/RiskBadge";

export default function PatientsPage() {
  const [visits, setVisits] = useState<EnrichedVisit[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch("/api/anm/data?type=visits")
      .then((r) => r.json())
      .then((d) => d.visits && setVisits(d.visits))
      .catch(console.error);
  }, []);

  const filteredVisits = visits.filter(
    (v) =>
      v.patient_name.toLowerCase().includes(search.toLowerCase()) ||
      v.village_name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <AppShell mode="anm">
      <div className="space-y-6 max-w-[1400px] mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-teal-950">
              Beneficiaries & Antenatal Patients
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Registered expectant mothers with confirmed visits
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search beneficiary or village..."
              className="w-full h-11 pl-10 pr-4 bg-white border border-gray-200 rounded-2xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-gray-400 font-bold uppercase tracking-wider border-b border-gray-100">
                  <th className="py-3 px-3">Patient Name</th>
                  <th className="py-3 px-3">Village</th>
                  <th className="py-3 px-3">Supervising ASHA</th>
                  <th className="py-3 px-3">Gestation</th>
                  <th className="py-3 px-3">Latest BP</th>
                  <th className="py-3 px-3">Latest Hb</th>
                  <th className="py-3 px-3">Risk Assessment</th>
                  <th className="py-3 px-3">Last Visit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredVisits.map((v) => (
                  <tr
                    key={v.id}
                    className="hover:bg-gray-50/60 transition-colors"
                  >
                    <td className="py-3.5 px-3 font-extrabold text-teal-950 text-sm">
                      {v.patient_name}
                    </td>
                    <td className="py-3.5 px-3 text-gray-600 font-medium">
                      {v.village_name}
                    </td>
                    <td className="py-3.5 px-3 text-gray-700">{v.asha_name}</td>
                    <td className="py-3.5 px-3 text-gray-600">
                      {v.structured.gestation_months || 7} Months
                    </td>
                    <td className="py-3.5 px-3 font-mono font-bold tabular-nums text-gray-800">
                      {v.structured.bp_systolic && v.structured.bp_diastolic
                        ? `${v.structured.bp_systolic}/${v.structured.bp_diastolic}`
                        : "—"}
                    </td>
                    <td className="py-3.5 px-3 font-mono font-bold tabular-nums text-gray-800">
                      {v.structured.hemoglobin || "—"}
                    </td>
                    <td className="py-3.5 px-3">
                      <RiskBadge
                        level={
                          (v.risk_level as "Normal" | "Refer" | "Urgent") ||
                          "Normal"
                        }
                        size="sm"
                      />
                    </td>
                    <td className="py-3.5 px-3 font-semibold text-gray-500 tabular-nums">
                      {new Date(v.visit_date).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
