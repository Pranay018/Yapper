import { expect, test } from "@playwright/test";
import { digits, openApp, pool, readPrefs, spin, topicText, trackErrors } from "./helpers";

test.describe("complete user journey", () => {
  test("all 15 steps: practice, research, settings, persistence", async ({ page }) => {
    test.slow();
    const errors = trackErrors(page);
    // 1. Open the homepage
    await openApp(page);
    await expect(page).toHaveTitle(/Yapper/);
    await expect(page.getByText("Spin for a topic")).toBeVisible();
    await expect(page.getByRole("button", { name: /start speaking/i })).toBeDisabled();

    // 2. Select Quick Fire mode (default) and check it's active
    const quickFire = page.getByRole("radio", { name: /quick fire/i });
    await quickFire.click();
    await expect(quickFire).toHaveAttribute("aria-checked", "true");

    // 3. Choose a category
    await page.getByRole("combobox", { name: "Topic category" }).click();
    await page.getByRole("option", { name: "Science" }).click();
    await expect(page.getByRole("combobox", { name: "Topic category" })).toContainText("Science");

    // 4. Generate a random topic (from the chosen category)
    const first = await spin(page);
    expect(pool("science", "quickFire")).toContain(first);

    // 5. Generate another topic: different, same category
    const second = await spin(page);
    expect(second).not.toBe(first);
    expect(pool("science", "quickFire")).toContain(second);

    // 6. Start the speaking timer (1 minute)
    await page.getByRole("radio", { name: "1 minute" }).click();
    await page.getByRole("button", { name: /start speaking/i }).click();
    const dialog = page.getByRole("dialog", { name: second });
    await expect(dialog).toBeVisible();
    await expect(digits(page)).toHaveText("1:00");
    await page.clock.runFor(10_000);
    await expect(digits(page)).toHaveText("0:50");

    // 7. Pause and resume
    await dialog.getByRole("button", { name: "Pause" }).click();
    await page.clock.runFor(20_000);
    await expect(digits(page)).toHaveText("0:50");
    await dialog.getByRole("button", { name: "Resume" }).click();
    await page.clock.runFor(5_000);
    await expect(digits(page)).toHaveText("0:45");

    // 8. Reset (only offered while paused, to avoid accidents)
    await expect(dialog.getByRole("button", { name: "Reset" })).toHaveCount(0);
    await dialog.getByRole("button", { name: "Pause" }).click();
    await dialog.getByRole("button", { name: "Reset" }).click();
    await expect(digits(page)).toHaveText("1:00");
    await dialog.getByRole("button", { name: "Resume" }).click();

    // 9. Complete a timer session
    await page.clock.runFor(61_000);
    await expect(dialog.getByText("Time's up. Nice work!")).toBeVisible();
    await expect(digits(page)).toHaveText("0:00");
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toBeHidden();

    // 10. Switch to Deep Research
    await page.getByRole("radio", { name: /deep research/i }).click();
    await expect(page.getByText("Spin for a topic")).toBeVisible();
    const researchTopic = await spin(page);
    expect(pool("science", "deepResearch")).toContain(researchTopic);

    // 11. Start the research timer (10 min default) and let it run out
    await page.getByRole("button", { name: /start research/i }).click();
    const research = page.getByRole("dialog", { name: researchTopic });
    await expect(digits(page)).toHaveText("10:00");
    await expect(research.getByRole("region", { name: "Research guide" })).toBeVisible();
    // Jump 10 minutes at once (like a backgrounded tab) rather than replaying ~3000 ticks.
    await page.clock.fastForward(10 * 60_000);
    await expect(research.getByText(/research complete/i)).toBeVisible();

    // 12. Transition to speaking
    await research.getByRole("button", { name: /i'm ready to speak/i }).click();
    await expect(digits(page)).toHaveText("1:00");
    await expect(research.getByText("Speak!")).toBeVisible();
    await page.clock.runFor(6_000); // past the 5s threshold, so ending asks first
    await research.getByRole("button", { name: /end session/i }).click();
    await expect(research.getByText(/end this session\?/i)).toBeVisible();
    await research.getByRole("button", { name: "End session" }).click();
    await expect(research).toBeHidden();

    // 13. Change settings
    await page.getByRole("button", { name: "Settings" }).click();
    const settings = page.getByRole("dialog", { name: "Settings" });
    await settings.getByRole("radiogroup", { name: "Research time" }).getByRole("radio", { name: "20 minutes" }).click();
    await settings.getByRole("radiogroup", { name: "Speaking time" }).getByRole("radio", { name: "3 minutes" }).click();
    await settings.getByRole("switch", { name: "Sound effects" }).click();
    await settings.getByRole("button", { name: "Done" }).click();
    await expect(settings).toBeHidden();

    // 14. Refresh the browser
    await page.reload();

    // 15. Preferences persisted in localStorage and reflected in the UI
    expect(await readPrefs(page)).toEqual({
      speakingMinutes: 3,
      researchMinutes: 20,
      soundEnabled: false,
      mode: "deep-research",
      categoryId: "science",
    });
    await expect(page.getByRole("radio", { name: /deep research/i })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByRole("combobox", { name: "Topic category" })).toContainText("Science");
    await expect(page.getByRole("radio", { name: "3 minutes" })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("research-time-note")).toContainText("20 min");
    await page.getByRole("button", { name: "Settings" }).click();
    await expect(page.getByRole("switch", { name: "Sound effects" })).toHaveAttribute("aria-checked", "false");

    expect(errors).toEqual([]);
  });

  test("Escape pauses a running session instead of discarding it", async ({ page }) => {
    await openApp(page);
    await spin(page);
    await page.getByRole("button", { name: /start speaking/i }).click();
    await page.clock.runFor(4_000);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
    const frozen = await digits(page).textContent();
    await page.clock.runFor(10_000);
    await expect(digits(page)).toHaveText(frozen!);
  });

  test("timer stays accurate when the clock jumps (background tab)", async ({ page }) => {
    await openApp(page);
    await spin(page);
    await page.getByRole("button", { name: /start speaking/i }).click(); // default 2 min
    // Simulate a throttled tab: wall time jumps 70s without timers firing.
    await page.clock.fastForward(70_000);
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(digits(page)).toHaveText("0:50");
  });

  test("keyboard-only: spin and start a session", async ({ page }) => {
    await openApp(page);
    const spinButton = page.getByRole("button", { name: "Spin" });
    await spinButton.focus();
    await page.keyboard.press("Enter");
    await page.clock.runFor(2500);
    await expect(topicText(page)).toBeVisible();
    // Tab moves from "Spin again" to "Start speaking"
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: /start speaking/i })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Pause" })).toBeFocused();
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: "Resume" })).toBeFocused();
  });
});
