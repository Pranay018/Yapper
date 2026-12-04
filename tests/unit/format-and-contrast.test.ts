import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { formatClock, formatMinutes, formatSpokenDuration } from "@/lib/format";

describe("formatClock", () => {
  it.each([
    [0, "0:00"],
    [5, "0:05"],
    [60, "1:00"],
    [75, "1:15"],
    [600, "10:00"],
    [1800, "30:00"],
    [-4, "0:00"],
    [59.9, "0:59"],
  ])("%s → %s", (input, expected) => expect(formatClock(input)).toBe(expected));
});

describe("formatSpokenDuration", () => {
  it.each([
    [0, "0 seconds"],
    [1, "1 second"],
    [60, "1 minute"],
    [61, "1 minute 1 second"],
    [125, "2 minutes 5 seconds"],
  ])("%s → %s", (input, expected) => expect(formatSpokenDuration(input)).toBe(expected));

  it("formats minute labels", () => expect(formatMinutes(5)).toBe("5 min"));
});

/** WCAG relative luminance / contrast, checked against the real CSS tokens. */
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

describe("design tokens meet WCAG AA contrast", () => {
  const css = readFileSync(resolve(__dirname, "../../src/app/globals.css"), "utf8");
  const token = (name: string) => {
    const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
    if (!m) throw new Error(`token --${name} not found`);
    return m[1];
  };

  it.each([
    ["foreground", "background"],
    ["foreground", "card"],
    ["foreground", "muted"],
    ["muted-foreground", "background"],
    ["muted-foreground", "card"],
    ["primary-foreground", "primary"],
    ["primary-foreground", "primary-hover"],
    ["primary", "card"],
    ["primary", "background"],
    ["primary", "muted"],
    ["secondary-foreground", "secondary"],
    ["accent-foreground", "accent"],
    ["destructive", "card"],
  ])("%s on %s ≥ 4.5:1", (fg, bg) => {
    expect(contrast(token(fg), token(bg))).toBeGreaterThanOrEqual(4.5);
  });

  it("documents that the decorative lavender is NOT used for text", () => {
    expect(contrast("#FFFFFF", token("lavender"))).toBeLessThan(4.5);
  });
});
