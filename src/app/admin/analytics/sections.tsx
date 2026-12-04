import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { BarList } from "@/components/admin/BarList";
import { EmptyState, ErrorState } from "@/components/admin/Panel";
import { Sparkline } from "@/components/admin/Sparkline";
import { TimeSeriesChart } from "@/components/admin/TimeSeriesChart";
import { countryName, formatCount, formatFull, formatSigned, titleCase } from "@/components/admin/format";
import { getBreakdown, getOverview, getSeries, getSources, getTopPages, settle } from "@/lib/analytics/dashboard";
import { type Interval, INTERVAL_LABELS, RANGES, type RangeKey } from "@/lib/analytics/ranges";
import type { Dimension, Row } from "@/lib/analytics/vercel-api";

/* Async server components, each streamed in its own Suspense boundary. They only
   render inside the dashboard after requireAdmin() has passed. */

function StatCard({
  label,
  value,
  note,
  hero,
  delta,
}: {
  label: string;
  value: string;
  note?: string;
  hero?: boolean;
  delta?: number | null;
}) {
  const Icon = delta == null ? Minus : delta > 0 ? ArrowUpRight : delta < 0 ? ArrowDownRight : Minus;
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-soft">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={hero ? "mt-1 text-5xl font-semibold tracking-tight text-foreground" : "mt-1 text-3xl font-semibold tracking-tight text-foreground"}>
        {value}
      </p>
      {delta !== undefined && (
        <p className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
          <Icon className="size-3.5 text-foreground" aria-hidden />
          {delta === null ? "No earlier period to compare" : <><span className="font-semibold text-foreground">{formatSigned(delta)}</span> vs previous period</>}
        </p>
      )}
      {note && <p className="mt-1.5 text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

export async function OverviewSection({ range, retention }: { range: RangeKey; retention: number }) {
  const res = await settle(getOverview(range, retention));
  if (!res.ok) return <ErrorState message={res.error} />;
  const o = res.data;
  const perVisitor = o.current.visitors > 0 ? (o.current.pageviews / o.current.visitors).toFixed(2) : "–";
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="col-span-2 lg:col-span-1">
          <StatCard label={`Visitors · ${RANGES[range].label.toLowerCase()}`} value={formatCount(o.current.visitors)} hero delta={o.growth} />
        </div>
        <StatCard label="Page views" value={formatCount(o.current.pageviews)} />
        <StatCard label="Page views per visitor" value={perVisitor} />
        <StatCard
          label="Previous period visitors"
          value={o.previous ? formatCount(o.previous.visitors) : "–"}
          note={o.previous ? undefined : "Outside the history your Vercel plan keeps"}
        />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Visitors today (UTC)" value={formatCount(o.today.visitors)} note={`${formatFull(o.today.pageviews)} page views`} />
        <StatCard label="Last 7 days" value={formatCount(o.last7.visitors)} note={`${formatFull(o.last7.pageviews)} page views`} />
        <StatCard
          label="Last 30 days"
          value={o.last30 ? formatCount(o.last30.visitors) : "–"}
          note={o.last30 ? `${formatFull(o.last30.pageviews)} page views` : "Needs 30 days of history"}
        />
      </div>
    </div>
  );
}

export async function TrafficSection({ range, interval }: { range: RangeKey; interval: Interval }) {
  const res = await settle(getSeries(range, interval));
  if (!res.ok) return <ErrorState message={res.error} />;
  if (res.data.every((p) => p.visitors === 0 && p.pageviews === 0)) return <EmptyState />;
  return <TimeSeriesChart points={res.data} interval={interval} />;
}

export async function SourcesSection({ range }: { range: RangeKey }) {
  const res = await settle(getSources(range));
  if (!res.ok) return <ErrorState message={res.error} />;
  const { groups, referrers } = res.data;
  if (groups.every((g) => g.visitors === 0)) return <EmptyState />;
  return (
    <div className="space-y-5">
      <BarList items={groups.map((g) => ({ label: g.group, value: g.visitors, detail: `${formatFull(g.pageviews)} page views` }))} />
      {referrers.length > 0 && (
        <div>
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Top referring sites</h3>
          <BarList items={referrers.map((r) => ({ label: r.key!, value: r.visitors, detail: `${formatFull(r.pageviews)} page views` }))} />
        </div>
      )}
    </div>
  );
}

const LABELERS: Partial<Record<Dimension, (key: string | null) => string>> = {
  country: countryName,
  deviceType: titleCase,
};

export async function BreakdownSection({
  dimension,
  range,
  limit = 10,
}: {
  dimension: Dimension;
  range: RangeKey;
  limit?: number;
}) {
  const res = await settle(getBreakdown(dimension, range, limit));
  if (!res.ok) return <ErrorState message={res.error} />;
  const rows = res.data.filter((r: Row) => r.visitors > 0 || r.pageviews > 0);
  if (rows.length === 0) return <EmptyState />;
  const label = LABELERS[dimension] ?? ((k: string | null) => k ?? "Unknown");
  return <BarList items={rows.map((r) => ({ label: label(r.key), value: r.visitors, detail: `${formatFull(r.pageviews)} page views` }))} />;
}

export async function PagesSection({ range, limit }: { range: RangeKey; limit: number }) {
  const res = await settle(getTopPages(range, limit));
  if (!res.ok) return <ErrorState message={res.error} />;
  if (res.data.length === 0) return <EmptyState />;
  const interval = RANGES[range].intervals[0];
  return (
    <div className="-mx-4 overflow-x-auto sm:mx-0">
      <table className="w-full min-w-[34rem] text-left text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr className="border-b border-border">
            <th scope="col" className="px-4 py-2 font-medium sm:pl-0">Page</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Visitors</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Page views</th>
            <th scope="col" className="px-4 py-2 font-medium sm:pr-0">
              Trend <span className="font-normal">({INTERVAL_LABELS[interval].toLowerCase()}, top 5)</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {res.data.map((p) => (
            <tr key={p.key} className="border-b border-border last:border-0">
              <td className="max-w-[18rem] truncate px-4 py-2 font-medium text-foreground sm:pl-0" title={p.key}>
                {p.key}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">{formatFull(p.visitors)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatFull(p.pageviews)}</td>
              <td className="px-4 py-1.5 sm:pr-0">
                {p.trend === null ? (
                  <span className="text-xs text-muted-foreground">–</span>
                ) : p.trend.ok ? (
                  <Sparkline values={p.trend.data.map((x) => x.pageviews)} label={`Page views for ${p.key}`} />
                ) : (
                  <span className="text-xs text-muted-foreground" title={p.trend.error}>
                    Unavailable
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
