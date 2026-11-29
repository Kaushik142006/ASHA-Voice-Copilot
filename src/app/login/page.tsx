"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Mic, Smartphone, Stethoscope, Loader2 } from "lucide-react";

type Asha = { id: string; name: string; language: string; village: string };
type Supervisor = { id: string; name: string; role: "anm" | "mo" | "admin" };
const LANGUAGE_LABEL: Record<string, string> = {
  en: "English",
  hi: "हिन्दी",
  mr: "मराठी",
  kn: "ಕನ್ನಡ",
  ta: "தமிழ்",
};

const ROLE_LABEL = {
  anm: "ANM",
  mo: "Medical officer",
  admin: "Administrator",
};

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const wanted = params.get("side");
  const [ashas, setAshas] = useState<Asha[]>([]);
  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/auth/profiles", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error);
        setAshas(d.ashas);
        setSupervisors(d.supervisors);
      })
      .catch((e) => setError(e.message || "Identities could not be loaded"));
  }, []);

  const signIn = async (side: "asha" | "anm", id: string) => {
    setBusy(id);
    setError("");
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ side, id }),
    }).catch(() => null);
    if (!res?.ok) {
      setBusy(null);
      setError("Sign-in failed. Try again.");
      return;
    }
    const safeNext =
      next && next.startsWith(side === "asha" ? "/asha" : "/anm") ? next : null;
    router.replace(safeNext ?? (side === "asha" ? "/asha" : "/anm/dashboard"));
  };

  const Column = ({
    side,
    title,
    icon,
    children,
  }: {
    side: "asha" | "anm";
    title: string;
    icon: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <section
      className={`polish-login-column bg-white rounded-3xl border p-6 shadow-sm ${
        wanted === side
          ? "border-teal-600 ring-2 ring-teal-600/20"
          : "border-gray-100"
      }`}
    >
      <h2 className="flex items-center gap-2 text-lg font-black text-teal-950 mb-4">
        {icon} {title}
      </h2>
      <p className="polish-role-hint">
        {side === "asha"
          ? "Record home visits in your language."
          : "Review alerts and follow up on care."}
      </p>
      <div className="space-y-2">{children}</div>
    </section>
  );
  const Row = ({
    side,
    id,
    title,
    sub,
    language,
  }: {
    side: "asha" | "anm";
    id: string;
    title: string;
    sub: string;
    language?: string;
  }) => (
    <button
      onClick={() => signIn(side, id)}
      disabled={!!busy}
      aria-busy={busy === id}
      className={`polish-login-person ${busy === id ? "polish-selected" : ""} w-full text-left flex items-center justify-between gap-3 rounded-2xl border border-gray-100 bg-gray-50 hover:bg-teal-50 px-4 py-3 disabled:opacity-60`}
    >
      <span className="polish-login-avatar" aria-hidden="true">
        {title
          .split(" ")
          .map((part) => part[0])
          .slice(0, 2)
          .join("")}
      </span>
      <span className="polish-login-person-copy">
        <span className="block font-bold text-gray-900">{title}</span>
        <span className="block text-xs text-gray-500">{sub}</span>
      </span>
      {language && (
        <span className="polish-language-badge" lang={language}>
          {LANGUAGE_LABEL[language] ?? language}
        </span>
      )}
      {busy === id && (
        <Loader2 className="w-4 h-4 animate-spin text-teal-700" />
      )}
    </button>
  );

  return (
    <main className="polish-login min-h-screen bg-[#F3F7F7] px-4 py-10">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-teal-800 text-white flex items-center justify-center">
            <Mic className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-teal-950">
              ASHA Voice Copilot
            </h1>
            <p className="polish-login-purpose">
              Speak the visit. Confirm the readings. Help the ANM act sooner.
            </p>
            <p className="text-xs text-gray-500">
              Demo sign-in with fictional identities. This is not production
              authentication. Do not enter real patient information.
            </p>
          </div>
        </div>
        {error && (
          <p className="rounded-2xl bg-red-50 border border-red-200 p-3 text-sm text-red-800">
            {error}
          </p>
        )}
        <h2 className="polish-login-heading">Choose your demo identity</h2>
        <div className="grid md:grid-cols-2 gap-6">
          <Column
            side="asha"
            title="Field worker (ASHA)"
            icon={<Smartphone className="w-5 h-5 text-teal-700" />}
          >
            {ashas.length === 0 && (
              <p className="polish-profile-placeholder" role="status">
                {error
                  ? "Field profiles could not be loaded."
                  : "Field profiles will appear here. If the list stays empty, reload the page."}
              </p>
            )}
            {ashas.map((a) => (
              <Row
                key={a.id}
                side="asha"
                id={a.id}
                title={a.name}
                sub={a.village}
                language={a.language}
              />
            ))}
          </Column>
          <Column
            side="anm"
            title="Supervisor"
            icon={<Stethoscope className="w-5 h-5 text-teal-700" />}
          >
            {supervisors.length === 0 && (
              <p className="polish-profile-placeholder" role="status">
                {error
                  ? "Supervisor profiles could not be loaded."
                  : "Supervisor profiles will appear here. If the list stays empty, reload the page."}
              </p>
            )}
            {supervisors.map((s) => (
              <Row
                key={s.id}
                side="anm"
                id={s.id}
                title={s.name}
                sub={ROLE_LABEL[s.role]}
              />
            ))}
          </Column>
        </div>
        <p className="text-xs text-gray-500">
          The field and supervisor sides are signed in separately, so one device
          can show both during a demo.
        </p>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
