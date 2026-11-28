// Pure, client-safe figures for the ANM screens. Every number shown on Reports,
// Map and ASHAs comes from these functions over records returned by /api/anm/data.
import type { EnrichedAlert, EnrichedVisit } from "@/lib/db/mockStore";
import type { Asha, Beneficiary, Village } from "@/lib/db/schema";

export interface AnmRecords {
  visits: EnrichedVisit[];
  alerts: EnrichedAlert[];
  villages: Pick<Village, "id" | "name" | "lat" | "lng">[];
  ashas: Pick<Asha, "id" | "full_name" | "language" | "village_id">[];
  beneficiaries: Pick<Beneficiary, "id" | "village_id">[];
}

const DAY = 86_400_000;
export const OPEN_STATUSES = new Set(["new", "acknowledged"]);

export function sinceDays(days: number, now = Date.now()) {
  return now - days * DAY;
}
const time = (s?: string | null) => (s ? Date.parse(s) : NaN);

/** Minutes from alert creation to first acknowledgement; null when never acknowledged. */
export function ackMinutes(
  a: Pick<EnrichedAlert, "created_at" | "acknowledged_at">,
) {
  const d = time(a.acknowledged_at) - time(a.created_at);
  return Number.isFinite(d) && d >= 0 ? d / 60000 : null;
}
export function mean(xs: number[]) {
  return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null;
}

export interface VillageReport {
  village: string;
  visits: number;
  highRisk: number;
  urgent: number;
  open: number;
  avgAckMin: number | null;
  acknowledged: number;
  registered: number;
  visitedWomen: number;
  coveragePct: number | null;
}
export interface Report {
  from: number;
  to: number;
  rows: VillageReport[];
  totals: VillageReport;
}

/** Per-village figures for visits confirmed in the last `days` days. */
export function buildReport(
  r: AnmRecords,
  days: number,
  now = Date.now(),
): Report {
  const from = sinceDays(days, now);
  const visits = r.visits.filter((v) => {
    const t = time(v.visit_date);
    return t >= from && t <= now;
  });
  const visitIds = new Set(visits.map((v) => v.id));
  const alerts = r.alerts.filter((a) => visitIds.has(a.visit_id));
  const villageOf = new Map<string, string | null | undefined>(
    r.beneficiaries.map((b) => [b.id, b.village_id]),
  );

  const row = (
    name: string,
    match: (villageId?: string | null) => boolean,
  ): VillageReport => {
    const vs = visits.filter((v) =>
      match(v.beneficiary_id ? villageOf.get(v.beneficiary_id) : null),
    );
    const ids = new Set(vs.map((v) => v.id));
    const as = alerts.filter((a) => ids.has(a.visit_id));
    const acks = as.map(ackMinutes).filter((m): m is number => m !== null);
    const registered = r.beneficiaries.filter((b) =>
      match(b.village_id),
    ).length;
    const visitedWomen = new Set(
      vs.map((v) => v.beneficiary_id).filter(Boolean),
    ).size;
    return {
      village: name,
      visits: vs.length,
      highRisk: as.length,
      urgent: as.filter((a) => a.level === "Urgent").length,
      open: as.filter((a) => OPEN_STATUSES.has(a.status)).length,
      avgAckMin: mean(acks),
      acknowledged: acks.length,
      registered,
      visitedWomen,
      coveragePct: registered ? (100 * visitedWomen) / registered : null,
    };
  };
  return {
    from,
    to: now,
    rows: r.villages
      .map((v) => row(v.name, (id) => id === v.id))
      .sort((a, b) => a.village.localeCompare(b.village)),
    totals: row("All villages", () => true),
  };
}

export function reportCsv(rep: Report) {
  const esc = (s: string) =>
    /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  const fmt = (n: number | null, d = 1) => (n === null ? "" : n.toFixed(d));
  const head =
    "Village,Visits,HighRiskAlerts,UrgentAlerts,OpenAlerts,AcknowledgedAlerts,AvgMinutesToAcknowledge,RegisteredWomen,WomenVisited,CoveragePct";
  const line = (x: VillageReport) =>
    [
      esc(x.village),
      x.visits,
      x.highRisk,
      x.urgent,
      x.open,
      x.acknowledged,
      fmt(x.avgAckMin),
      x.registered,
      x.visitedWomen,
      fmt(x.coveragePct, 0),
    ].join(",");
  return [
    `# Period,${new Date(rep.from).toISOString()},${new Date(rep.to).toISOString()}`,
    head,
    ...rep.rows.map(line),
    line(rep.totals),
  ].join("\n");
}

export interface AshaSummary {
  id: string;
  full_name: string;
  language: string;
  village: string;
  visitsToday: number;
  visitsMonth: number;
  lastActive: string | null;
  alertsRaised: number;
  openAlerts: number;
}

/** "Today" and "this month" are local calendar periods of `now`. */
export function ashaSummaries(r: AnmRecords, now = new Date()): AshaSummary[] {
  const dayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const alertByVisit = new Map(r.alerts.map((a) => [a.visit_id, a]));
  return r.ashas.map((a) => {
    const vs = r.visits.filter((v) => v.asha_id === a.id);
    const as = vs
      .map((v) => alertByVisit.get(v.id))
      .filter((x): x is EnrichedAlert => !!x);
    const last = vs
      .map((v) => v.synced_at ?? v.created_at)
      .filter(Boolean)
      .sort()
      .at(-1);
    return {
      id: a.id,
      full_name: a.full_name,
      language: a.language,
      village: r.villages.find((v) => v.id === a.village_id)?.name ?? "—",
      visitsToday: vs.filter((v) => time(v.visit_date) >= dayStart).length,
      visitsMonth: vs.filter((v) => time(v.visit_date) >= monthStart).length,
      lastActive: last ?? null,
      alertsRaised: as.length,
      openAlerts: as.filter((x) => OPEN_STATUSES.has(x.status)).length,
    };
  });
}

export interface VillagePin {
  id: string;
  name: string;
  lat: number | null;
  lng: number | null;
  open: EnrichedAlert[];
  level: "Urgent" | "Refer" | "Normal";
}
/** Open alerts grouped by village (matched by name from the enriched alert). */
export function villagePins(r: AnmRecords): VillagePin[] {
  return r.villages.map((v) => {
    const open = r.alerts.filter(
      (a) => a.village_name === v.name && OPEN_STATUSES.has(a.status),
    );
    return {
      id: v.id,
      name: v.name,
      lat: v.lat ?? null,
      lng: v.lng ?? null,
      open,
      level: open.some((a) => a.level === "Urgent")
        ? "Urgent"
        : open.length
          ? "Refer"
          : "Normal",
    };
  });
}

export function timeAgo(iso: string | null, now = Date.now()) {
  if (!iso) return "never";
  const m = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}
