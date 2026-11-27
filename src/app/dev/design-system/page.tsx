"use client";
import { AppShell } from "@/components/ui/AppShell";
import { KpiCard } from "@/components/ui/KpiCard";
import { Card } from "@/components/ui/Card";
import { RiskBadge } from "@/components/ui/RiskBadge";
import { StatusPill } from "@/components/ui/StatusPill";
import { SyncPill } from "@/components/ui/SyncPill";
import { DataTable } from "@/components/ui/DataTable";
import { DonutChart } from "@/components/ui/DonutChart";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { KpiCardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { Users, Home, AlertTriangle, CheckCircle } from "lucide-react";
import { useState } from "react";

const MOCK_TABLE_DATA = [
  { time: "10:24 AM", asha: "Rupali P.", patient: "Sunita Shinde", village: "Rampur", gestation: "7 months", bp: "135/88", hb: "8.2", status: "Refer" as const },
  { time: "09:50 AM", asha: "Meena D.",  patient: "Anita Pawar",   village: "Rampur", gestation: "8 months", bp: "152/104", hb: "9.1", status: "Urgent" as const },
  { time: "09:32 AM", asha: "Lakshmi G.",patient: "Kavita Kamble", village: "Shirur", gestation: "5 months", bp: "118/76",  hb: "11.2", status: "Normal" as const },
  { time: "08:45 AM", asha: "Selvi M.",  patient: "Pooja Jadhav",  village: "Wadgaon",gestation: "6 months", bp: "120/78",  hb: "6.4", status: "Urgent" as const },
];

const DONUT_DATA = [
  { name: "Marathi", value: 32, color: "#0F766E" },
  { name: "Kannada", value: 28, color: "#0EA5E9" },
  { name: "Hindi",   value: 25, color: "#8B5CF6" },
  { name: "Tamil",   value: 15, color: "#EC4899" },
];

const RISK_DONUT = [
  { name: "Normal",  value: 92, color: "#16A34A" },
  { name: "Refer",   value: 5,  color: "#D97706" },
  { name: "Urgent",  value: 3,  color: "#DC2626" },
];

export default function DesignSystemPage() {
  const [locale, setLocale] = useState("en");

  return (
    <AppShell mode="anm" locale={locale}>
      <div className="max-w-6xl mx-auto space-y-10">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-teal-800">Design System Preview</h1>
          <p className="text-gray-400 text-sm mt-1">All components · 5 locales · ASHA Voice Copilot</p>
          <p className="text-xs mt-2 text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 inline-block font-medium">
            Flags only. Does not diagnose.
          </p>
        </div>

        {/* Language Switcher */}
        <section>
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">Language Switcher</h2>
          <div className="bg-teal-800 rounded-2xl p-4 inline-flex">
            <LanguageSwitcher current={locale} onChange={setLocale} />
          </div>
          <p className="text-xs text-gray-400 mt-2">Current locale: <code className="bg-gray-100 px-1 rounded">{locale}</code></p>
        </section>

        {/* KPI Cards */}
        <section>
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">KPI Cards</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard variant="blue" icon={<Users className="w-6 h-6" />} value="247" label="Total Beneficiaries" delta="5%" deltaUp />
            <KpiCard variant="sky"  icon={<Home className="w-6 h-6" />}  value="48"  label="Visits This Month"  delta="12%" deltaUp />
            <KpiCard variant="red"  icon={<AlertTriangle className="w-6 h-6" />} value="3" label="High Risk Cases" delta="1" deltaUp />
            <KpiCard variant="mint" icon={<CheckCircle className="w-6 h-6" />}  value="100%" label="Sync Success Rate" delta="0%" />
          </div>
        </section>

        {/* KPI Skeletons */}
        <section>
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">Skeletons</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[0,1,2,3].map((i) => <KpiCardSkeleton key={i} />)}
          </div>
          <div className="mt-3 space-y-2">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-32" />
          </div>
        </section>

        {/* Risk Badges */}
        <section>
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">Risk Badges — All Sizes</h2>
          <div className="flex flex-wrap gap-4 items-center">
            {(["Normal","Refer","Urgent"] as const).map((level) =>
              (["sm","md","lg"] as const).map((size) => (
                <RiskBadge key={`${level}-${size}`} level={level} size={size} />
              ))
            )}
          </div>
        </section>

        {/* Status Pills */}
        <section>
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">Status Pills</h2>
          <div className="flex flex-wrap gap-3">
            <StatusPill status="new" label="New" />
            <StatusPill status="acknowledged" label="Acknowledged" />
            <StatusPill status="referred" label="Referred" />
            <StatusPill status="closed" label="Closed" />
          </div>
        </section>

        {/* Sync Pills */}
        <section>
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">Sync Pills</h2>
          <div className="flex flex-wrap gap-3">
            <SyncPill status="online" lastSync="2 min ago" />
            <SyncPill status="offline" pendingCount={3} />
            <SyncPill status="syncing" />
          </div>
        </section>

        {/* Data Table */}
        <section>
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">Data Table</h2>
          <Card>
            <DataTable
              columns={[
                { key: "time",      header: "Time" },
                { key: "asha",      header: "ASHA Worker" },
                { key: "patient",   header: "Beneficiary" },
                { key: "village",   header: "Village" },
                { key: "gestation", header: "Gestation" },
                { key: "bp",        header: "BP", className: "font-mono tabular-nums" },
                { key: "hb",        header: "Hb", className: "font-mono tabular-nums" },
                {
                  key: "status",
                  header: "Status",
                  cell: (row) => <RiskBadge level={row.status as "Normal"|"Refer"|"Urgent"} size="sm" />,
                },
              ]}
              data={MOCK_TABLE_DATA as unknown as Record<string, unknown>[]}
            />
          </Card>
        </section>

        {/* Donut Charts */}
        <section>
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">Donut Charts</h2>
          <div className="flex flex-wrap gap-8 items-start">
            <Card title="State Overview" className="w-72">
              <div className="flex items-center gap-6">
                <DonutChart data={RISK_DONUT} centerValue="92%" centerLabel="Completed" size={120} />
                <div className="space-y-2 text-sm">
                  {RISK_DONUT.map((d) => (
                    <div key={d.name} className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                      <span className="text-gray-600">{d.name}</span>
                      <span className="font-semibold text-gray-800 ml-auto tabular-nums">{d.value}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            <Card title="Language Distribution" className="w-72">
              <div className="flex items-center gap-6">
                <DonutChart data={DONUT_DATA} centerValue="1.2K" centerLabel="Total Visits" size={120} />
                <div className="space-y-2 text-sm">
                  {DONUT_DATA.map((d) => (
                    <div key={d.name} className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                      <span className="text-gray-600">{d.name}</span>
                      <span className="font-semibold text-gray-800 ml-auto tabular-nums">{d.value}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* Empty / Error States */}
        <section>
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">Empty & Error States</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <EmptyState title="No visits recorded yet" description="Visits will appear here after an ASHA completes a home visit." />
            </Card>
            <Card>
              <ErrorState title="Could not load alerts" description="Something went wrong loading alert data." onRetry={() => alert("Retry clicked")} />
            </Card>
          </div>
        </section>

        {/* Color Tokens */}
        <section>
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">Color Tokens</h2>
          <div className="grid grid-cols-5 gap-2">
            {[50,100,200,300,400,500,600,700,800,900,950].map((shade) => (
              <div key={shade} className="text-center">
                <div className={`h-10 rounded-lg bg-teal-${shade}`} style={{ background: shade <= 100 ? `var(--tw-color-teal-${shade}, #E6F4F5)` : undefined }} />
                <div className="text-xs text-gray-400 mt-1">{shade}</div>
              </div>
            ))}
          </div>
          <div className="flex gap-3 mt-4">
            <div className="flex-1 h-10 rounded-lg bg-risk-normal flex items-center justify-center text-white text-xs font-bold">Normal #16A34A</div>
            <div className="flex-1 h-10 rounded-lg bg-risk-refer flex items-center justify-center text-white text-xs font-bold">Refer #D97706</div>
            <div className="flex-1 h-10 rounded-lg bg-risk-urgent flex items-center justify-center text-white text-xs font-bold">Urgent #DC2626</div>
          </div>
        </section>

        {/* Typography */}
        <section>
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">Typography & Numerals</h2>
          <Card>
            <div className="space-y-3">
              <p className="font-sans text-2xl font-bold text-gray-900">Inter — The quick brown fox</p>
              <p className="font-devanagari text-2xl text-gray-900">नोटो देवनागरी — रक्तदाब एकशे पस्तीस</p>
              <p className="font-kannada text-2xl text-gray-900">ನೋಟೋ ಕನ್ನಡ — ರಕ್ತದೊತ್ತಡ ನೂರ ಮೂವತ್ತೈದು</p>
              <p className="font-tamil text-2xl text-gray-900">நோட்டோ தமிழ் — இரத்த அழுத்தம்</p>
              <div className="mt-4 p-4 bg-gray-50 rounded-xl">
                <p className="text-xs text-gray-400 mb-2">Medical readings (tabular-nums, min 18px mobile)</p>
                <p className="text-3xl font-bold tabular-nums text-gray-900">135/88 <span className="text-gray-400 font-normal">mmHg</span></p>
                <p className="text-3xl font-bold tabular-nums text-gray-900 mt-1">8.2 <span className="text-gray-400 font-normal">g/dL</span></p>
              </div>
            </div>
          </Card>
        </section>

        {/* Footer */}
        <div className="text-xs text-center text-gray-300 pb-6">
          ASHA Voice Copilot — Design System v0.1 · Flags only. Does not diagnose.
        </div>
      </div>
    </AppShell>
  );
}
