import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Internal developer pages are hidden in production builds unless ENABLE_DEV_PAGES=true.
// /dev/demo (the side-by-side demo studio) stays available.
const INTERNAL = ["/dev/lab", "/dev/design-system"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ENABLE_DEV_PAGES !== "true" &&
    INTERNAL.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  )
    return new NextResponse("Not found", { status: 404 });
  return NextResponse.next();
}

export const config = {
  matcher: ["/dev/:path*"],
};
