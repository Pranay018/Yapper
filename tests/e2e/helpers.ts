import { expect, type Page } from "@playwright/test";
import topics from "../../src/data/topics.json";

export const PREFS_KEY = "yapper:preferences:v1";

export function pool(categoryId: string, mode: "quickFire" | "deepResearch"): string[] {
  const c = topics.categories.find((x) => x.id === categoryId);
  if (!c) throw new Error(`unknown category ${categoryId}`);
  return c[mode];
}

/** Collect console errors and uncaught exceptions for the whole test. */
export function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

export const digits = (page: Page) => page.getByTestId("timer-digits");
export const topicText = (page: Page) => page.getByTestId("topic-text");

/** Click Spin and fast-forward the (installed) clock past the reel animation. */
export async function spin(page: Page): Promise<string> {
  await page.getByRole("button", { name: /^spin( again)?$/i }).click();
  await page.clock.runFor(2500);
  await expect(page.getByText("Your topic", { exact: true })).toBeVisible();
  return (await topicText(page).textContent())!.trim();
}

export async function readPrefs(page: Page) {
  return page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), PREFS_KEY);
}

/**
 * Open the app with a frozen fake clock: time only moves when the test calls
 * clock.runFor / fastForward, so timer assertions are exact even under load.
 */
export async function openApp(page: Page, path = "/") {
  const start = new Date("2026-06-01T09:00:00Z");
  await page.clock.install({ time: start });
  await page.goto(path);
  await page.clock.pauseAt(new Date(start.getTime() + 60_000));
}

/** End the current session, confirming if the app asks. */
export async function endSession(page: Page) {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /end session/i }).click();
  const confirm = dialog.getByRole("button", { name: "Keep going" });
  if (await confirm.isVisible()) await dialog.getByRole("button", { name: "End session" }).click();
  await expect(dialog).toBeHidden();
}
