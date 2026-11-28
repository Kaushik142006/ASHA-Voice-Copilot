import { NextRequest, NextResponse } from "next/server";
import { evaluateVisit } from "@/lib/risk";
import { mockStore } from "@/lib/db/mockStore";
import { realtimeHub } from "@/lib/realtime/hub";
import { createNotifyAdapter } from "@/lib/notify";
import { MOCK_ANM_ID, Visit, Alert } from "@/lib/db/schema";
import { supabase, isMockMode } from "@/lib/db";
import { z } from "zod";
import { ExtractedFieldsSchema } from "@/lib/llm/schema";
const ConfirmBody = z.object({
  client_id: z.string().uuid(),
  beneficiary_id: z.string().uuid().optional(),
  beneficiary_name: z.string().min(1).optional(),
  village_name: z.string().min(1).optional(),
  asha_id: z.string().uuid().default("d0000000-0000-0000-0000-000000000001"),
  language: z.enum(["en", "hi", "mr", "kn", "ta"]),
  raw_transcript: z.string().max(12000).default(""),
  structured: ExtractedFieldsSchema,
  field_confidence: z.record(z.string(), z.number().min(0).max(1)).default({}),
  corrections: z
    .record(
      z.string(),
      z.object({ original: z.unknown(), corrected: z.unknown() }),
    )
    .nullable()
    .default(null),
  confirmed_at: z.string().datetime(),
});

/**
 * POST /api/visits/confirm
 *
 * Idempotent by client_id.
 * 1. Validates that visit was confirmed by ASHA.
 * 2. Runs deterministic evaluateVisit(record) -> risk_level, risk_reasons, rule_version.
 *    (The LLM NEVER computes risk).
 * 3. Saves the confirmed visit.
 * 4. Creates an alert for Refer or Urgent.
 * 5. Writes an audit_log row.
 * 6. Dispatches notification via NotifyAdapter.
 * 7. Publishes real-time event to Supabase Realtime / In-Memory Event Hub.
 */
export async function POST(req: NextRequest) {
  try {
    const parsed = ConfirmBody.safeParse(await req.json());
    if (!parsed.success)
      return NextResponse.json(
        {
          error: "Explicit confirmation and valid visit details are required",
          fields: parsed.error.flatten(),
        },
        { status: 400 },
      );
    const {
      client_id,
      beneficiary_id,
      beneficiary_name,
      village_name,
      asha_id,
      language,
      raw_transcript,
      structured,
      field_confidence,
      corrections,
      confirmed_at,
    } = parsed.data;

    // Check idempotency in mockStore
    const existingVisit = mockStore.visits.find(
      (v) => v.client_id === client_id,
    );
    if (existingVisit) {
      const existingAlert = mockStore.alerts.find(
        (a) => a.visit_id === existingVisit.id,
      );
      return NextResponse.json({
        visit: existingVisit,
        alert: existingAlert || null,
        message: "Visit already confirmed (idempotent)",
      });
    }

    // 1. Deterministic clinical risk evaluation (NEVER judged by LLM)
    const riskResult = evaluateVisit({
      bp_systolic: structured.bp_systolic,
      bp_diastolic: structured.bp_diastolic,
      hemoglobin: structured.hemoglobin,
      gestation_months: structured.gestation_months,
      symptoms: structured.symptoms || [],
      fetal_movement: structured.fetal_movement,
    });

    // Resolve the identity explicitly selected by the worker. Never create a guessed patient.
    const matches = mockStore.beneficiaries.filter((b) =>
      beneficiary_id
        ? b.id === beneficiary_id
        : b.full_name.toLowerCase() === beneficiary_name?.toLowerCase(),
    );
    if (matches.length !== 1)
      return NextResponse.json(
        { error: "Choose an existing beneficiary explicitly" },
        { status: 400 },
      );
    const beneficiary = matches[0];

    // 3. Construct Visit Record
    const visitId = crypto.randomUUID
      ? crypto.randomUUID()
      : `visit-${Date.now()}`;
    const nowIso = new Date().toISOString();

    const visit: Visit = {
      id: visitId,
      client_id,
      beneficiary_id: beneficiary.id,
      asha_id,
      visit_date: confirmed_at,
      raw_transcript,
      language,
      audio_path: null,
      structured,
      field_confidence,
      corrections,
      confirmed_at,
      risk_level: riskResult.level,
      assessment_incomplete:
        !!riskResult.incomplete ||
        !!structured.unclear_fields?.length ||
        !!structured.uncertain_symptoms?.length ||
        structured.symptoms.includes("face_hands_swelling"),
      risk_reasons: riskResult.reasons,
      rule_version: riskResult.ruleVersion,
      created_at: nowIso,
      synced_at: nowIso,
    };

    mockStore.visits.unshift(visit);

    // 4. Create Alert if Refer or Urgent (Never for unconfirmed records)
    let alert: Alert | null = null;
    if (riskResult.level === "Refer" || riskResult.level === "Urgent") {
      const alertId = crypto.randomUUID
        ? crypto.randomUUID()
        : `alert-${Date.now()}`;
      // Urgent alerts escalate in 10 minutes if unacknowledged; Refer in 24 hours
      const escalationMinutes = riskResult.level === "Urgent" ? 10 : 1440;
      const escalateAt = new Date(
        Date.now() + escalationMinutes * 60 * 1000,
      ).toISOString();

      alert = {
        id: alertId,
        visit_id: visitId,
        level: riskResult.level,
        status: "new",
        acknowledged_by: null,
        acknowledged_at: null,
        escalate_at: escalateAt,
        created_at: nowIso,
        updated_at: nowIso,
      };

      mockStore.alerts.unshift(alert);

      // 5. Notify ANM via NotifyAdapter
      const notifier = createNotifyAdapter();
      try {
        await notifier.send({
          to: "ANM Sunanda Jadhav (+91 98220 12345)",
          level: riskResult.level,
          patientName: beneficiary.full_name,
          visitId: visitId,
          message: `High risk antenatal reading flagged: ${beneficiary.full_name} (${village_name}). Risk: ${riskResult.level}. BP: ${structured.bp_systolic}/${structured.bp_diastolic}, Hb: ${structured.hemoglobin}`,
        });
      } catch {
        /* Visit remains saved; external delivery is not guaranteed in this demo. */
      }
    }

    // 6. Write Audit Log
    mockStore.auditLogs.push({
      id: `audit-${Date.now()}`,
      user_id: asha_id,
      action: "VISIT_CONFIRMED",
      table_name: "visits",
      record_id: visitId,
      created_at: nowIso,
      details: { risk_level: riskResult.level, reasons: riskResult.reasons },
    });

    // 7. Supabase write if connected
    if (!isMockMode && supabase) {
      try {
        await supabase.from("visits").insert(visit);
        if (alert) {
          await supabase.from("alerts").insert(alert);
        }
      } catch (dbErr) {
        console.warn("Supabase insert fallback to in-memory store:", dbErr);
      }
    }

    // 8. Publish Realtime Event
    const enrichedAlerts = mockStore.getEnrichedAlerts();
    const currentEnrichedAlert = alert
      ? enrichedAlerts.find((a) => a.id === alert?.id)
      : null;

    realtimeHub.publish("VISIT_CONFIRMED", {
      visit,
      alert: currentEnrichedAlert,
      kpis: {
        totalVisits: mockStore.visits.length,
        highRiskCount: mockStore.alerts.filter(
          (a) => a.status === "new" || a.status === "acknowledged",
        ).length,
      },
    });

    mockStore.notifyListeners();

    return NextResponse.json({
      success: true,
      notification_status: "demo_alert_logged_no_sms_sent",
      assessment_incomplete: riskResult.incomplete,
      visit,
      alert: currentEnrichedAlert,
      riskResult,
    });
  } catch (error: unknown) {
    const msg =
      error instanceof Error ? error.message : "Failed to confirm visit";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// Endpoint to acknowledge alert
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { alert_id, action = "acknowledge" } = body;
    if (!["acknowledge", "refer", "close"].includes(action))
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });

    const alert = mockStore.alerts.find((a) => a.id === alert_id);
    if (!alert) {
      return NextResponse.json({ error: "Alert not found" }, { status: 404 });
    }

    const nowIso = new Date().toISOString();
    if (action === "acknowledge") {
      alert.status = "acknowledged";
      alert.acknowledged_by = MOCK_ANM_ID;
      alert.acknowledged_at = nowIso;
      alert.updated_at = nowIso;
    } else if (action === "refer") {
      alert.status = "referred";
      alert.updated_at = nowIso;
    } else if (action === "close") {
      alert.status = "closed";
      alert.updated_at = nowIso;
    }

    mockStore.auditLogs.push({
      id: `audit-${Date.now()}`,
      user_id: MOCK_ANM_ID,
      action: `ALERT_${action.toUpperCase()}`,
      table_name: "alerts",
      record_id: alert.id,
      created_at: nowIso,
      details: { status: alert.status },
    });

    // Publish realtime event to update ASHA result screen & dashboard
    realtimeHub.publish("ALERT_STATUS_CHANGED", {
      alert_id: alert.id,
      visit_id: alert.visit_id,
      status: alert.status,
      acknowledged_at: alert.acknowledged_at,
    });

    mockStore.notifyListeners();

    return NextResponse.json({ success: true, alert });
  } catch (error: unknown) {
    const msg =
      error instanceof Error ? error.message : "Failed to update alert";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
