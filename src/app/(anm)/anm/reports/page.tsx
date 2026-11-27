"use client";

import React, { useState } from "react";
import { AppShell } from "@/components/ui/AppShell";
import { Download, TrendingUp, Calendar, Filter, FileSpreadsheet, MapPin } from "lucide-react";
import { Card } from "@/components/ui/Card";

export default function ReportsPage() {
  const [downloading, setDownloading] = useState(false);

  const villageMetrics = [
    { village: "Rampur",  visits: 18, highRisk: 2, ackAvgMin: "4.2 min", compliance: "98%" },
    { village: "Shirur",  visits: 12, highRisk: 1, ackAvgMin: "6.5 min", compliance: "95%" },
    { village: "Wadgaon", visits: 14, highRisk: 2, ackAvgMin: "3.8 min", compliance: "97%" },
    { village: "Nimgaon", visits: 9,  highRisk: 0, ackAvgMin: "—",       compliance: "100%" },
    { village: "Kharda",  visits: 8,  highRisk: 0, ackAvgMin: "—",       compliance: "100%" },
  ];

  const handleExportCsv = () => {
    setDownloading(true);
    setTimeout(() => {
      const csvContent =
        "data:text/csv;charset=utf-8," +
        "Village,Visits,HighRiskCases,AvgAckTime,ComplianceRate\n" +
        villageMetrics.map((v) => `${v.village},${v.visits},${v.highRisk},${v.ackAvgMin},${v.compliance}`).join("\n");
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `anm_phc_rampur_monthly_report_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setDownloading(false);
    }, 800);
  };

  return (
    <AppShell mode="anm">
      <div className="space-y-6 max-w-[1400px] mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-teal-950">Analytics & Government Reports</h1>
            <p className="text-xs text-gray-500 mt-0.5">PMSMA / MoHFW antenatal coverage & alert-to-action performance</p>
          </div>

          <button
            onClick={handleExportCsv}
            disabled={downloading}
            className="bg-teal-800 hover:bg-teal-700 text-white px-4 py-2.5 rounded-2xl text-xs font-bold shadow-sm flex items-center gap-2 active:scale-95 transition-all"
          >
            <Download className="w-4 h-4" />
            <span>{downloading ? "Generating..." : "Export Official CSV Report"}</span>
          </button>
        </div>

        {/* Highlight KPI cards for Reports */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-card">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">
              Average Alert-To-Acknowledge Time
            </span>
            <div className="text-3xl font-black text-teal-950 tabular-nums mt-1">
              4.8 min
            </div>
            <p className="text-xs text-green-700 mt-1 font-semibold">
              ↓ 1.2 min faster than district average
            </p>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-card">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">
              Weekly High-Risk Ratio
            </span>
            <div className="text-3xl font-black text-teal-950 tabular-nums mt-1">
              8.2%
            </div>
            <p className="text-xs text-gray-500 mt-1">
              5 flagged cases out of 61 visits
            </p>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-card">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">
              PMSMA Protocol Compliance
            </span>
            <div className="text-3xl font-black text-teal-950 tabular-nums mt-1">
              98.4%
            </div>
            <p className="text-xs text-green-700 mt-1 font-semibold">
              ✓ All high-risk visits documented
            </p>
          </div>
        </div>

        {/* Village Breakdown Table */}
        <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-card">
          <div className="pb-4 mb-3 border-b border-gray-100 flex items-center justify-between">
            <h3 className="text-base font-extrabold text-teal-950">Sub-Centre Village Comparison</h3>
            <span className="text-xs text-gray-400 font-medium">Pune District, PHC Rampur</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-gray-400 font-bold uppercase tracking-wider border-b border-gray-100">
                  <th className="py-3 px-3">Village</th>
                  <th className="py-3 px-3">Monthly Visits</th>
                  <th className="py-3 px-3">High Risk Cases</th>
                  <th className="py-3 px-3">Avg Ack Time</th>
                  <th className="py-3 px-3">ANC Protocol Compliance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {villageMetrics.map((v) => (
                  <tr key={v.village} className="hover:bg-gray-50/60 transition-colors">
                    <td className="py-3.5 px-3 font-extrabold text-teal-950 text-sm">
                      {v.village}
                    </td>
                    <td className="py-3.5 px-3 font-bold tabular-nums text-gray-800">
                      {v.visits}
                    </td>
                    <td className="py-3.5 px-3 font-bold tabular-nums text-gray-800">
                      <span className={v.highRisk > 0 ? "text-red-600" : "text-gray-400"}>
                        {v.highRisk}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 font-medium text-gray-600 tabular-nums">
                      {v.ackAvgMin}
                    </td>
                    <td className="py-3.5 px-3 font-bold text-green-700 tabular-nums">
                      {v.compliance}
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
