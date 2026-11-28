"use client";
import { useEffect, useState } from "react";
import {
  featureMessages,
  cookieLocale,
  type FeatureLocale,
} from "@/lib/demo/copy";
import { buildImpact, type ImpactRecords } from "@/lib/anm/impact";
export function ImpactPanel({
  records,
  asOf,
  stale = false,
}: {
  records: ImpactRecords | null;
  asOf: string | null;
  stale?: boolean;
}) {
  const [days, setDays] = useState(30),
    [locale, setLocale] = useState<FeatureLocale>("en");
  useEffect(() => setLocale(cookieLocale()), []);
  const copy = featureMessages[locale].impact,
    to = asOf ? Date.parse(asOf) : NaN;
  const metric =
    records && Number.isFinite(to) ? buildImpact(records, days, to) : null;
  const fmt = (n: number) =>
    new Intl.NumberFormat(`${locale}-IN`, { maximumFractionDigits: 1 }).format(
      n,
    );
  const phrase = (s: string, n: number, total = 0) =>
    s.replace("{n}", fmt(n)).replace("{total}", fmt(total));
  return (
    <section
      className="rounded-3xl border border-teal-100 bg-white p-5 sm:p-6"
      aria-labelledby="impact-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2
            id="impact-title"
            className="text-lg font-extrabold text-teal-950"
          >
            {copy.title}
          </h2>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-gray-500">
            {copy.intro}
          </p>
        </div>
        <label className="text-sm text-gray-600">
          {copy.period}
          <select
            className="ml-2 min-h-11 rounded-xl border border-gray-200 bg-white px-3"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            {[7, 30, 60].map((d) => (
              <option key={d} value={d}>
                {d} {copy.days}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!metric ? (
        <p className="py-6 text-sm" role="status">
          {stale ? copy.unavailable : copy.loading}
        </p>
      ) : (
        <>
          <p className="mt-3 text-xs text-gray-500">
            {copy.asOf} {new Date(to).toLocaleString(`${locale}-IN`)}
          </p>
          {stale && (
            <p
              className="mt-2 rounded-xl bg-amber-50 p-3 text-sm"
              role="status"
            >
              {copy.stale}
            </p>
          )}
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <article className="rounded-2xl bg-teal-50/70 p-5">
              <h3 className="text-sm font-semibold text-teal-900">
                {copy.median}
              </h3>
              <p className="my-3 text-3xl font-black tabular-nums">
                {metric.medianVisitToAckMinutes === null
                  ? "—"
                  : `${fmt(metric.medianVisitToAckMinutes)} ${copy.minutes}`}
              </p>
              <p className="text-xs text-gray-600">
                {metric.acknowledged
                  ? phrase(
                      copy.ackBasis,
                      metric.acknowledged,
                      metric.flaggedVisits,
                    )
                  : copy.noData}
              </p>
              <p className="mt-2 text-xs text-gray-500">
                {phrase(copy.unacknowledged, metric.unacknowledged)}
              </p>
            </article>
            <article className="rounded-2xl bg-rose-50/70 p-5">
              <h3 className="text-sm font-semibold text-rose-900">
                {copy.speed}
              </h3>
              <p className="my-3 text-3xl font-black tabular-nums">
                {metric.urgentWithinTenPct === null
                  ? "—"
                  : `${fmt(metric.urgentWithinTenPct)}%`}
              </p>
              <p className="text-xs text-gray-600">
                {metric.eligibleUrgent
                  ? phrase(
                      copy.speedBasis,
                      metric.withinTen,
                      metric.eligibleUrgent,
                    )
                  : copy.noData}
              </p>
              <p className="mt-2 text-xs text-gray-500">
                {phrase(copy.waiting, metric.waiting)}
              </p>
            </article>
            <article className="rounded-2xl bg-sky-50/70 p-5">
              <h3 className="text-sm font-semibold text-sky-900">
                {copy.coverage}
              </h3>
              <p className="my-3 text-3xl font-black tabular-nums">
                {metric.coveragePct === null
                  ? "—"
                  : `${fmt(metric.coveragePct)}%`}
              </p>
              <p className="text-xs text-gray-600">
                {metric.registered
                  ? phrase(
                      copy.coverageBasis,
                      metric.visitedWomen,
                      metric.registered,
                    )
                  : copy.noData}
              </p>
            </article>
          </div>
          {metric.invalidAcknowledgements > 0 && (
            <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs">
              {phrase(copy.invalid, metric.invalidAcknowledgements)}
            </p>
          )}
        </>
      )}
      <p className="mt-4 border-t border-gray-100 pt-4 text-xs leading-relaxed text-gray-500">
        {copy.note}
      </p>
    </section>
  );
}
