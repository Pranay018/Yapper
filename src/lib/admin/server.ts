import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { type NextRequest, NextResponse } from "next/server";
import { cache } from "react";
import { type Access, checkAccess } from "@/lib/admin/access";
import { type AdminSession, SESSION_COOKIE } from "@/lib/admin/session";

/** Session check for Server Components, deduplicated per request. */
export const getAccess = cache(async (): Promise<Access> => {
  const store = await cookies();
  // Session expiry reads the clock: tell Next this is per-request work, never prerendered.
  await io();
  return checkAccess(store.get(SESSION_COOKIE)?.value);
});

/**
 * Page guard. Anonymous visitors are redirected to the login page; signed-in
 * non-admins get "forbidden" so the page can render an access-denied view.
 * The Proxy runs the same check first; this is the authoritative one.
 */
export async function requireAdmin(): Promise<AdminSession | "forbidden"> {
  const access = await getAccess();
  if (access.status === "anonymous") redirect("/admin/login");
  if (access.status === "forbidden") return "forbidden";
  return access.session;
}

export const NO_STORE = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" } as const;

export function jsonError(status: number, error: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error, ...extra }, { status, headers: NO_STORE });
}

/** Route Handler guard: returns a 401/403 response, or the admin session. */
export async function authorizeApi(request: NextRequest): Promise<AdminSession | Response> {
  const access = await checkAccess(request.cookies.get(SESSION_COOKIE)?.value);
  if (access.status === "anonymous") return jsonError(401, "unauthorized");
  if (access.status === "forbidden") return jsonError(403, "forbidden");
  return access.session;
}
