import { NextRequest, NextResponse } from "next/server";
import { mockStore } from "@/lib/db/mockStore";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "all";

  const enrichedAlerts = mockStore
    .getEnrichedAlerts()
    .sort((a, b) =>
      a.level === b.level
        ? b.created_at.localeCompare(a.created_at)
        : a.level === "Urgent"
          ? -1
          : 1,
    );
  const enrichedVisits = mockStore.getEnrichedVisits();

  if (type === "alerts") {
    return NextResponse.json({ alerts: enrichedAlerts });
  }

  if (type === "visits") {
    return NextResponse.json({ visits: enrichedVisits });
  }

  // Calculate live KPI data matching the dashboard
  const totalBeneficiaries = mockStore.beneficiaries.length;
  const visitsThisMonth = enrichedVisits.filter(
    (v) =>
      new Date(v.visit_date).getMonth() === new Date().getMonth() &&
      new Date(v.visit_date).getFullYear() === new Date().getFullYear(),
  ).length;
  const highRiskCases = enrichedAlerts.filter(
    (a) => a.status === "new" || a.status === "acknowledged",
  ).length;
  const syncSuccessRate = enrichedVisits.length
    ? Math.round(
        (100 * enrichedVisits.filter((v) => v.synced_at).length) /
          enrichedVisits.length,
      )
    : 0;

  // Language distribution
  const langCounts: Record<string, number> = { mr: 0, hi: 0, kn: 0, ta: 0 };
  enrichedVisits.forEach((v) => {
    if (langCounts[v.language] !== undefined) langCounts[v.language]++;
  });

  return NextResponse.json({
    kpis: {
      totalBeneficiaries,
      visitsThisMonth,
      highRiskCases,
      syncSuccessRate,
    },
    alerts: enrichedAlerts,
    visits: enrichedVisits,
    villages: mockStore.villages,
    ashas: mockStore.ashas,
    beneficiaries: mockStore.beneficiaries,
  });
}
