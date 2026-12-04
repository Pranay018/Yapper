import {
  type Interval,
  RANGES,
  type RangeKey,
  type Window,
  bucketStarts,
  currentWindow,
  growth,
  lastDaysWindow,
  previousWindow,
  todayWindow,
} from "@/lib/analytics/ranges";
import { type SourceRow, groupSources } from "@/lib/analytics/sources";
import {
  AnalyticsError,
  type Counts,
  type Dimension,
  type Point,
  type Row,
  breakdown,
  countVisits,
  odataString,
  series,
} from "@/lib/analytics/vercel-api";

/**
 * Assembles dashboard sections from Vercel's API. Every value is real data from
 * Vercel or an explicit error; nothing is estimated or filled with demo numbers.
 * Callers must have checked admin access first.
 */

export type Section<T> = { ok: true; data: T } | { ok: false; error: string };

export async function settle<T>(promise: Promise<T>): Promise<Section<T>> {
  try {
    return { ok: true, data: await promise };
  } catch (err) {
    // Only our own messages are shown; anything else gets a generic one (no internals leak).
    const error = err instanceof AnalyticsError ? err.message : "Couldn't load this data.";
    if (!(err instanceof AnalyticsError)) console.error("[admin analytics]", err);
    return { ok: false, error };
  }
}

export interface Overview {
  current: Counts;
  /** Same-length window before this one; null if it's outside the plan's retained history. */
  previous: Counts | null;
  growth: number | null;
  today: Counts;
  last7: Counts;
  last30: Counts | null;
}

export async function getOverview(range: RangeKey, retention: number, now = Date.now()): Promise<Overview> {
  const win = currentWindow(range, now);
  const prev = previousWindow(win, retention, now);
  const [current, previous, today, last7, last30] = await Promise.all([
    countVisits(win),
    prev ? countVisits(prev) : null,
    countVisits(todayWindow(now)),
    countVisits(lastDaysWindow(7, now)),
    retention >= 30 ? countVisits(lastDaysWindow(30, now)) : null,
  ]);
  return { current, previous, growth: growth(current.visitors, previous?.visitors), today, last7, last30 };
}

/** Time series; hourly/daily buckets with no visits are filled in as 0 (that's what they are). */
export async function getSeries(range: RangeKey, interval: Interval, now = Date.now()): Promise<Point[]> {
  const win = currentWindow(range, now);
  return fill(await series(interval, win), win, interval);
}

function fill(points: Point[], win: Window, interval: Interval): Point[] {
  const starts = bucketStarts(win, interval);
  if (!starts) return points;
  const byTime = new Map(points.map((p) => [p.t, p]));
  return starts.map((t) => byTime.get(t) ?? { t, pageviews: 0, visitors: 0 });
}

export function getBreakdown(dimension: Dimension, range: RangeKey, limit = 10, now = Date.now()): Promise<Row[]> {
  return breakdown(dimension, currentWindow(range, now), limit);
}

export interface Sources {
  groups: SourceRow[];
  referrers: Row[];
}

export async function getSources(range: RangeKey, now = Date.now()): Promise<Sources> {
  const rows = await breakdown("referrerHostname", currentWindow(range, now), 100);
  return { groups: groupSources(rows), referrers: rows.filter((r) => r.key !== null).slice(0, 10) };
}

export interface PageRow extends Row {
  key: string;
  trend: Section<Point[]> | null;
}

const TRENDED_PAGES = 5;

export async function getTopPages(range: RangeKey, limit: number, now = Date.now()): Promise<PageRow[]> {
  const win = currentWindow(range, now);
  const rows = (await breakdown("requestPath", win, limit)).filter((r): r is Row & { key: string } => r.key !== null);
  const interval = RANGES[range].intervals[0];
  return Promise.all(
    rows.map(async (row, i) => ({
      ...row,
      trend:
        i < TRENDED_PAGES && row.key.length <= 500
          ? await settle(series(interval, win, `requestPath eq ${odataString(row.key)}`).then((p) => fill(p, win, interval)))
          : null,
    })),
  );
}

/** Everything at once, for the JSON API. Each section succeeds or fails on its own. */
export async function getDashboard(range: RangeKey, interval: Interval, topLimit: number, retention: number) {
  const now = Date.now();
  const [overview, timeseries, sources, pages, countries, devices, browsers, os] = await Promise.all([
    settle(getOverview(range, retention, now)),
    settle(getSeries(range, interval, now)),
    settle(getSources(range, now)),
    settle(getTopPages(range, topLimit, now)),
    settle(getBreakdown("country", range, 25, now)),
    settle(getBreakdown("deviceType", range, 10, now)),
    settle(getBreakdown("browserName", range, 10, now)),
    settle(getBreakdown("osName", range, 10, now)),
  ]);
  const win = currentWindow(range, now);
  return {
    range,
    interval,
    window: { since: new Date(win.since).toISOString(), until: new Date(win.until).toISOString() },
    overview,
    timeseries,
    sources,
    pages,
    countries,
    devices,
    browsers,
    os,
  };
}
