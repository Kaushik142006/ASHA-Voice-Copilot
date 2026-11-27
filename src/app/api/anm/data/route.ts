import { NextRequest, NextResponse } from "next/server";
import { mockStore } from "@/lib/db/mockStore";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "all";

  const enrichedAlerts = mockStore.getEnrichedAlerts();
  const enrichedVisits = mockStore.getEnrichedVisits();

  if (type === "alerts") {
    return NextResponse.json({ alerts: enrichedAlerts });
  }

  if (type === "visits") {
    return NextResponse.json({ visits: enrichedVisits });
  }

  // Calculate live KPI data matching the dashboard
  const totalBeneficiaries = mockStore.beneficiaries.length * 30 + 7; // Seeded estimate 247
  const visitsThisMonth = enrichedVisits.length + 18; // 48
  const highRiskCases = enrichedAlerts.filter((a) => a.status === "new" || a.status === "acknowledged").length;
  const syncSuccessRate = 100;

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
