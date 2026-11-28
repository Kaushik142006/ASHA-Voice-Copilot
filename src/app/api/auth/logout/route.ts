import { NextRequest, NextResponse } from "next/server";
import { COOKIE, type Side } from "@/lib/auth/session";

export async function POST(req: NextRequest) {
  const side = req.nextUrl.searchParams.get("side") as Side | null;
  const res = NextResponse.json({ ok: true });
  for (const s of side && side in COOKIE ? [side] : (["asha", "anm"] as Side[]))
    res.cookies.set(COOKIE[s], "", { path: "/", maxAge: 0 });
  return res;
}
