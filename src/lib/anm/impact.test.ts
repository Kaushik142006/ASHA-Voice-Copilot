import { it, expect } from "vitest";
import { buildImpact, type ImpactRecords } from "./impact";
const NOW = Date.parse("2026-11-28T12:00:00Z"),
  iso = (minutesAgo: number) =>
    new Date(NOW - minutesAgo * 60000).toISOString();
const v = (id: string, person: string, mins = 60) => ({
  id,
  beneficiary_id: person,
  visit_date: iso(mins),
  confirmed_at: iso(mins),
});
const a = (
  id: string,
  visit_id: string,
  ack: number | null,
  level: "Urgent" | "Refer" = "Urgent",
  created = 55,
) => ({
  id,
  visit_id,
  level,
  created_at: iso(created),
  acknowledged_at: ack === null ? null : iso(ack),
});
const r = (
  visits: ImpactRecords["visits"],
  alerts: ImpactRecords["alerts"],
): ImpactRecords => ({
  visits,
  alerts,
  beneficiaries: [{ id: "p1" }, { id: "p2" }, { id: "p3" }],
});
it("includes offline delay: uses recorded visit, not later alert creation", () => {
  const result = buildImpact(r([v("v1", "p1")], [a("a1", "v1", 40)]), 30, NOW);
  expect(result.medianVisitToAckMinutes).toBe(20);
  expect(result.urgentWithinTenPct).toBe(0);
  expect(result.coveragePct).toBeCloseTo(100 / 3);
});
it("counts overdue unacknowledged alerts and late acknowledgements in the denominator", () => {
  const result = buildImpact(
    r(
      [v("v1", "p1"), v("v2", "p2"), v("v3", "p3")],
      [a("a1", "v1", 50), a("a2", "v2", 49), a("a3", "v3", null)],
    ),
    30,
    NOW,
  );
  expect(result.withinTen).toBe(1);
  expect(result.eligibleUrgent).toBe(3);
  expect(result.urgentWithinTenPct).toBeCloseTo(100 / 3);
  expect(result.medianVisitToAckMinutes).toBe(10.5);
});
it("separates still-open ten-minute windows, including the exact deadline", () => {
  const result = buildImpact(
    r(
      [v("v1", "p1", 9), v("v2", "p2", 10), v("v3", "p3", 5)],
      [
        a("a1", "v1", null, "Urgent", 9),
        a("a2", "v2", null, "Urgent", 10),
        a("a3", "v3", 1, "Urgent", 5),
      ],
    ),
    30,
    NOW,
  );
  expect(result.waiting).toBe(1);
  expect(result.eligibleUrgent).toBe(2);
  expect(result.urgentWithinTenPct).toBe(50);
});
it("shows unknown when there is no denominator, not a fabricated zero or 100%", () => {
  const result = buildImpact(
    { visits: [], alerts: [], beneficiaries: [] },
    30,
    NOW,
  );
  expect(result.medianVisitToAckMinutes).toBeNull();
  expect(result.urgentWithinTenPct).toBeNull();
  expect(result.coveragePct).toBeNull();
});
it("ignores unconfirmed, future and outside-period visits and does not inflate coverage with repeat or orphan visits", () => {
  const visits = [
    v("v1", "p1"),
    v("v2", "p1"),
    v("v3", "unknown"),
    { ...v("v4", "p2"), confirmed_at: null },
    v("v5", "p2", -10),
    v("v6", "p2", 31 * 24 * 60),
  ];
  const result = buildImpact(r(visits, [a("a1", "v4", 50)]), 30, NOW);
  expect(result.confirmedVisits).toBe(3);
  expect(result.visitedWomen).toBe(1);
  expect(result.flaggedVisits).toBe(0);
});
it("rejects negative, future and before-alert acknowledgement timestamps without improving the score", () => {
  const records = r(
    [v("v1", "p1"), v("v2", "p2"), v("v3", "p3")],
    [a("a1", "v1", 70), a("a2", "v2", -1), a("a3", "v3", 56)],
  );
  const result = buildImpact(records, 30, NOW);
  expect(result.invalidAcknowledgements).toBe(3);
  expect(result.medianVisitToAckMinutes).toBeNull();
  expect(result.urgentWithinTenPct).toBe(0);
});
it("does not count refer alerts in the urgent target and computes the median of odd samples", () => {
  const result = buildImpact(
    r(
      [v("v1", "p1"), v("v2", "p2"), v("v3", "p3")],
      [
        a("a1", "v1", 50, "Refer"),
        a("a2", "v2", 40, "Refer"),
        a("a3", "v3", 30, "Refer"),
      ],
    ),
    30,
    NOW,
  );
  expect(result.medianVisitToAckMinutes).toBe(20);
  expect(result.urgent).toBe(0);
  expect(result.urgentWithinTenPct).toBeNull();
});
