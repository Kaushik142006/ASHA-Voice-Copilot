import { NextRequest, NextResponse } from "next/server";
import { evaluateVisit } from "@/lib/risk";
import { getRepository, RepositoryError } from "@/lib/db/repository";
import { enrichAlerts } from "@/lib/db/views";
import { realtimeHub } from "@/lib/realtime/hub";
import { type Visit } from "@/lib/db/schema";
import { sessionFrom } from "@/lib/auth/session";
import { alertMessage, sendTelegram, telegramConfig } from "@/lib/notify/telegram";
import { z } from "zod";
import { ExtractedFieldsSchema } from "@/lib/llm/schema";
const ConfirmBody = z.object({
  client_id: z.string().uuid(),
  beneficiary_id: z.string().uuid().optional(),
  beneficiary_name: z.string().min(1).optional(),
  village_name: z.string().min(1).optional(),
  // Identity comes from the signed-in session; a body value must match it.
  asha_id: z.string().uuid().optional(),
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

export async function POST(req: NextRequest) {
  try {
    const parsed = ConfirmBody.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
      return NextResponse.json(
        {
          error: "Explicit confirmation and valid visit details are required",
          fields: parsed.error.flatten(),
        },
        { status: 400 },
      );
    const session = await sessionFrom(req, "asha");
    if (!session?.asha_id)
      return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    if (parsed.data.asha_id && parsed.data.asha_id !== session.asha_id)
      return NextResponse.json(
        { error: "Visit belongs to a different ASHA than the one signed in" },
        { status: 403 },
      );
    const input = { ...parsed.data, asha_id: session.asha_id },
      repo = getRepository(),
      data = await repo.snapshot();
    const matches = data.beneficiaries.filter((b) =>
      input.beneficiary_id
        ? b.id === input.beneficiary_id
        : b.full_name.toLowerCase() === input.beneficiary_name?.toLowerCase(),
    );
    if (matches.length !== 1)
      return NextResponse.json(
        { error: "Choose an existing beneficiary explicitly" },
        { status: 400 },
      );
    const person = matches[0];
    if (person.asha_id !== input.asha_id)
      return NextResponse.json(
        { error: "Beneficiary is not assigned to this ASHA" },
        { status: 400 },
      );
    const structured = input.structured;
    const riskResult = evaluateVisit(structured);
    const now = new Date().toISOString();
    const visit: Visit = {
      id: crypto.randomUUID(),
      client_id: input.client_id,
      beneficiary_id: person.id,
      asha_id: input.asha_id,
      visit_date: input.confirmed_at,
      raw_transcript: input.raw_transcript,
      language: input.language,
      audio_path: null,
      structured,
      field_confidence: input.field_confidence,
      corrections: input.corrections,
      confirmed_at: input.confirmed_at,
      risk_level: riskResult.level,
      assessment_incomplete:
        !!riskResult.incomplete ||
        !!structured.unclear_fields?.length ||
        !!structured.uncertain_symptoms?.length ||
        structured.symptoms.includes("face_hands_swelling"),
      risk_reasons: riskResult.reasons,
      rule_version: riskResult.ruleVersion,
      created_at: now,
      synced_at: now,
    };
    const result = await repo.confirm(visit);
    let alert = result.alert
      ? (enrichAlerts(await repo.snapshot()).find(
          (a) => a.id === result.alert!.id,
        ) ?? null)
      : null;
    // Telegram: only for a newly created alert whose ANM chose Telegram ("pending").
    // A retry of the same visit never sends a second message.
    if (result.created && alert?.delivery_status === "pending") {
      const cfg = telegramConfig();
      const delivery = cfg
        ? await sendTelegram(
            alertMessage(alert, cfg.baseUrl ?? req.nextUrl.origin),
            cfg,
          )
        : ({
            status: "failed",
            error: "Telegram is not configured on the server",
          } as const);
      try {
        await repo.recordDelivery(alert.id, {
          status: delivery.status,
          messageId: delivery.status === "sent" ? delivery.messageId : undefined,
          error: delivery.status === "failed" ? delivery.error : undefined,
        });
        alert = {
          ...alert,
          delivery_status: delivery.status,
          delivery_error: delivery.status === "failed" ? delivery.error : null,
        };
      } catch {
        // The visit and alert are saved; a failed status write leaves "pending", which is honest.
      }
    }
    if (result.created) realtimeHub.publish("VISIT_CONFIRMED");
    return NextResponse.json({
      success: true,
      created: result.created,
      storage: repo.mode,
      notification_status: alert?.delivery_status ?? "not_configured",
      assessment_incomplete: result.visit.assessment_incomplete,
      visit: result.visit,
      alert,
      riskResult: {
        level: result.visit.risk_level,
        reasons: result.visit.risk_reasons,
        ruleVersion: result.visit.rule_version,
        incomplete: result.visit.assessment_incomplete,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof RepositoryError
            ? error.message
            : "Unable to save visit; retry with the same visit ID",
      },
      { status: error instanceof RepositoryError ? error.status : 500 },
    );
  }
}
const UpdateBody = z.object({
  alert_id: z.string().uuid(),
  action: z.enum(["acknowledge", "refer", "close"]).default("acknowledge"),
});
export async function PATCH(req: NextRequest) {
  try {
    const parsed = UpdateBody.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
      return NextResponse.json(
        { error: "Valid alert and action required" },
        { status: 400 },
      );
    const session = await sessionFrom(req, "anm");
    if (!session)
      return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    const repo = getRepository(),
      alert = await repo.updateAlert(
        parsed.data.alert_id,
        parsed.data.action,
        session.sub,
      );
    realtimeHub.publish("ALERT_STATUS_CHANGED");
    return NextResponse.json({ success: true, alert, storage: repo.mode });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof RepositoryError
            ? error.message
            : "Unable to update alert",
      },
      { status: error instanceof RepositoryError ? error.status : 500 },
    );
  }
}
