import { NextRequest, NextResponse } from "next/server";
import { getRepository, RepositoryError } from "@/lib/db/repository";
import { enrichAlerts, enrichVisits } from "@/lib/db/views";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "all";

  try {
    const repo = getRepository();
    const data = await repo.snapshot();
    const enrichedAlerts = enrichAlerts(data),
      enrichedVisits = enrichVisits(data);

    if (type === "alerts") {
      return NextResponse.json({ alerts: enrichedAlerts });
    }

    if (type === "visits") {
      return NextResponse.json({ visits: enrichedVisits });
    }

    // Calculate live KPI data matching the dashboard
    const totalBeneficiaries = data.beneficiaries.length;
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
      storage: repo.mode,
      profiles: data.profiles,
      kpis: {
        totalBeneficiaries,
        visitsThisMonth,
        highRiskCases,
        syncSuccessRate,
      },
      alerts: enrichedAlerts,
      visits: enrichedVisits,
      villages: data.villages,
      ashas: data.ashas,
      beneficiaries: data.beneficiaries,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof RepositoryError
            ? error.message
            : "Unable to load records",
      },
      { status: 503 },
    );
  }
}
