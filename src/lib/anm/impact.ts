import type { EnrichedAlert, EnrichedVisit } from "@/lib/db/mockStore";
export interface ImpactRecords {
  visits: Pick<
    EnrichedVisit,
    "id" | "beneficiary_id" | "visit_date" | "confirmed_at"
  >[];
  alerts: Pick<
    EnrichedAlert,
    "id" | "visit_id" | "level" | "created_at" | "acknowledged_at"
  >[];
  beneficiaries: { id: string }[];
}
const parse = (value?: string | null) => (value ? Date.parse(value) : NaN);
const median = (values: number[]) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b),
    middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
};
/** Recorded visit → first acknowledgement, including offline upload time. Not a health outcome. */
export function buildImpact(
  records: ImpactRecords,
  days: number,
  asOf: number,
) {
  if (!Number.isFinite(asOf) || !Number.isFinite(days) || days <= 0)
    throw new Error("Invalid impact period");
  const from = asOf - days * 86400000;
  const visits = new Map(
    records.visits
      .filter(
        (v) =>
          Number.isFinite(parse(v.confirmed_at)) &&
          parse(v.confirmed_at) <= asOf &&
          parse(v.visit_date) >= from &&
          parse(v.visit_date) <= asOf,
      )
      .map((v) => [v.id, v]),
  );
  const people = new Set(records.beneficiaries.map((b) => b.id));
  const visited = new Set(
    [...visits.values()].flatMap((v) =>
      v.beneficiary_id && people.has(v.beneficiary_id)
        ? [v.beneficiary_id]
        : [],
    ),
  );
  const alerts = new Map(
    records.alerts
      .filter((a) => visits.has(a.visit_id))
      .map((a) => [a.visit_id, a]),
  );
  const durations: number[] = [];
  let urgent = 0,
    withinTen = 0,
    waiting = 0,
    invalidAck = 0;
  for (const alert of alerts.values()) {
    const start = parse(visits.get(alert.visit_id)!.visit_date),
      created = parse(alert.created_at),
      ack = parse(alert.acknowledged_at);
    const valid =
      Number.isFinite(ack) &&
      Number.isFinite(created) &&
      ack >= Math.max(start, created) &&
      ack <= asOf;
    if (valid) durations.push((ack - start) / 60000);
    else if (alert.acknowledged_at) invalidAck++;
    if (alert.level === "Urgent") {
      urgent++;
      if (valid && ack - start <= 600000) withinTen++;
      else if (!valid && asOf - start < 600000) waiting++;
    }
  }
  const eligibleUrgent = urgent - waiting;
  return {
    from,
    to: asOf,
    confirmedVisits: visits.size,
    flaggedVisits: alerts.size,
    acknowledged: durations.length,
    unacknowledged: alerts.size - durations.length,
    medianVisitToAckMinutes: median(durations),
    urgent,
    withinTen,
    waiting,
    eligibleUrgent,
    urgentWithinTenPct: eligibleUrgent
      ? (100 * withinTen) / eligibleUrgent
      : null,
    registered: people.size,
    visitedWomen: visited.size,
    coveragePct: people.size ? (100 * visited.size) / people.size : null,
    invalidAcknowledgements: invalidAck,
  };
}
