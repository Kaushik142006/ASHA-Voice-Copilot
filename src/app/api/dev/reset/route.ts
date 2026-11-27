import { NextResponse } from "next/server";
import { mockStore } from "@/lib/db/mockStore";
import { realtimeHub } from "@/lib/realtime/hub";

/**
 * POST /api/dev/reset
 * Resets the in-memory mock store and notifies all connected dashboards.
 */
export async function POST() {
  try {
    mockStore.reset();
    realtimeHub.publish("ALERT_UPDATE", { reset: true });

    return NextResponse.json({
      success: true,
      message: "Mock store successfully reset to initial clean seed state.",
      timestamp: new Date().toISOString(),
      counts: {
        visits: mockStore.visits.length,
        alerts: mockStore.alerts.length,
        beneficiaries: mockStore.beneficiaries.length,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Reset failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
