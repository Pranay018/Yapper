import { type NextRequest, NextResponse } from "next/server";
import { NO_STORE, authorizeApi, jsonError } from "@/lib/admin/server";
import { getDashboard } from "@/lib/analytics/dashboard";
import { RANGES, parseInterval, parseRange, parseTopLimit, retentionDays } from "@/lib/analytics/ranges";
import { missingAnalyticsConfig } from "@/lib/analytics/vercel-api";

/**
 * Private JSON API: GET /api/admin/analytics?range=7d&interval=day&top=25
 * 401 without a valid session, 403 for signed-in non-admins, 400 for invalid input.
 */
export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request);
  if (auth instanceof Response) return auth;

  const params = request.nextUrl.searchParams;
  const retention = retentionDays();
  const range = params.has("range") ? parseRange(params.get("range"), retention) : "7d";
  if (!range) return jsonError(400, "invalid_range");
  const interval = params.has("interval") ? parseInterval(params.get("interval"), range) : RANGES[range].intervals[0];
  if (!interval) return jsonError(400, "invalid_interval");
  const top = params.has("top") ? parseTopLimit(params.get("top")) : 25;
  if (!top) return jsonError(400, "invalid_top");

  const missing = missingAnalyticsConfig();
  if (missing.length > 0) return jsonError(503, "not_configured", { missing });

  return NextResponse.json(await getDashboard(range, interval, top, retention), { headers: NO_STORE });
}
