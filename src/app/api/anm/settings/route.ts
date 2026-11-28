import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getRepository,
  RepositoryError,
  SettingsSchema,
} from "@/lib/db/repository";
import { MOCK_ANM_ID } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

// Demo identity: the single fictional ANM. Phase 4 replaces this with the signed-in role.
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

export async function GET() {
  try {
    const data = await getRepository().snapshot();
    return NextResponse.json({
      settings: data.settings.find((s) => s.profile_id === MOCK_ANM_ID) ?? null,
    });
  } catch (e) {
    return fail(e);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const input = Body.parse(await req.json().catch(() => null));
    const settings = await getRepository().saveSettings({
      ...input,
      profile_id: MOCK_ANM_ID,
      updated_at: new Date().toISOString(),
    });
    return NextResponse.json({ settings });
  } catch (e) {
    return fail(e);
  }
}
