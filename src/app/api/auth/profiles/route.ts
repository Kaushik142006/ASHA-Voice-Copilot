import { NextResponse } from "next/server";
import { getRepository, RepositoryError } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

/** Fictional demo identities for the sign-in picker. No patient data. */
export async function GET() {
  try {
    const data = await getRepository().snapshot();
    const village = (id?: string | null) =>
      data.villages.find((v) => v.id === id)?.name ?? "";
    return NextResponse.json({
      ashas: data.ashas.map((a) => ({
        id: a.id,
        name: a.full_name,
        language: a.language,
        village: village(a.village_id),
      })),
      supervisors: data.profiles
        .filter((p) => ["anm", "mo", "admin"].includes(p.role))
        .map((p) => ({ id: p.id, name: p.full_name, role: p.role })),
    });
  } catch (e) {
    return NextResponse.json(
      {
        error:
          e instanceof RepositoryError
            ? e.message
            : "Unable to load identities",
      },
      { status: 503 },
    );
  }
}
