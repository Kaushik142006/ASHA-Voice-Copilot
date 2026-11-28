import { NextRequest, NextResponse } from "next/server";
import { getRepository, RepositoryError } from "@/lib/db/repository";
import { enrichAlerts, enrichVisits } from "@/lib/db/views";
import { sessionFrom } from "@/lib/auth/session";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "all";

  const session = await sessionFrom(req, "anm");
  if (!session)
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  try {
    const repo = getRepository();
    const data = await repo.snapshot();
    const enrichedAlerts = enrichAlerts(data),
      enrichedVisits = enrichVisits(data);

    if (type === "header") {
      const facility = data.facilities[0];
      return NextResponse.json({
        openAlerts: data.alerts.filter((a) => a.status === "new").length,
        anm: session.name,
        role: session.role,
        facility: facility
          ? [facility.name, facility.district].filter(Boolean).join(", ")
          : null,
      });
    }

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
      facility: data.facilities[0] ?? null,
      anm: data.profiles.find((p) => p.id === session.sub) ?? null,
      settings: data.settings.find((s) => s.profile_id === session.sub) ?? null,
      generated_at: new Date().toISOString(),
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
