import { type AdminSession, verifySession } from "@/lib/admin/session";

/**
 * Authorization for the private admin area. Server-only: reads secrets from
 * process.env (never NEXT_PUBLIC_*), so nothing here reaches the browser bundle.
 * Every admin page, route handler and the Proxy goes through checkAccess().
 */

const MIN_SECRET_LENGTH = 32;

export function parseAdminIds(raw: string | undefined): ReadonlySet<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => /^\d{1,20}$/.test(s)),
  );
}

export function adminConfig() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  return {
    /** Undefined unless long enough, which disables sign-in rather than accepting a weak key. */
    sessionSecret: secret && secret.length >= MIN_SECRET_LENGTH ? secret : undefined,
    githubClientId: process.env.GITHUB_CLIENT_ID || undefined,
    githubClientSecret: process.env.GITHUB_CLIENT_SECRET || undefined,
    adminIds: parseAdminIds(process.env.ADMIN_GITHUB_IDS),
  };
}

/** Names of required admin env vars that are missing or invalid (names only, never values). */
export function missingAdminConfig(): string[] {
  const cfg = adminConfig();
  const missing: string[] = [];
  if (!cfg.githubClientId) missing.push("GITHUB_CLIENT_ID");
  if (!cfg.githubClientSecret) missing.push("GITHUB_CLIENT_SECRET");
  if (!cfg.sessionSecret) missing.push(`ADMIN_SESSION_SECRET (at least ${MIN_SECRET_LENGTH} characters)`);
  if (cfg.adminIds.size === 0) missing.push("ADMIN_GITHUB_IDS");
  return missing;
}

export type Access =
  | { status: "anonymous" }
  | { status: "forbidden"; session: AdminSession }
  | { status: "admin"; session: AdminSession };

/** anonymous = no valid session (→ 401 / login); forbidden = signed in but not an admin (→ 403). */
export async function checkAccess(token: string | undefined, now = Date.now()): Promise<Access> {
  const { sessionSecret, adminIds } = adminConfig();
  const session = await verifySession(token, sessionSecret, now);
  if (!session) return { status: "anonymous" };
  return adminIds.has(session.sub) ? { status: "admin", session } : { status: "forbidden", session };
}
