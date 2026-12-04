/** Date ranges and chart intervals for the admin dashboard. Pure and allowlist-validated. */

export type Interval = "hour" | "day" | "week" | "month";

interface RangeDef {
  label: string;
  short: string;
  /** Length of the window in hours. */
  hours: number;
  /** Allowed chart intervals; the first is the default. */
  intervals: readonly Interval[];
}

export const RANGES = {
  "24h": { label: "Last 24 hours", short: "24h", hours: 24, intervals: ["hour"] },
  "7d": { label: "Last 7 days", short: "7d", hours: 7 * 24, intervals: ["day"] },
  "30d": { label: "Last 30 days", short: "30d", hours: 30 * 24, intervals: ["day", "week"] },
  "90d": { label: "Last 90 days", short: "90d", hours: 90 * 24, intervals: ["day", "week", "month"] },
  "12m": { label: "Last 12 months", short: "12m", hours: 365 * 24, intervals: ["week", "month"] },
} as const satisfies Record<string, RangeDef>;

export type RangeKey = keyof typeof RANGES;
export const DEFAULT_RANGE: RangeKey = "7d";
export const TOP_PAGE_LIMITS = [10, 25, 50, 100] as const;
export type TopPageLimit = (typeof TOP_PAGE_LIMITS)[number];

export const INTERVAL_LABELS: Record<Interval, string> = {
  hour: "Hourly",
  day: "Daily",
  week: "Weekly",
  month: "Monthly",
};

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Window ends are rounded down to this, so repeated loads share cache entries. */
export const CACHE_BUCKET_MS = 5 * 60_000;

/**
 * How many days of history the Vercel plan keeps (Hobby: 1 month, Pro: 12 months,
 * Plus/Enterprise: 24 months). Ranges and comparisons beyond it are hidden rather
 * than shown as misleading zeros.
 */
export function retentionDays(raw = process.env.ANALYTICS_RETENTION_DAYS): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 730 ? n : 30;
}

export function availableRanges(retention: number): RangeKey[] {
  return (Object.keys(RANGES) as RangeKey[]).filter((k) => RANGES[k].hours <= Math.max(retention, 7) * 24);
}

export function parseRange(raw: unknown, retention: number): RangeKey | null {
  return typeof raw === "string" && (availableRanges(retention) as string[]).includes(raw) ? (raw as RangeKey) : null;
}

export function parseInterval(raw: unknown, range: RangeKey): Interval | null {
  const allowed: readonly string[] = RANGES[range].intervals;
  return typeof raw === "string" && allowed.includes(raw) ? (raw as Interval) : null;
}

export function parseTopLimit(raw: unknown): TopPageLimit | null {
  const n = Number(raw);
  return (TOP_PAGE_LIMITS as readonly number[]).includes(n) ? (n as TopPageLimit) : null;
}

export interface Window {
  since: number;
  until: number;
}

export function currentWindow(range: RangeKey, now = Date.now()): Window {
  const until = Math.floor(now / CACHE_BUCKET_MS) * CACHE_BUCKET_MS;
  return { since: until - RANGES[range].hours * HOUR, until };
}

/** The equal-length window just before `win`, or null if it reaches past the retained history. */
export function previousWindow(win: Window, retention: number, now = Date.now()): Window | null {
  const length = win.until - win.since;
  const since = win.since - length;
  if (since < now - retention * DAY) return null;
  return { since, until: win.since };
}

/** Today so far, from 00:00 UTC. */
export function todayWindow(now = Date.now()): Window {
  const until = Math.floor(now / CACHE_BUCKET_MS) * CACHE_BUCKET_MS;
  const d = new Date(now);
  return { since: Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()), until };
}

export function lastDaysWindow(days: number, now = Date.now()): Window {
  const until = Math.floor(now / CACHE_BUCKET_MS) * CACHE_BUCKET_MS;
  return { since: until - days * DAY, until };
}

/** Bucket starts for fixed-size intervals (hour/day, UTC), used to show quiet periods as 0. */
export function bucketStarts(win: Window, interval: Interval): number[] | null {
  const size = interval === "hour" ? HOUR : interval === "day" ? DAY : null;
  if (!size) return null;
  const out: number[] = [];
  for (let t = Math.floor(win.since / size) * size; t <= win.until; t += size) out.push(t);
  return out;
}

/** Percent change; null when there's no baseline to compare against. */
export function growth(current: number, previous: number | null | undefined): number | null {
  if (previous === null || previous === undefined || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}
