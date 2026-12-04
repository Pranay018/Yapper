// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { checkAccess, missingAdminConfig, parseAdminIds } from "@/lib/admin/access";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, safeEqual, signSession, verifySession } from "@/lib/admin/session";

const SECRET = "unit-test-secret-that-is-long-enough-123";
const ADMIN = { sub: "1001", login: "owner" };
const OTHER = { sub: "2002", login: "someone" };

describe("session tokens", () => {
  it("round-trips a signed session", async () => {
    const token = await signSession(ADMIN, SECRET);
    expect(await verifySession(token, SECRET)).toMatchObject(ADMIN);
  });

  it("rejects a tampered payload", async () => {
    const token = await signSession(OTHER, SECRET);
    const [, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ ...ADMIN, iat: 1, exp: 9_999_999_999 })).toString("base64url");
    expect(await verifySession(`${forged}.${sig}`, SECRET)).toBeNull();
  });

  it("rejects a tampered signature, a wrong secret, garbage and missing input", async () => {
    const token = await signSession(ADMIN, SECRET);
    const flipped = token.slice(0, -2) + (token.endsWith("AA") ? "BB" : "AA");
    expect(await verifySession(flipped, SECRET)).toBeNull();
    expect(await verifySession(token, `${SECRET}-other`)).toBeNull();
    expect(await verifySession("not-a-token", SECRET)).toBeNull();
    expect(await verifySession("a.b.c", SECRET)).toBeNull();
    expect(await verifySession("x".repeat(5000), SECRET)).toBeNull();
    expect(await verifySession(undefined, SECRET)).toBeNull();
    expect(await verifySession(token, undefined)).toBeNull();
  });

  it("expires after the TTL and rejects tokens issued in the future", async () => {
    const now = Date.UTC(2026, 0, 1);
    const token = await signSession(ADMIN, SECRET, now);
    expect(await verifySession(token, SECRET, now + (SESSION_TTL_SECONDS - 1) * 1000)).not.toBeNull();
    expect(await verifySession(token, SECRET, now + SESSION_TTL_SECONDS * 1000)).toBeNull();
    expect(await verifySession(token, SECRET, now - 10 * 60_000)).toBeNull();
  });

  it("compares strings safely", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});

describe("authorization", () => {
  beforeEach(() => {
    vi.stubEnv("ADMIN_SESSION_SECRET", SECRET);
    vi.stubEnv("ADMIN_GITHUB_IDS", " 1001 , not-an-id ");
    vi.stubEnv("GITHUB_CLIENT_ID", "id");
    vi.stubEnv("GITHUB_CLIENT_SECRET", "secret");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("parses only numeric admin ids", () => {
    expect([...parseAdminIds("1, 22 ,abc,,3x, 4")]).toEqual(["1", "22", "4"]);
    expect(parseAdminIds(undefined).size).toBe(0);
  });

  it("anonymous without a valid session, forbidden for non-admins, admin for listed ids", async () => {
    expect((await checkAccess(undefined)).status).toBe("anonymous");
    expect((await checkAccess(await signSession(OTHER, SECRET))).status).toBe("forbidden");
    expect((await checkAccess(await signSession(ADMIN, SECRET))).status).toBe("admin");
  });

  it("removing an id from ADMIN_GITHUB_IDS revokes access immediately", async () => {
    const token = await signSession(ADMIN, SECRET);
    vi.stubEnv("ADMIN_GITHUB_IDS", "3003");
    expect((await checkAccess(token)).status).toBe("forbidden");
  });

  it("fails closed with a missing or short secret", async () => {
    const token = await signSession(ADMIN, SECRET);
    vi.stubEnv("ADMIN_SESSION_SECRET", "short");
    expect((await checkAccess(token)).status).toBe("anonymous");
    expect(missingAdminConfig().join()).toContain("ADMIN_SESSION_SECRET");
  });
});

describe("protected API routes", () => {
  beforeEach(() => {
    vi.stubEnv("ADMIN_SESSION_SECRET", SECRET);
    vi.stubEnv("ADMIN_GITHUB_IDS", "1001");
    vi.stubEnv("VERCEL_ANALYTICS_TOKEN", "");
    vi.stubEnv("VERCEL_ANALYTICS_PROJECT_ID", "");
  });
  afterEach(() => vi.unstubAllEnvs());

  const call = async (cookie?: string, query = "") => {
    const { GET } = await import("@/app/api/admin/analytics/route");
    const req = new NextRequest(`http://localhost/api/admin/analytics${query}`, {
      headers: cookie ? { cookie: `${SESSION_COOKIE}=${cookie}` } : {},
    });
    return GET(req);
  };

  it("401 without a session and with a forged one", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("forged.token")).status).toBe(401);
    expect((await call(await signSession(ADMIN, "a-different-secret-that-is-long-enough"))).status).toBe(401);
  });

  it("403 for a signed-in non-admin, never leaking data", async () => {
    const res = await call(await signSession(OTHER, SECRET));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "forbidden" });
    expect(res.headers.get("cache-control")).toContain("no-store");
  });

  it("validates input for admins before doing any work", async () => {
    const token = await signSession(ADMIN, SECRET);
    expect((await call(token, "?range=999d")).status).toBe(400);
    expect((await call(token, "?range=7d&interval=month")).status).toBe(400);
    expect((await call(token, "?top=7")).status).toBe(400);
    const res = await call(token, "?range=7d");
    expect(res.status).toBe(503);
    expect((await res.json()).missing).toEqual(["VERCEL_ANALYTICS_TOKEN", "VERCEL_ANALYTICS_PROJECT_ID"]);
  });

  it("logout refuses cross-site requests", async () => {
    const { POST } = await import("@/app/api/admin/auth/logout/route");
    const cross = new NextRequest("http://localhost/api/admin/auth/logout", {
      method: "POST",
      headers: { origin: "https://evil.example", host: "localhost" },
    });
    expect((await POST(cross)).status).toBe(403);
    const same = new NextRequest("http://localhost/api/admin/auth/logout", {
      method: "POST",
      headers: { origin: "http://localhost", host: "localhost" },
    });
    const res = await POST(same);
    expect(res.status).toBe(303);
    expect(res.headers.get("set-cookie")).toMatch(new RegExp(`${SESSION_COOKIE}=;.*Max-Age=0`, "i"));
  });
});
