import type { Interval } from "@/lib/analytics/ranges";

const full = new Intl.NumberFormat("en-US");
const compactFmt = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** 1284 → "1,284"; 12_900 → "12.9K" (only from 10,000 up). */
export const formatCount = (n: number) => (Math.abs(n) >= 10_000 ? compactFmt.format(n) : full.format(Math.round(n)));
export const formatFull = (n: number) => full.format(Math.round(n));
export const formatPercent = (n: number, digits = 0) => `${n.toFixed(digits)}%`;
export const formatSigned = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n).toFixed(1)}%`;

let regionNames: Intl.DisplayNames | null = null;
export function countryName(code: string | null): string {
  if (!code) return "Unknown";
  try {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return regionNames.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

export const titleCase = (s: string | null) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "Unknown");

/** Bucket label in UTC, matching Vercel's buckets. */
export function bucketLabel(t: number, interval: Interval, long = false): string {
  const d = new Date(t);
  const opts: Intl.DateTimeFormatOptions =
    interval === "hour"
      ? { hour: "numeric", ...(long && { month: "short", day: "numeric" }), timeZone: "UTC" }
      : interval === "month"
        ? { month: "short", year: "numeric", timeZone: "UTC" }
        : { month: "short", day: "numeric", ...(long && { year: "numeric" }), timeZone: "UTC" };
  const label = d.toLocaleString("en-US", opts);
  return interval === "week" && long ? `Week of ${label}` : label;
}

/** Clean axis ticks: 0 … ≥max in 3–5 steps of 1/2/5 × 10ⁿ. */
export function niceTicks(max: number, target = 4): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / target;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const step2 = Math.max(1, step);
  const ticks: number[] = [];
  for (let v = 0; v < max + step2; v += step2) ticks.push(v);
  return ticks;
}
