import { describe, expect, it } from "vitest";
import {
  ackMinutes,
  ashaSummaries,
  buildReport,
  reportCsv,
  villagePins,
  timeAgo,
  type AnmRecords,
} from "./stats";

const NOW = Date.parse("2026-11-28T12:00:00Z");
const iso = (minsAgo: number) => new Date(NOW - minsAgo * 60000).toISOString();
const V1 = "11111111-1111-1111-1111-111111111111",
  V2 = "22222222-2222-2222-2222-222222222222";
const A1 = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const visit = (id: string, b: string, minsAgo: number, village: string) =>
  ({
    id,
    beneficiary_id: b,
    asha_id: A1,
    visit_date: iso(minsAgo),
    synced_at: iso(minsAgo),
    created_at: iso(minsAgo),
    village_name: village,
  }) as never;
const alert = (
  id: string,
  visit_id: string,
  level: "Refer" | "Urgent",
  status: string,
  created: number,
  ack?: number,
) =>
  ({
    id,
    visit_id,
    level,
    status,
    created_at: iso(created),
    acknowledged_at: ack === undefined ? null : iso(ack),
    village_name: visit_id === "v1" || visit_id === "v2" ? "Alpha" : "Beta",
  }) as never;

const records: AnmRecords = {
  villages: [
    { id: V1, name: "Alpha", lat: 18.5, lng: 73.8 },
    { id: V2, name: "Beta", lat: 18.9, lng: 74.1 },
  ],
  ashas: [{ id: A1, full_name: "Test ASHA", language: "mr", village_id: V1 }],
  beneficiaries: [
    { id: "b1", village_id: V1 },
    { id: "b2", village_id: V1 },
    { id: "b3", village_id: V2 },
  ],
  visits: [
    visit("v1", "b1", 30, "Alpha"),
    visit("v2", "b1", 60 * 24 * 10, "Alpha"),
    visit("v3", "b3", 60 * 24 * 90, "Beta"),
  ],
  alerts: [
    alert("x1", "v1", "Urgent", "acknowledged", 30, 24),
    alert("x2", "v2", "Refer", "new", 60 * 24 * 10),
    alert("x3", "v3", "Refer", "new", 60 * 24 * 90),
  ],
};

describe("ANM stats", () => {
  it("counts only visits in the period and computes coverage per village", () => {
    const r = buildReport(records, 7, NOW);
    const alpha = r.rows.find((x) => x.village === "Alpha")!;
    expect(alpha).toMatchObject({
      visits: 1,
      highRisk: 1,
      urgent: 1,
      registered: 2,
      visitedWomen: 1,
      coveragePct: 50,
    });
    expect(alpha.avgAckMin).toBeCloseTo(6);
    expect(r.rows.find((x) => x.village === "Beta")).toMatchObject({
      visits: 0,
      coveragePct: 0,
      avgAckMin: null,
    });
    expect(buildReport(records, 30, NOW).totals).toMatchObject({
      visits: 2,
      highRisk: 2,
      open: 2,
    });
  });
  it("exports the same figures as CSV", () => {
    const csv = reportCsv(buildReport(records, 7, NOW)).split("\n");
    expect(csv[2]).toBe("Alpha,1,1,1,1,1,6.0,2,1,50");
    expect(csv.at(-1)).toMatch(/^All villages,1,/);
  });
  it("summarises ASHA activity from visits", () => {
    const [a] = ashaSummaries(records, new Date(NOW));
    expect(a).toMatchObject({
      village: "Alpha",
      visitsToday: 1,
      alertsRaised: 3,
      openAlerts: 3,
      lastActive: iso(30),
    });
  });
  it("colours villages by open alerts", () => {
    const pins = villagePins(records);
    expect(pins.map((p) => [p.name, p.level, p.open.length])).toEqual([
      ["Alpha", "Urgent", 2],
      ["Beta", "Refer", 1],
    ]);
  });
  it("formats durations", () => {
    expect(
      ackMinutes({ created_at: iso(10), acknowledged_at: null }),
    ).toBeNull();
    expect(timeAgo(iso(5), NOW)).toBe("5 min ago");
    expect(timeAgo(null, NOW)).toBe("never");
  });
});
