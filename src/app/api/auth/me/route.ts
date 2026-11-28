import { NextRequest, NextResponse } from "next/server";
import { sessionFrom } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const [asha, anm] = await Promise.all([
    sessionFrom(req, "asha"),
    sessionFrom(req, "anm"),
  ]);
  let village = "";
  if (asha) {
    try {
      const data = await getRepository().snapshot();
      const a = data.ashas.find((x) => x.id === asha.asha_id);
      village = data.villages.find((v) => v.id === a?.village_id)?.name ?? "";
    } catch {}
  }
  return NextResponse.json(
    {
      asha: asha ? { id: asha.asha_id, name: asha.name, village } : null,
      anm: anm ? { id: anm.sub, name: anm.name, role: anm.role } : null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
