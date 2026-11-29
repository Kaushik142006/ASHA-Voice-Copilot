"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Bell,
  Users,
  Map,
  HelpCircle,
  HeartHandshake,
  BarChart3,
  ShieldAlert,
  Settings,
  LogOut,
  User,
  Heart,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import React, { useState, useEffect } from "react";
import { useLiveRecords } from "@/lib/realtime/useLiveRecords";

interface NavItem {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  badge?: number;
}

const ANM_NAV: NavItem[] = [
  { href: "/anm/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/anm/alerts", icon: Bell, label: "Alerts" },
  { href: "/anm/patients", icon: Users, label: "Patients" },
  { href: "/anm/map", icon: Map, label: "Visit Map" },
  { href: "/anm/enquiry", icon: HelpCircle, label: "Enquiry" },
  { href: "/anm/ashas", icon: HeartHandshake, label: "ASHAs" },
  { href: "/anm/reports", icon: BarChart3, label: "Reports" },
  { href: "/anm/rules", icon: ShieldAlert, label: "Rules" },
  { href: "/anm/settings", icon: Settings, label: "Settings" },
];

interface AppShellProps {
  children: React.ReactNode;
  mode?: "anm" | "asha";
  userName?: string;
  locale?: string;
  liveAlertCount?: number;
}

export function AppShell({
  children,
  mode = "anm",
  userName,
  locale = "mr",
  liveAlertCount,
}: AppShellProps) {
  const pathname = usePathname();
  const [alertCount, setAlertCount] = useState<number | undefined>(
    liveAlertCount,
  );
  const [who, setWho] = useState<{ name: string; facility: string } | null>(
    null,
  );

  // Badge = open (unacknowledged) alerts, refreshed on every server change.
  const loadCount = async () => {
    try {
      const res = await fetch("/api/anm/data?type=header", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const d = (await res.json()) as {
        openAlerts: number;
        anm: string | null;
        facility: string | null;
      };
      setAlertCount(d.openAlerts);
      setWho({ name: d.anm ?? "ANM", facility: d.facility ?? "" });
    } catch {}
  };
  useEffect(() => {
    if (mode === "anm") loadCount();
  }, [mode]);
  useLiveRecords(loadCount, mode === "anm");

  return (
    <div className="polish-supervisor flex h-screen bg-page-bg overflow-hidden font-sans">
      {/* ——— Deep Teal Sidebar (Visual Reference Match) ——— */}
      <aside className="w-60 flex-shrink-0 bg-sidebar-gradient flex flex-col relative overflow-hidden select-none">
        {/* Logo Top */}
        <div className="px-6 pt-7 pb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shadow-inner">
              <Heart className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="text-white font-black text-base leading-tight tracking-tight">
                ASHA
              </div>
              <div className="text-teal-200 text-xs font-semibold leading-tight">
                Voice Copilot
              </div>
            </div>
          </div>
        </div>

        {/* Divider */}
        <div className="mx-6 border-t border-white/10 mb-3" />

        {/* Nav Items */}
        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {ANM_NAV.map(({ href, icon: Icon, label, badge }) => {
            const active =
              pathname === href ||
              (href !== "/anm/dashboard" && pathname.startsWith(href));
            const currentBadge = href === "/anm/alerts" ? alertCount : badge;

            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all group",
                  active
                    ? "bg-white/20 text-white shadow-sm ring-1 ring-white/10"
                    : "text-teal-100/90 hover:bg-white/10 hover:text-white",
                )}
              >
                <Icon
                  className={cn(
                    "w-4 h-4 flex-shrink-0",
                    active
                      ? "text-white"
                      : "text-teal-200 group-hover:text-white",
                  )}
                />
                <span className="flex-1 text-[13px] tracking-wide">
                  {label}
                </span>
                {currentBadge && currentBadge > 0 ? (
                  <span className="bg-red-500 text-white text-[11px] font-bold px-2 py-0.5 rounded-full flex items-center justify-center shadow-xs">
                    {currentBadge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        {/* Switch view / sign out */}
        <div className="px-4 py-3 border-t border-white/10 relative z-10 space-y-1">
          <button
            onClick={() => (window.location.href = "/asha")}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-teal-200 hover:bg-white/10 hover:text-white transition-all w-full"
          >
            <User className="w-4 h-4" />
            <span>Switch to ASHA View</span>
          </button>
          <button
            onClick={async () => {
              await fetch("/api/auth/logout?side=anm", {
                method: "POST",
              }).catch(() => {});
              window.location.href = "/login?side=anm";
            }}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-teal-200 hover:bg-white/10 hover:text-white transition-all w-full"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out</span>
          </button>
        </div>

        {/* Illustrated ASHA-and-Child Silhouette Fading into the bottom (from reference image) */}
        <div
          className="absolute bottom-0 left-0 right-0 pointer-events-none opacity-25"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 240 180"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full"
          >
            <ellipse
              cx="120"
              cy="200"
              rx="140"
              ry="80"
              fill="white"
              fillOpacity="0.4"
            />
            {/* Mother silhouette */}
            <circle cx="85" cy="95" r="18" fill="white" fillOpacity="0.6" />
            <path
              d="M65 125 C65 110, 105 110, 105 125 L115 180 L55 180 Z"
              fill="white"
              fillOpacity="0.5"
            />
            {/* Saree drape fold */}
            <path
              d="M75 110 Q90 135 115 150"
              stroke="white"
              strokeWidth="2.5"
              strokeOpacity="0.4"
              fill="none"
            />
            {/* Child silhouette held */}
            <circle cx="125" cy="115" r="11" fill="white" fillOpacity="0.6" />
            <path
              d="M112 135 C112 125, 138 125, 138 135 L140 170 L110 170 Z"
              fill="white"
              fillOpacity="0.5"
            />
          </svg>
        </div>
      </aside>

      {/* ——— Main Content Area ——— */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Header Bar matching reference image */}
        <header className="bg-white/90 backdrop-blur-md border-b border-gray-100 px-8 py-3.5 flex items-center justify-between flex-shrink-0 z-10">
          <div>
            <h1 className="text-xl font-black text-teal-950 leading-tight">
              Welcome, {userName ?? who?.name ?? "…"}
            </h1>
            <p className="text-xs text-gray-500 font-medium">
              {who?.facility ?? ""}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-xs text-gray-500">Demo sign-in</span>

            <div className="h-5 w-px bg-gray-200" />

            <LanguageSwitcher current={locale} />

            <div className="h-5 w-px bg-gray-200" />

            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-teal-800 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                <User className="w-4 h-4" />
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-8">{children}</main>
      </div>
    </div>
  );
}
