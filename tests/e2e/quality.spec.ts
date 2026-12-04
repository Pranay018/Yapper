import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { digits, endSession, openApp, spin, topicText, trackErrors } from "./helpers";

// axe schedules its own timers, so let the page clock run during a scan.
async function scan(page: Page) {
  await page.clock.resume();
  return (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations;
}

test.describe("accessibility (axe-core, WCAG 2.1 AA)", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "axe scan once, on Chromium");

  test("home, empty state", async ({ page }) => {
    await page.goto("/");
    await page.getByText("Spin for a topic").waitFor();
    expect(await scan(page)).toEqual([]);
  });

  test("home with a topic", async ({ page }) => {
    await openApp(page);
    await spin(page);
    expect(await scan(page)).toEqual([]);
  });

  test("settings dialog", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Settings" }).click();
    await page.getByRole("dialog").waitFor();
    expect(await scan(page)).toEqual([]);
  });

  test("speaking, research and finished sessions", async ({ page }) => {
    await openApp(page);
    await spin(page);
    await page.getByRole("button", { name: /start speaking/i }).click();
    await page.getByRole("dialog").waitFor();
    expect(await scan(page)).toEqual([]);

    await page.clock.runFor(2 * 60_000 + 500);
    await expect(page.getByText("Time's up. Nice work!")).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await page.getByRole("button", { name: "Close" }).click();

    await page.getByRole("radio", { name: /deep research/i }).click();
    await spin(page);
    await page.getByRole("button", { name: /start research/i }).click();
    await page.getByRole("region", { name: "Research guide" }).waitFor();
    expect(await scan(page)).toEqual([]);
  });

  test("focus is clearly visible on keyboard focus", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab"); // brand link
    const outline = await page.evaluate(() => {
      const s = getComputedStyle(document.activeElement!);
      return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
    });
    expect(outline.style).not.toBe("none");
    expect(outline.width).toBeGreaterThanOrEqual(2);
  });
});

test.describe("stability", () => {
  test("rapid Spin clicks start only one spin and land once", async ({ page }) => {
    const errors = trackErrors(page);
    await openApp(page);
    // 25 synchronous clicks within the same frame, faster than any human.
    await page.evaluate(() => {
      const button = [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Spin")!;
      for (let i = 0; i < 25; i++) button.click();
    });
    await expect(page.getByRole("button", { name: /spinning/i })).toBeDisabled();
    await page.clock.runFor(2500);
    await expect(topicText(page)).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Spin again" })).toBeEnabled();
    expect(errors).toEqual([]);
  });

  test("rapid Start clicks open exactly one session", async ({ page }) => {
    await openApp(page);
    await spin(page);
    await page.evaluate(() => {
      const button = [...document.querySelectorAll("button")].find((b) => /start speaking/i.test(b.textContent ?? ""))!;
      for (let i = 0; i < 10; i++) button.click();
    });
    await expect(page.getByRole("dialog")).toHaveCount(1);
    await expect(digits(page)).toHaveText("2:00");
  });

  test("40 consecutive spins: no immediate repeats, no errors", async ({ page }) => {
    test.slow(); // 40 full reel animations
    const errors = trackErrors(page);
    await openApp(page);
    let previous = "";
    for (let i = 0; i < 40; i++) {
      const topic = await spin(page);
      expect(topic).not.toBe(previous);
      previous = topic;
    }
    expect(errors).toEqual([]);
  });

  test("simultaneous sessions in separate browsers stay isolated", async ({ browser }) => {
    test.slow(); // six browser contexts at once
    const users = await Promise.all(
      Array.from({ length: 6 }, async () => {
        const context = await browser.newContext();
        const page = await context.newPage();
        await openApp(page);
        return { context, page };
      }),
    );

    // Each user picks a different duration, then they all start at once.
    const minutes = [1, 2, 3, 5, 1, 2];
    await Promise.all(
      users.map(async ({ page }, i) => {
        await spin(page);
        await page.getByRole("radio", { name: `${minutes[i]} minute${minutes[i] === 1 ? "" : "s"}` }).click();
        await page.getByRole("button", { name: /start speaking/i }).click();
      }),
    );
    // User 0 pauses; everyone else keeps running for 30s.
    await users[0].page.getByRole("button", { name: "Pause" }).click();
    await Promise.all(users.map(({ page }) => page.clock.runFor(30_000)));

    await expect(digits(users[0].page)).toHaveText("1:00"); // paused: untouched
    for (let i = 1; i < users.length; i++) {
      const left = minutes[i] * 60 - 30;
      await expect(digits(users[i].page)).toHaveText(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`);
      const stored = await users[i].page.evaluate(() => localStorage.getItem("yapper:preferences:v1"));
      // The 2-minute default is never written because it was never changed.
      expect(JSON.parse(stored ?? "{}").speakingMinutes ?? 2).toBe(minutes[i]);
    }
    await Promise.all(users.map(({ context }) => context.close()));
  });

  test("no memory growth over many spins and sessions (Chromium heap)", async ({ page, browserName }) => {
    // 50 full spin + session cycles: ~60s alone, but it shares the CPU with the
    // other parallel workers, so give it explicit headroom (not test.slow's 90s).
    test.setTimeout(180_000);
    test.skip(browserName !== "chromium", "uses Chrome DevTools Protocol");
    await openApp(page);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Performance.enable");
    const heap = async () => {
      await cdp.send("HeapProfiler.collectGarbage");
      const { metrics } = await cdp.send("Performance.getMetrics");
      return metrics.find((m) => m.name === "JSHeapUsedSize")!.value;
    };

    // Warm-up cycle so lazy chunks/fonts don't count as growth.
    await spin(page);
    await page.getByRole("button", { name: /start speaking/i }).click();
    await endSession(page);
    const cycle = async () => {
      await spin(page);
      await page.getByRole("button", { name: /start speaking/i }).click();
      await page.clock.runFor(6_000);
      await page.getByRole("button", { name: "Pause" }).click();
      await endSession(page);
    };
    const mb = (bytes: number) => (bytes / 1048576).toFixed(2);

    const start = await heap();
    for (let i = 0; i < 25; i++) await cycle();
    const mid = await heap();
    for (let i = 0; i < 25; i++) await cycle();
    const end = await heap();

    const firstHalf = (mid - start) / 1048576;
    const secondHalf = (end - mid) / 1048576;
    const note = `start ${mb(start)} MB, after 25 cycles ${mb(mid)} MB, after 50 cycles ${mb(end)} MB`;
    test.info().annotations.push({ type: "heap", description: note });
    console.log(`[heap] ${note}`);
    // A leak grows linearly; warm-up (JIT, caches) flattens. The second 25
    // cycles must add far less than 1 MB.
    expect(secondHalf).toBeLessThan(1);
    expect(firstHalf + secondHalf).toBeLessThan(3);
  });
});
