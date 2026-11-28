import { NextResponse } from "next/server";
import { getRepository, RepositoryError } from "@/lib/db/repository";
import { realtimeHub } from "@/lib/realtime/hub";

/**
 * POST /api/dev/reset
 * Resets the in-memory mock store and notifies all connected dashboards.
 */
export async function POST() {
  try {
    const repo = getRepository();
    await repo.reset();
    const data = await repo.snapshot();
    realtimeHub.publish("ALERT_UPDATE", { reset: true });

    return NextResponse.json({
      success: true,
      message: "Mock store successfully reset to initial clean seed state.",
      timestamp: new Date().toISOString(),
      counts: {
        visits: data.visits.length,
        alerts: data.alerts.length,
        beneficiaries: data.beneficiaries.length,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Reset failed";
    return NextResponse.json(
      { error: message },
      { status: err instanceof RepositoryError ? err.status : 500 },
    );
  }
}
