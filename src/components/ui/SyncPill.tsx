"use client";
import { cn } from "@/lib/utils";
import { Wifi, WifiOff, RefreshCw } from "lucide-react";

type SyncStatus = "online" | "offline" | "syncing";

interface SyncPillProps {
  status: SyncStatus;
  lastSync?: string;
  pendingCount?: number;
  className?: string;
}

const styles: Record<SyncStatus, { bg: string; text: string; icon: React.ComponentType<{ className?: string }> }> = {
  online:  { bg: "bg-green-50 border-green-200",  text: "text-green-700", icon: Wifi },
  offline: { bg: "bg-gray-100 border-gray-200",   text: "text-gray-500",  icon: WifiOff },
  syncing: { bg: "bg-blue-50 border-blue-200",    text: "text-blue-700",  icon: RefreshCw },
};

export function SyncPill({ status, lastSync, pendingCount, className }: SyncPillProps) {
  const s = styles[status];
  const Icon = s.icon;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium rounded-full px-3 py-1 border", s.bg, s.text, className)}>
      <Icon className={cn("w-3 h-3", status === "syncing" && "animate-spin")} />
      {status === "online" && lastSync ? `Last sync ${lastSync}` : status === "offline" ? (pendingCount ? `${pendingCount} pending` : "Offline") : "Syncing…"}
    </span>
  );
}
