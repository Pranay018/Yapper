import { cacheLife, cacheTag } from "next/cache";
import type { Interval, Window } from "@/lib/analytics/ranges";

/**
 * Server-only client for Vercel's Web Analytics query API
 * (https://vercel.com/docs/rest-api — "Web Analytics"). The token is read from
 * process.env on the server and never sent to the browser.
 *
 * Responses are cached for 5 minutes per distinct query ("use cache"), so
 * dashboard reloads don't hit Vercel's API. Failures are not cached.
 */

/** Overridable only for local testing against a mock; defaults to Vercel's API. */
const apiBase = () => process.env.VERCEL_ANALYTICS_API_URL || "https://api.vercel.com";
const TIMEOUT_MS = 10_000;

export type Dimension = "requestPath" | "referrerHostname" | "country" | "deviceType" | "browserName" | "osName";

export interface Counts {
  pageviews: number;
  visitors: number;
}
export interface Row extends Counts {
  /** Dimension value; null when Vercel has none (e.g. no referrer). */
  key: string | null;
}
export interface Point extends Counts {
  /** Bucket start, epoch ms. */
  t: number;
}

export class AnalyticsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AnalyticsError";
  }
}

export function analyticsApiConfig() {
  return {
    token: process.env.VERCEL_ANALYTICS_TOKEN || undefined,
    projectId: process.env.VERCEL_ANALYTICS_PROJECT_ID || undefined,
    teamId: process.env.VERCEL_ANALYTICS_TEAM_ID || undefined,
  };
}

/** Names (never values) of required env vars that are missing. */
export function missingAnalyticsConfig(): string[] {
  const cfg = analyticsApiConfig();
  const missing: string[] = [];
  if (!cfg.token) missing.push("VERCEL_ANALYTICS_TOKEN");
  if (!cfg.projectId) missing.push("VERCEL_ANALYTICS_PROJECT_ID");
  return missing;
}

function statusMessage(status: number): string {
  if (status === 401 || status === 403)
    return `Vercel rejected the API token (HTTP ${status}). Check that VERCEL_ANALYTICS_TOKEN is valid and scoped to the team that owns the project, and that VERCEL_ANALYTICS_TEAM_ID is set if the project belongs to a team.`;
  if (status === 402) return "Vercel says this query needs a different plan (HTTP 402).";
  if (status === 404)
    return "Vercel couldn't find the project (HTTP 404). Check VERCEL_ANALYTICS_PROJECT_ID and VERCEL_ANALYTICS_TEAM_ID, and that Web Analytics is enabled.";
  if (status === 429) return "Vercel's API rate limit was hit (HTTP 429). Try again in a minute.";
  if (status >= 500) return `Vercel's analytics API is unavailable right now (HTTP ${status}).`;
  return `Vercel's analytics API returned HTTP ${status}.`;
}

async function query(path: string, params: readonly (readonly [string, string])[]): Promise<unknown> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  cacheTag("vercel-analytics");

  const cfg = analyticsApiConfig();
  if (!cfg.token || !cfg.projectId) throw new AnalyticsError("Analytics API isn't configured.");
  const search = new URLSearchParams([["projectId", cfg.projectId], ...params.map(([k, v]) => [k, v])]);
  if (cfg.teamId) search.set("teamId", cfg.teamId);

  let res: Response;
  try {
    res = await fetch(`${apiBase()}${path}?${search}`, {
      headers: { Authorization: `Bearer ${cfg.token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    throw new AnalyticsError(timedOut ? "Vercel's analytics API timed out." : "Couldn't reach Vercel's analytics API.");
  }
  if (!res.ok) throw new AnalyticsError(statusMessage(res.status));
  try {
    return await res.json();
  } catch {
    throw new AnalyticsError("Vercel's analytics API returned invalid JSON.");
  }
}

// ---------- Response parsing (strict: an unexpected shape is an error, never a silent 0) ----------

function count(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return value;
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  return null;
}

function shapeError(value: unknown): AnalyticsError {
  const fields = value && typeof value === "object" ? Object.keys(value).slice(0, 12).join(", ") : typeof value;
  return new AnalyticsError(`Unexpected response from Vercel's analytics API (fields: ${fields || "none"}).`);
}

export function readCounts(item: unknown): Counts {
  if (!item || typeof item !== "object") throw shapeError(item);
  const o = item as Record<string, unknown>;
  const pageviews = count(o.pageviews ?? o.pageViews);
  const visitors = count(o.visitors);
  if (pageviews === null || visitors === null) throw shapeError(o);
  return { pageviews, visitors };
}

function dataOf(json: unknown): unknown {
  if (!json || typeof json !== "object" || !("data" in json)) throw shapeError(json);
  return (json as { data: unknown }).data;
}

export function parseCount(json: unknown): Counts {
  return readCounts(dataOf(json));
}

export function parseRows(json: unknown, dimension: Dimension): Row[] {
  const data = dataOf(json);
  if (!Array.isArray(data)) throw shapeError(data);
  return data.map((item: Record<string, unknown>) => {
    const raw = item?.[dimension];
    return { key: typeof raw === "string" && raw !== "" ? raw : null, ...readCounts(item) };
  });
}

export function parseSeries(json: unknown): Point[] {
  const data = dataOf(json);
  if (!Array.isArray(data)) throw shapeError(data);
  return data
    .map((item: Record<string, unknown>) => {
      const t = typeof item?.timestamp === "string" ? Date.parse(item.timestamp) : NaN;
      if (Number.isNaN(t)) throw shapeError(item);
      return { t, ...readCounts(item) };
    })
    .sort((a, b) => a.t - b.t);
}

// ---------- Queries ----------

const iso = (ms: number) => new Date(ms).toISOString();

/** OData string literal: single quotes are escaped by doubling. */
export const odataString = (value: string) => `'${value.replace(/'/g, "''")}'`;

export async function countVisits(win: Window): Promise<Counts> {
  return parseCount(
    await query("/v1/query/web-analytics/visits/count", [
      ["since", iso(win.since)],
      ["until", iso(win.until)],
    ]),
  );
}

export async function breakdown(dimension: Dimension, win: Window, limit = 10): Promise<Row[]> {
  const json = await query("/v1/query/web-analytics/visits/aggregate", [
    ["by", dimension],
    ["since", iso(win.since)],
    ["until", iso(win.until)],
    ["limit", String(Math.min(Math.max(limit, 1), 100))],
  ]);
  return parseRows(json, dimension).sort((a, b) => b.visitors - a.visitors || b.pageviews - a.pageviews);
}

export async function series(interval: Interval, win: Window, filter?: string): Promise<Point[]> {
  const params: [string, string][] = [
    ["by", interval],
    ["since", iso(win.since)],
    ["until", iso(win.until)],
    // `limit` caps distinct results; a 90-day daily series needs 90.
    ["limit", "100"],
  ];
  if (filter) params.push(["filter", filter]);
  return parseSeries(await query("/v1/query/web-analytics/visits/aggregate", params));
}
