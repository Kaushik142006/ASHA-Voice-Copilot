"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/ui/AppShell";
import { ShieldCheck } from "lucide-react";
import type { Settings } from "@/lib/db/repository";

type Editable = Pick<
  Settings,
  | "urgent_escalation_minutes"
  | "refer_escalation_minutes"
  | "notification_channel"
>;

export default function AnmSettingsPage() {
  const [form, setForm] = useState<Editable | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [telegramReady, setTelegramReady] = useState(false);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/anm/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { settings: Settings | null; telegramConfigured?: boolean }) => {
        setTelegramReady(!!d.telegramConfigured);
        const s = d.settings;
        setForm({
          urgent_escalation_minutes: s?.urgent_escalation_minutes ?? 10,
          refer_escalation_minutes: s?.refer_escalation_minutes ?? 1440,
          notification_channel: s?.notification_channel ?? "none",
        });
        setSavedAt(s?.updated_at ?? null);
      })
      .catch(() => {
        setStatus("error");
        setMessage("Settings could not be loaded.");
      });
  }, []);

  const save = async () => {
    if (!form) return;
    setStatus("saving");
    try {
      const res = await fetch("/api/anm/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Save failed");
      setSavedAt(d.settings.updated_at);
      setStatus("saved");
      setMessage("");
    } catch (e) {
      setStatus("error");
      setMessage(e instanceof Error ? e.message : "Save failed");
    }
  };

  const set = <K extends keyof Editable>(k: K, v: Editable[K]) => {
    setForm((f) => (f ? { ...f, [k]: v } : f));
    setStatus("idle");
  };

  return (
    <AppShell mode="anm">
      <div className="space-y-6 max-w-3xl mx-auto">
        <div>
          <h1 className="text-2xl font-black text-teal-950">Settings</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Saved on the server and applied to new alerts.
            {savedAt && ` Last saved ${new Date(savedAt).toLocaleString()}.`}
          </p>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-card space-y-4">
          <h3 className="text-base font-extrabold text-teal-950 pb-2 border-b border-gray-100">
            Escalation
          </h3>
          {!form ? (
            <p className="text-xs text-gray-500">Loading…</p>
          ) : (
            <>
              <Row
                title="Urgent alert escalation window"
                note="An urgent alert not acknowledged within this time is marked for escalation."
              >
                <select
                  value={form.urgent_escalation_minutes}
                  onChange={(e) =>
                    set("urgent_escalation_minutes", Number(e.target.value))
                  }
                  className="bg-gray-50 border border-gray-200 text-teal-900 font-bold px-3 py-1.5 rounded-xl"
                >
                  {[5, 10, 15, 30, 60].map((m) => (
                    <option key={m} value={m}>
                      {m} minutes
                    </option>
                  ))}
                </select>
              </Row>
              <Row
                title="Refer alert follow-up window"
                note="Time allowed before a Refer alert is overdue."
              >
                <select
                  value={form.refer_escalation_minutes}
                  onChange={(e) =>
                    set("refer_escalation_minutes", Number(e.target.value))
                  }
                  className="bg-gray-50 border border-gray-200 text-teal-900 font-bold px-3 py-1.5 rounded-xl"
                >
                  {[
                    [360, "6 hours"],
                    [720, "12 hours"],
                    [1440, "24 hours"],
                    [2880, "48 hours"],
                  ].map(([m, l]) => (
                    <option key={m} value={m}>
                      {l}
                    </option>
                  ))}
                </select>
              </Row>
              <Row
                title="Notification channel"
                note={
                  telegramReady
                    ? "Telegram: new Refer and Urgent alerts are also sent to the ANM's Telegram chat. Delivery status shows on each case."
                    : "Telegram is not configured on the server (TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID). Alerts appear on this dashboard only."
                }
              >
                <select
                  value={form.notification_channel}
                  onChange={(e) =>
                    set(
                      "notification_channel",
                      e.target.value as Editable["notification_channel"],
                    )
                  }
                  className="bg-gray-50 border border-gray-200 text-teal-900 font-bold px-3 py-1.5 rounded-xl"
                >
                  <option value="none">Dashboard only</option>
                  <option value="telegram" disabled={!telegramReady}>
                    Telegram{telegramReady ? "" : " (not configured)"}
                  </option>
                </select>
              </Row>
              <div className="flex items-center gap-3 pt-2">
                <button
                  onClick={save}
                  disabled={status === "saving"}
                  className="bg-teal-800 hover:bg-teal-700 disabled:opacity-50 text-white px-4 py-2 rounded-2xl text-xs font-bold"
                >
                  {status === "saving" ? "Saving…" : "Save"}
                </button>
                {status === "saved" && (
                  <span className="text-xs text-green-700 font-semibold">
                    Saved
                  </span>
                )}
                {status === "error" && (
                  <span className="text-xs text-red-700 font-semibold">
                    {message}
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-card">
          <div className="flex items-center gap-2 text-xs text-teal-900 font-semibold">
            <ShieldCheck className="w-4 h-4 text-teal-700" />
            <span>
              Risk levels come only from the versioned deterministic rule
              engine. AI never assigns risk.
            </span>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function Row({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 text-xs">
      <div>
        <span className="font-bold text-gray-800 block">{title}</span>
        <span className="text-gray-500">{note}</span>
      </div>
      {children}
    </div>
  );
}
