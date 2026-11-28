import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getRepository, RepositoryError } from "@/lib/db/repository";
import {
  COOKIE,
  SESSION_HOURS,
  SUPERVISOR_ROLES,
  signSession,
  type Role,
} from "@/lib/auth/session";

export const dynamic = "force-dynamic";
const Body = z.object({
  side: z.enum(["asha", "anm"]),
  id: z.string().uuid(),
});

/** Demo sign-in: choose one of the fictional identities. Not production authentication. */
export async function POST(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "Choose an identity" }, { status: 400 });
  const { side, id } = parsed.data;
  try {
    const data = await getRepository().snapshot();
    let session;
    if (side === "asha") {
      const a = data.ashas.find((x) => x.id === id);
      if (!a?.profile_id)
        return NextResponse.json({ error: "Unknown ASHA" }, { status: 404 });
      session = {
        sub: a.profile_id,
        role: "asha" as Role,
        name: a.full_name,
        asha_id: a.id,
      };
    } else {
      const p = data.profiles.find((x) => x.id === id);
      if (!p || !SUPERVISOR_ROLES.includes(p.role as Role))
        return NextResponse.json(
          { error: "Unknown supervisor" },
          { status: 404 },
        );
      session = { sub: p.id, role: p.role as Role, name: p.full_name };
    }
    const res = NextResponse.json({ ok: true, side, name: session.name });
    res.cookies.set(COOKIE[side], await signSession(session), {
      httpOnly: true,
      sameSite: "lax",
      secure:
        process.env.NODE_ENV === "production" &&
        req.nextUrl.protocol === "https:",
      path: "/",
      maxAge: SESSION_HOURS * 3600,
    });
    return res;
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof RepositoryError ? e.message : "Sign-in failed" },
      { status: 503 },
    );
  }
}
