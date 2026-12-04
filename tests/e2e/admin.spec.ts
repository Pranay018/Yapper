import { expect, test } from "@playwright/test";
import { E2E_ADMIN } from "./admin-env";
import { SESSION_COOKIE, signSession } from "../../src/lib/admin/session";

/* The private dashboard can't be reached or read without an admin session,
   whatever the route: page, API, auth endpoints. Runs against the real build. */

const admin = () => signSession({ sub: "1001", login: "owner" }, E2E_ADMIN.ADMIN_SESSION_SECRET);
const nonAdmin = () => signSession({ sub: "2002", login: "someone" }, E2E_ADMIN.ADMIN_SESSION_SECRET);
const cookie = (token: string) => ({ cookie: `${SESSION_COOKIE}=${token}` });

test.describe("admin access control", () => {
  test("dashboard redirects anonymous visitors to the login page", async ({ request }) => {
    const res = await request.get("/admin/analytics", { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(res.headers()["location"]).toMatch(/\/admin\/login$/);
    const nested = await request.get("/admin/analytics/anything?range=7d", { maxRedirects: 0 });
    expect(nested.status()).toBe(307);
    const bare = await request.get("/admin", { maxRedirects: 0 });
    expect(bare.headers()["location"]).toMatch(/\/admin\/analytics$/);
  });

  test("a forged or wrongly signed cookie is treated as anonymous", async ({ request }) => {
    const forged = await signSession({ sub: "1001", login: "owner" }, "attacker-guess-secret-long-enough-0000000000");
    for (const token of ["1001", "eyJzdWIiOiIxMDAxIn0.AAAA", forged]) {
      const page = await request.get("/admin/analytics", { headers: cookie(token), maxRedirects: 0 });
      expect(page.status()).toBe(307);
      const api = await request.get("/api/admin/analytics", { headers: cookie(token) });
      expect(api.status()).toBe(401);
    }
  });

  test("API returns 401 anonymous, 403 non-admin, and no data in either", async ({ request }) => {
    const anon = await request.get("/api/admin/analytics");
    expect(anon.status()).toBe(401);
    expect(await anon.json()).toEqual({ error: "unauthorized" });
    expect(anon.headers()["cache-control"]).toContain("no-store");

    const other = await request.get("/api/admin/analytics", { headers: cookie(await nonAdmin()) });
    expect(other.status()).toBe(403);
    expect(await other.json()).toEqual({ error: "forbidden" });

    // Other methods aren't routes at all.
    expect((await request.post("/api/admin/analytics")).status()).toBe(405);
  });

  test("signed-in non-admins get 403 on the dashboard", async ({ request }) => {
    const res = await request.get("/admin/analytics", { headers: cookie(await nonAdmin()), maxRedirects: 0 });
    expect(res.status()).toBe(403);
    const html = await res.text();
    expect(html).toContain("Access denied");
    expect(html).not.toMatch(/Page views|Traffic sources/);
  });

  test("the admin can open the dashboard (setup notice until the API token is configured)", async ({ request }) => {
    const res = await request.get("/admin/analytics", { headers: cookie(await admin()) });
    expect(res.status()).toBe(200);
    expect(res.headers()["x-robots-tag"]).toContain("noindex");
    const html = await res.text();
    expect(html).toContain("owner");
    expect(html).toContain("VERCEL_ANALYTICS_TOKEN");

    const api = await request.get("/api/admin/analytics?range=7d", { headers: cookie(await admin()) });
    expect(api.status()).toBe(503);
    expect((await request.get("/api/admin/analytics?range=bogus", { headers: cookie(await admin()) })).status()).toBe(400);
  });

  test("OAuth: login sets a state cookie, callback rejects a missing or mismatched state", async ({ request }) => {
    const login = await request.get("/api/admin/auth/login", { maxRedirects: 0 });
    expect(login.status()).toBe(303);
    const location = new URL(login.headers()["location"]);
    expect(location.origin + location.pathname).toBe("https://github.com/login/oauth/authorize");
    expect(location.searchParams.get("client_id")).toBe(E2E_ADMIN.GITHUB_CLIENT_ID);
    expect(location.searchParams.get("state")).toMatch(/^[\w-]{40,}$/);
    expect(login.headers()["set-cookie"]).toMatch(/__Host-yapper-oauth-state=.*HttpOnly.*/i);

    const noState = await request.get("/api/admin/auth/callback?code=abc", { maxRedirects: 0 });
    expect(noState.headers()["location"]).toMatch(/\/admin\/login\?error=state$/);
    const wrong = await request.get("/api/admin/auth/callback?code=abc&state=guess", {
      headers: { cookie: "__Host-yapper-oauth-state=real-state-value" },
      maxRedirects: 0,
    });
    expect(wrong.headers()["location"]).toMatch(/\/admin\/login\?error=state$/);
  });

  test("logout requires a same-origin POST and clears the session", async ({ request, baseURL }) => {
    expect((await request.get("/api/admin/auth/logout")).status()).toBe(405);
    const cross = await request.post("/api/admin/auth/logout", { headers: { origin: "https://evil.example" }, maxRedirects: 0 });
    expect(cross.status()).toBe(403);
    const same = await request.post("/api/admin/auth/logout", { headers: { origin: baseURL! }, maxRedirects: 0 });
    expect(same.status()).toBe(303);
    expect(same.headers()["set-cookie"]).toMatch(/__Host-yapper-admin=;.*Max-Age=0/i);
  });
});

test.describe("admin area stays out of the public site", () => {
  test("login page is noindex and has no data", async ({ page }) => {
    const res = await page.goto("/admin/login");
    expect(res?.headers()["x-robots-tag"]).toContain("noindex");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.getByRole("link", { name: /sign in with github/i })).toBeVisible();
  });

  test("public pages link to no admin or analytics UI, and the sitemap omits it", async ({ page, request }) => {
    for (const path of ["/", "/guide", "/privacy"]) {
      await page.goto(path);
      await expect(page.locator('a[href*="/admin"]')).toHaveCount(0);
    }
    expect(await (await request.get("/sitemap.xml")).text()).not.toContain("/admin");
  });

  test("the admin dashboard renders for the admin without console errors", async ({ page, context, baseURL, browserName }) => {
    // WebKit won't store Secure cookies over plain http://localhost.
    test.skip(browserName === "webkit", "Secure cookie over http");
    await context.addCookies([
      { name: SESSION_COOKIE, value: await admin(), url: baseURL!.replace("http:", "https:"), secure: true, httpOnly: true, sameSite: "Lax" },
    ]);
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/admin/analytics");
    await expect(page.getByRole("heading", { name: "Analytics", level: 1 })).toBeVisible();
    await expect(page.getByText("The analytics API isn't connected yet.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
    expect(errors).toEqual([]);
  });
});
