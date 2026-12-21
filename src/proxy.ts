import { type NextRequest, NextResponse } from "next/server";

/**
 * Report pages stream, so a missing report can only become a "soft" 404 (status 200 plus a
 * noindex tag). Malformed ids are rejected here, before streaming starts, with a real 404.
 * Kept to a format check: Proxy should stay fast and never fetch content.
 */
const REPORT_ID = /^[23456789abcdefghjkmnpqrstuvwxyz]{12}$/;

export function proxy(request: NextRequest) {
  const id = request.nextUrl.pathname.split("/")[2] ?? "";
  if (!REPORT_ID.test(id)) {
    // Rewriting to a path with no route renders the not-found page with a 404 status.
    return NextResponse.rewrite(new URL("/report-not-found", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: "/r/:id",
};
