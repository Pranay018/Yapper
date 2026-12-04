/**
 * Stateless admin sessions: an HMAC-SHA256-signed payload in an HttpOnly cookie.
 *
 * Uses only Web Crypto so the same code runs in Proxy, Route Handlers and
 * Server Components. The payload holds the GitHub user id and login, nothing
 * else. Whether that id is an admin is decided on every request (see access.ts),
 * so removing an id from ADMIN_GITHUB_IDS revokes access immediately, and
 * rotating ADMIN_SESSION_SECRET signs everyone out.
 */

/** `__Host-` = Secure, Path=/, no Domain: the cookie can't be set or scoped by a subdomain. */
export const SESSION_COOKIE = "__Host-yapper-admin";
export const STATE_COOKIE = "__Host-yapper-oauth-state";
export const SESSION_TTL_SECONDS = 8 * 60 * 60;
export const STATE_TTL_SECONDS = 10 * 60;
const MAX_TOKEN_LENGTH = 2048;
/** Tolerated clock skew for `iat`, in seconds. */
const SKEW_SECONDS = 60;

export interface AdminSession {
  /** GitHub numeric user id, as a string. */
  sub: string;
  /** GitHub login, for display only. Never used for authorization. */
  login: string;
  /** Issued-at and expiry, in Unix seconds. */
  iat: number;
  exp: number;
}

const encoder = new TextEncoder();

export function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]*$/.test(value)) return null;
  try {
    const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
    return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

function hmacKey(secret: string, usage: "sign" | "verify") {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [usage]);
}

function isSession(value: unknown): value is AdminSession {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.sub === "string" &&
    /^\d{1,20}$/.test(v.sub) &&
    typeof v.login === "string" &&
    v.login.length <= 39 &&
    Number.isSafeInteger(v.iat) &&
    Number.isSafeInteger(v.exp)
  );
}

export async function signSession(
  user: { sub: string; login: string },
  secret: string,
  now = Date.now(),
): Promise<string> {
  const iat = Math.floor(now / 1000);
  const payload: AdminSession = { sub: user.sub, login: user.login.slice(0, 39), iat, exp: iat + SESSION_TTL_SECONDS };
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign("HMAC", await hmacKey(secret, "sign"), encoder.encode(body));
  return `${body}.${toBase64Url(new Uint8Array(signature))}`;
}

/** Returns the session if the token is well-formed, correctly signed and unexpired; otherwise null. */
export async function verifySession(
  token: string | undefined,
  secret: string | undefined,
  now = Date.now(),
): Promise<AdminSession | null> {
  if (!token || !secret || token.length > MAX_TOKEN_LENGTH) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const signature = fromBase64Url(sig);
  if (!body || !signature) return null;

  // crypto.subtle.verify compares in constant time.
  const valid = await crypto.subtle.verify("HMAC", await hmacKey(secret, "verify"), signature, encoder.encode(body));
  if (!valid) return null;

  const bytes = fromBase64Url(body);
  if (!bytes) return null;
  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
  if (!isSession(payload)) return null;

  const t = Math.floor(now / 1000);
  if (payload.exp <= t || payload.iat > t + SKEW_SECONDS) return null;
  return payload;
}

/** Constant-time string comparison (for the OAuth state). */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function randomToken(bytes = 32): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}

/** Cookie attributes shared by every admin cookie. `__Host-` requires secure + path "/". */
export const secureCookie = { httpOnly: true, secure: true, sameSite: "lax", path: "/" } as const;
