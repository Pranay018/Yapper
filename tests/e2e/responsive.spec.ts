import { expect, test, type Locator, type Page } from "@playwright/test";
import { endSession, openApp, spin } from "./helpers";

const VIEWPORTS = [
  { name: "desktop-1920", width: 1920, height: 1080 },
  { name: "desktop-1440", width: 1440, height: 900 },
  { name: "desktop-1280", width: 1280, height: 800 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "mobile-360", width: 360, height: 740 },
];

async function noHorizontalScroll(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth, "page must not scroll horizontally").toBeLessThanOrEqual(innerWidth);
}

async function noVerticalScroll(page: Page) {
  const { scrollHeight, innerHeight } = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
  }));
  expect(scrollHeight, "home must fit on one screen").toBeLessThanOrEqual(innerHeight);
}

async function insideViewportX(page: Page, locator: Locator) {
  const box = await locator.boundingBox();
  const width = page.viewportSize()!.width;
  expect(box, "element should be rendered").not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(width + 0.5);
}

async function fullyInViewport(page: Page, locator: Locator) {
  await insideViewportX(page, locator);
  const box = (await locator.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height + 0.5);
}

// Layout is identical across engines; run the matrix once, on Chromium.
test.skip(({ browserName }) => browserName !== "chromium", "layout matrix runs on Chromium");

for (const vp of VIEWPORTS) {
  test.describe(`${vp.name} (${vp.width}×${vp.height})`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test("home layout: no overflow, no overlap, readable, reachable", async ({ page }, info) => {
      await openApp(page);
      await spin(page);
      await noHorizontalScroll(page);
      await noVerticalScroll(page);

      const blocks = [
        page.getByRole("radiogroup", { name: "Practice mode" }),
        page.getByRole("combobox", { name: "Topic category" }),
        page.getByRole("region", { name: "Topic" }),
        page.getByRole("radiogroup", { name: "Speaking time" }),
        page.getByRole("button", { name: "Spin again" }),
      ];
      // Stacked sections must not overlap each other.
      let previousBottom = -Infinity;
      for (const block of blocks) {
        await insideViewportX(page, block);
        const box = (await block.boundingBox())!;
        expect(box.y).toBeGreaterThanOrEqual(previousBottom - 0.5);
        previousBottom = box.y + box.height;
      }
      // Every block, including the action buttons, is on screen without scrolling.
      for (const block of blocks) await fullyInViewport(page, block);
      // Deep Research adds a "Research time" line; it must still fit.
      await page.getByRole("radio", { name: /deep research/i }).click();
      await spin(page);
      await noVerticalScroll(page);
      await page.getByRole("radio", { name: /quick fire/i }).click();
      await spin(page);

      // The two action buttons sit side by side without overlapping.
      const a = (await page.getByRole("button", { name: "Spin again" }).boundingBox())!;
      const b = (await page.getByRole("button", { name: /start speaking/i }).boundingBox())!;
      expect(a.x + a.width <= b.x + 0.5 || a.y + a.height <= b.y + 0.5).toBe(true);
      // Touch targets: at least 44px tall.
      expect(a.height).toBeGreaterThanOrEqual(44);
      await insideViewportX(page, page.getByRole("button", { name: "Settings" }));

      // Readability: body copy ≥ 12px, topic ≥ 40px.
      const sizes = await page.evaluate(() => ({
        blurb: parseFloat(getComputedStyle(document.querySelector('[data-testid="mode-blurb"]')!).fontSize),
        topic: parseFloat(getComputedStyle(document.querySelector('[data-testid="topic-text"]')!).fontSize),
      }));
      expect(sizes.blurb).toBeGreaterThanOrEqual(12);
      expect(sizes.topic).toBeGreaterThanOrEqual(40);

      await page.screenshot({ path: info.outputPath(`${vp.name}-home.png`), fullPage: true });
    });

    test("settings dialog fits the screen", async ({ page }, info) => {
      await page.goto("/");
      await page.getByRole("button", { name: "Settings" }).click();
      const dialog = page.getByRole("dialog", { name: "Settings" });
      await expect(dialog).toBeVisible();
      await fullyInViewport(page, dialog);
      await fullyInViewport(page, dialog.getByRole("button", { name: "Done" }));
      await noHorizontalScroll(page);
      await page.screenshot({ path: info.outputPath(`${vp.name}-settings.png`) });
    });

    test("speaking and research sessions fit the screen", async ({ page }, info) => {
      await openApp(page);
      await spin(page);
      await page.getByRole("button", { name: /start speaking/i }).click();
      const dialog = page.getByRole("dialog");
      await fullyInViewport(page, page.getByRole("timer"));
      await fullyInViewport(page, dialog.getByRole("button", { name: "Pause" }));
      await insideViewportX(page, dialog.getByRole("list", { name: "Speech structure" }));
      await noHorizontalScroll(page);
      await page.screenshot({ path: info.outputPath(`${vp.name}-speaking.png`) });

      await endSession(page);
      await page.getByRole("radio", { name: /deep research/i }).click();
      await spin(page);
      await page.getByRole("button", { name: /start research/i }).click();
      await fullyInViewport(page, page.getByRole("timer"));
      await fullyInViewport(page, page.getByRole("button", { name: "Done researching" }));
      await insideViewportX(page, page.getByRole("region", { name: "Research guide" }));
      await noHorizontalScroll(page);
      await page.screenshot({ path: info.outputPath(`${vp.name}-research.png`), fullPage: true });
    });
  });
}
