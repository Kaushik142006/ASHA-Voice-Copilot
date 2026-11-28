"use client";
import { useEffect, useState } from "react";
import {
  featureMessages,
  cookieLocale,
  type FeatureLocale,
} from "@/lib/demo/copy";
import { ruleVerificationMatrix } from "@/lib/risk/verification";
import { RULE_VERSION } from "@/lib/risk/thresholds";
export function RuleVerificationMatrix() {
  const [locale, setLocale] = useState<FeatureLocale>("en");
  useEffect(() => setLocale(cookieLocale()), []);
  const copy = featureMessages[locale].ruleMatrix,
    rules = ruleVerificationMatrix();
  function download() {
    const url = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            { rule_version: RULE_VERSION, clinical_review: "pending", rules },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `asha-rules-${RULE_VERSION}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="space-y-5" aria-labelledby="matrix-title">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 id="matrix-title" className="text-2xl font-black">
          {copy.title}
        </h1>
        <span className="rounded-full bg-teal-100 px-4 py-2 text-sm font-bold">
          {copy.version} {RULE_VERSION}
        </span>
      </div>
      <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-5">
        <p className="font-bold">{copy.pendingBanner}</p>
        <p className="text-sm leading-relaxed">{copy.intro}</p>
        <p className="text-sm font-bold">{copy.disclaimer}</p>
      </div>
      <button
        onClick={download}
        className="min-h-11 rounded-xl border border-teal-700 bg-white px-4 py-2 font-semibold"
      >
        {copy.export}
      </button>
      <div className="space-y-4">
        {rules.map((r) => (
          <article
            className="rounded-2xl border border-gray-200 bg-white p-5"
            key={r.id}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold">
                {copy[r.group]}{" "}
                <code className="text-xs font-normal">{r.id}</code>
              </h2>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${r.mapping === "gap" ? "bg-amber-100 text-amber-950" : "bg-slate-100 text-slate-700"}`}
              >
                {copy[r.mapping]}
              </span>
            </div>
            <dl className="grid gap-4 text-sm md:grid-cols-2">
              <div>
                <dt className="text-gray-500">{copy.condition}</dt>
                <dd className="mt-1 break-words font-mono">{r.condition}</dd>
              </div>
              <div>
                <dt className="text-gray-500">{copy.output}</dt>
                <dd className="mt-1 font-bold">
                  {r.output in featureMessages[locale].risk
                    ? featureMessages[locale].risk[
                        r.output as "Normal" | "Refer" | "Urgent"
                      ]
                    : r.output === "Incomplete"
                      ? featureMessages[locale].field.incomplete
                      : copy.advisory}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">{copy.source}</dt>
                <dd className="mt-1">
                  {r.source ? (
                    <a
                      className="underline decoration-teal-500 underline-offset-4"
                      href={r.source.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {r.source.title} · {r.source.section} · {copy.page}{" "}
                      {r.source.printedPage}
                    </a>
                  ) : (
                    copy.software
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">{copy.reviewer}</dt>
                <dd className="mt-1">{copy.pending} / —</dd>
              </div>
              <div className="md:col-span-2">
                <dt className="text-gray-500">{copy.tests}</dt>
                <dd className="mt-1 flex flex-wrap gap-2">
                  {r.tests.map((id) => (
                    <code
                      className="rounded bg-teal-50 px-2 py-1 text-xs"
                      key={id}
                    >
                      {id}
                    </code>
                  ))}
                </dd>
              </div>
            </dl>
            <p className="mt-4 border-t pt-3 text-sm text-gray-600">
              {copy[r.note]}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
