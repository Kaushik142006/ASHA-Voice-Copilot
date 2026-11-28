import { NextRequest, NextResponse } from "next/server";
import { getRepository } from "@/lib/db/repository";
import { fieldPatients } from "@/lib/db/demoSeed";
import { sessionFrom } from "@/lib/auth/session";
export const dynamic = "force-dynamic";

/** The signed-in ASHA's own women, plus ANM status of her own synced visits. */
export async function GET(req: NextRequest) {
  const session = await sessionFrom(req, "asha");
  if (!session?.asha_id)
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  try {
    const repo = getRepository();
    const data = await repo.snapshot();
    const own = new Set(
      data.beneficiaries
        .filter((b) => b.asha_id === session.asha_id)
        .map((b) => b.id),
    );
    const visits = data.visits.filter((v) => v.asha_id === session.asha_id);
    const visitIds = new Set(visits.map((v) => v.id));
    return NextResponse.json({
      patients: fieldPatients(data).filter((p) => own.has(p.id)),
      visits: visits.map((v) => ({ id: v.id, client_id: v.client_id })),
      alerts: data.alerts
        .filter((a) => visitIds.has(a.visit_id))
        .map((a) => ({
          visit_id: a.visit_id,
          status: a.status,
          acknowledged_at: a.acknowledged_at,
        })),
      storage: repo.mode,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load households" },
      { status: 503 },
    );
  }
}
