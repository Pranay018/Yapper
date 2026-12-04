import { type NextRequest, NextResponse } from "next/server";
import { NO_STORE, jsonError } from "@/lib/admin/server";
import { SESSION_COOKIE, secureCookie } from "@/lib/admin/session";

/** Same-origin check: browsers always send Origin on form POSTs, so cross-site requests are refused. */
function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError(403, "forbidden");
  const res = NextResponse.redirect(new URL("/admin/login?signed_out=1", request.url), { status: 303, headers: NO_STORE });
  res.cookies.set(SESSION_COOKIE, "", { ...secureCookie, maxAge: 0 });
  return res;
}
