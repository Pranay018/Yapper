import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { trackErrors } from "./helpers";

// Site-level checks: every public route, metadata, structured data, links,
// security headers and accessibility of the content pages.
// Layout-independent, so they run once on Chromium.
test.skip(({ browserName }) => browserName !== "chromium", "site checks run once, on Chromium");

const PAGES = ["/", "/guide", "/privacy"] as const;

async function jsonLdTypes(page: Page): Promise<string[]> {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(blocks.length, "page should have JSON-LD").toBeGreaterThan(0);
  return blocks.flatMap((b) => (JSON.parse(b)["@graph"] as { "@type": string }[]).map((n) => n["@type"]));
}

for (const path of PAGES) {
  test(`${path}: loads cleanly with title, description, canonical, one h1 and JSON-LD`, async ({ page }) => {
    const errors = trackErrors(page);
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveTitle(/Yapper/);
    expect(await page.locator('meta[name="description"]').getAttribute("content")).toBeTruthy();
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    expect(new URL(canonical!).pathname.replace(/\/$/, "")).toBe(path.replace(/\/$/, ""));
    expect(await page.locator('meta[property="og:image"]').getAttribute("content")).toMatch(/opengraph-image/);
    await expect(page.locator("h1")).toHaveCount(1);
    expect(await jsonLdTypes(page)).toEqual(expect.arrayContaining(["Organization", "WebSite"]));

    // CSP violations and hydration errors both surface as console errors.
    expect(errors).toEqual([]);
  });
}

test("guide exposes its FAQ as visible headings and FAQPage data", async ({ page }) => {
  await page.goto("/guide");
  const types = await jsonLdTypes(page);
  expect(types).toEqual(expect.arrayContaining(["FAQPage", "BreadcrumbList", "WebPage"]));
  const faqData = (await page.locator('script[type="application/ld+json"]').allTextContents())
    .flatMap((b) => JSON.parse(b)["@graph"])
    .find((n: { "@type": string }) => n["@type"] === "FAQPage");
  // Every question in the structured data must be visible on the page.
  for (const q of faqData.mainEntity as { name: string }[]) {
    await expect(page.getByRole("heading", { level: 3, name: q.name })).toBeVisible();
  }
});

test("every internal link on every page resolves", async ({ page, request }) => {
  const seen = new Set<string>();
  for (const path of PAGES) {
    await page.goto(path);
    const hrefs = await page.locator("a[href^='/']").evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
    hrefs.forEach((h) => seen.add(h.split("#")[0]));
  }
  expect(seen.size).toBeGreaterThan(1);
  for (const href of seen) {
    expect((await request.get(href)).status(), href).toBe(200);
  }
});

test("footer links reach the guide and privacy pages", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Guide" }).click();
  await expect(page).toHaveURL(/\/guide$/);
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("radiogroup", { name: "Practice mode" })).toBeVisible();
});

test("unknown routes return a branded 404 that is not indexed", async ({ page }) => {
  const response = await page.goto("/definitely-not-a-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/doesn.t exist/);
  const robots = await page.locator('meta[name="robots"]').evaluateAll((m) => m.map((x) => x.getAttribute("content")));
  expect(robots.every((r) => r?.includes("noindex"))).toBe(true);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await page.getByRole("link", { name: "Go to Yapper" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("robots.txt, sitemap.xml, manifest, llms.txt and icons are served", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toMatch(/User-Agent: \*/i);

  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const path of ["/guide", "/privacy"]) expect(sitemap).toContain(`${path}</loc>`);

  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.short_name).toBe("Yapper");

  const llms = await request.get("/llms.txt");
  expect(llms.headers()["content-type"]).toContain("text/plain");
  expect(await llms.text()).toContain("# Yapper");

  for (const asset of ["/opengraph-image", "/apple-icon"]) {
    const res = await request.get(asset);
    expect(res.status(), asset).toBe(200);
    expect(res.headers()["content-type"]).toBe("image/png");
  }
});

test("security headers are set and the framework isn't advertised", async ({ request }) => {
  const headers = (await request.get("/")).headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["content-security-policy"]).toContain("object-src 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["permissions-policy"]).toContain("microphone=()");
  expect(headers["strict-transport-security"]).toContain("max-age=");
  expect(headers["x-powered-by"]).toBeUndefined();
});

for (const path of ["/guide", "/privacy", "/definitely-not-a-page"]) {
  test(`${path}: no axe WCAG 2.1 AA violations`, async ({ page }) => {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(violations).toEqual([]);
  });
}
