import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getRepository,
  RepositoryError,
  SettingsSchema,
} from "@/lib/db/repository";
import { sessionFrom } from "@/lib/auth/session";
import { telegramConfig } from "@/lib/notify/telegram";

export const dynamic = "force-dynamic";

// Settings belong to the signed-in supervisor.
const Body = SettingsSchema.pick({
  urgent_escalation_minutes: true,
  refer_escalation_minutes: true,
  notification_channel: true,
});

function fail(error: unknown) {
  return NextResponse.json(
    {
      error:
        error instanceof RepositoryError
          ? error.message
          : error instanceof z.ZodError
            ? "Invalid settings"
            : "Unable to save settings",
    },
    {
      status:
        error instanceof RepositoryError
          ? error.status
          : error instanceof z.ZodError
            ? 400
            : 500,
    },
  );
}

export async function GET(req: NextRequest) {
  const session = await sessionFrom(req, "anm");
  if (!session)
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  try {
    const data = await getRepository().snapshot();
    return NextResponse.json({
      settings: data.settings.find((s) => s.profile_id === session.sub) ?? null,
      telegramConfigured: telegramConfig() !== null,
    });
  } catch (e) {
    return fail(e);
  }
}

export async function PUT(req: NextRequest) {
  const session = await sessionFrom(req, "anm");
  if (!session)
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  try {
    const input = Body.parse(await req.json().catch(() => null));
    const settings = await getRepository().saveSettings({
      ...input,
      profile_id: session.sub,
      updated_at: new Date().toISOString(),
    });
    return NextResponse.json({ settings });
  } catch (e) {
    return fail(e);
  }
}
