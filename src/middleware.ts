import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { sessionFrom, type Side } from "@/lib/auth/session";

// Internal developer pages are hidden in production builds unless ENABLE_DEV_PAGES=true.
// /dev/demo (the side-by-side demo studio) stays available.
const INTERNAL = ["/dev/lab", "/dev/design-system"];

type Rule = { sides: Side[]; adminOnly?: boolean } | "public";

/** Which signed-in side an API path needs. Anything not listed needs a sign-in on either side. */
function apiRule(path: string, method: string): Rule {
  if (path.startsWith("/api/auth/")) return "public";
  if (path.startsWith("/api/dev/")) return { sides: ["anm"], adminOnly: true };
  if (path.startsWith("/api/field/")) return { sides: ["asha"] };
  if (path === "/api/visits/confirm")
    return method === "POST" ? { sides: ["asha"] } : { sides: ["anm"] };
  if (path.startsWith("/api/anm/") || path === "/api/query")
    return { sides: ["anm"] };
  // Speech, read-back, extraction, live events: either side.
  return { sides: ["asha", "anm"] };
}

const under = (path: string, base: string) =>
  path === base || path.startsWith(`${base}/`);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (INTERNAL.some((p) => under(pathname, p))) {
    if (
      process.env.NODE_ENV === "production" &&
      process.env.ENABLE_DEV_PAGES !== "true"
    )
      return new NextResponse("Not found", { status: 404 });
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    const rule = apiRule(pathname, request.method);
    if (rule === "public") return NextResponse.next();
    for (const side of rule.sides) {
      const s = await sessionFrom(request, side);
      if (s && (!rule.adminOnly || s.role === "admin"))
        return NextResponse.next();
    }
    return NextResponse.json(
      {
        error: rule.adminOnly
          ? "Administrator sign-in required"
          : "Sign in required",
      },
      { status: rule.adminOnly ? 403 : 401 },
    );
  }

  const side: Side | null = under(pathname, "/asha")
    ? "asha"
    : under(pathname, "/anm")
      ? "anm"
      : null;
  if (side && !(await sessionFrom(request, side))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?side=${side}&next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/asha/:path*", "/anm/:path*", "/dev/:path*", "/api/:path*"],
};
