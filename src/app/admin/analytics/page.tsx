import type { Metadata } from "next";
import { Suspense } from "react";
import { Info, LogOut, ShieldAlert } from "lucide-react";
import { Panel, PanelSkeleton, Skeleton } from "@/components/admin/Panel";
import { SegmentedLinks } from "@/components/admin/SegmentedLinks";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/admin/server";
import {
  DEFAULT_RANGE,
  INTERVAL_LABELS,
  RANGES,
  type RangeKey,
  TOP_PAGE_LIMITS,
  availableRanges,
  parseInterval,
  parseRange,
  parseTopLimit,
  retentionDays,
} from "@/lib/analytics/ranges";
import { missingAnalyticsConfig } from "@/lib/analytics/vercel-api";
import { BreakdownSection, OverviewSection, PagesSection, SourcesSection, TrafficSection } from "./sections";

export const metadata: Metadata = { title: "Analytics" };

export default function AnalyticsPage({ searchParams }: PageProps<"/admin/analytics">) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-12 sm:px-6">
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function Dashboard({ searchParams }: { searchParams: PageProps<"/admin/analytics">["searchParams"] }) {
  // Authoritative server-side check (the Proxy has already done a first pass).
  const admin = await requireAdmin();
  if (admin === "forbidden") return <AccessDenied />;

  const sp = await searchParams;
  const retention = retentionDays();
  const range = parseRange(first(sp.range), retention) ?? DEFAULT_RANGE;
  const interval = parseInterval(first(sp.interval), range) ?? RANGES[range].intervals[0];
  const top = parseTopLimit(first(sp.top)) ?? 10;
  const missing = missingAnalyticsConfig();

  const href = (next: { range?: RangeKey; interval?: string; top?: number }) => {
    const q = new URLSearchParams({ range: next.range ?? range });
    const i = next.interval ?? (next.range ? undefined : interval);
    if (i && i !== RANGES[next.range ?? range].intervals[0]) q.set("interval", i);
    const t = next.top ?? top;
    if (t !== 10) q.set("top", String(t));
    return `/admin/analytics?${q}`;
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">Yapper admin</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Analytics</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Signed in as <span className="font-medium text-foreground">{admin.login}</span> · Vercel Web Analytics,
            production traffic · times in UTC · refreshed every 5 minutes
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedLinks
            label="Date range"
            options={availableRanges(retention).map((r) => ({
              label: RANGES[r].short,
              title: RANGES[r].label,
              href: href({ range: r }),
              active: r === range,
            }))}
          />
          <form method="post" action="/api/admin/auth/logout">
            <Button type="submit" variant="outline" size="lg" className="h-10">
              <LogOut aria-hidden />
              Sign out
            </Button>
          </form>
        </div>
      </header>

      {missing.length > 0 ? (
        <SetupNotice missing={missing} />
      ) : (
        <>
          <Suspense fallback={<OverviewSkeleton />}>
            <OverviewSection range={range} retention={retention} />
          </Suspense>

          <Panel
            title="Traffic over time"
            description={`${RANGES[range].label}, ${INTERVAL_LABELS[interval].toLowerCase()}`}
            action={
              RANGES[range].intervals.length > 1 ? (
                <SegmentedLinks
                  label="Chart interval"
                  options={RANGES[range].intervals.map((i) => ({
                    label: INTERVAL_LABELS[i],
                    href: href({ interval: i }),
                    active: i === interval,
                  }))}
                />
              ) : undefined
            }
          >
            <Suspense fallback={<Skeleton className="h-72" />}>
              <TrafficSection range={range} interval={interval} />
            </Suspense>
          </Panel>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Traffic sources" description="Visitors by where they came from">
              <Suspense fallback={<Skeleton className="h-56" />}>
                <SourcesSection range={range} />
              </Suspense>
            </Panel>
            <Panel title="Countries" description="Visitors by country">
              <Suspense fallback={<Skeleton className="h-56" />}>
                <BreakdownSection dimension="country" range={range} limit={15} />
              </Suspense>
            </Panel>
          </div>

          <Panel
            title="Popular pages"
            description="Visitors and page views per page"
            action={
              <SegmentedLinks
                label="Rows shown"
                options={TOP_PAGE_LIMITS.map((n) => ({ label: String(n), title: `Top ${n} pages`, href: href({ top: n }), active: n === top }))}
              />
            }
          >
            <Suspense fallback={<Skeleton className="h-56" />}>
              <PagesSection range={range} limit={top} />
            </Suspense>
          </Panel>

          <div className="grid gap-6 md:grid-cols-3">
            <Panel title="Devices">
              <Suspense fallback={<Skeleton className="h-36" />}>
                <BreakdownSection dimension="deviceType" range={range} />
              </Suspense>
            </Panel>
            <Panel title="Browsers">
              <Suspense fallback={<Skeleton className="h-36" />}>
                <BreakdownSection dimension="browserName" range={range} />
              </Suspense>
            </Panel>
            <Panel title="Operating systems">
              <Suspense fallback={<Skeleton className="h-36" />}>
                <BreakdownSection dimension="osName" range={range} />
              </Suspense>
            </Panel>
          </div>
        </>
      )}

      <NotAvailable retention={retention} />
    </div>
  );
}

function SetupNotice({ missing }: { missing: string[] }) {
  return (
    <div role="alert" className="rounded-2xl border border-lavender-soft bg-lavender-light p-5 text-sm text-foreground">
      <p className="font-semibold">The analytics API isn&apos;t connected yet.</p>
      <p className="mt-1">
        Add these environment variables in Vercel (Project → Settings → Environment Variables), then redeploy:
      </p>
      <ul className="mt-2 list-disc pl-5 font-mono text-xs">
        {missing.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
      <p className="mt-2">No numbers are shown until real data is available. See docs/ANALYTICS.md.</p>
    </div>
  );
}

function NotAvailable({ retention }: { retention: number }) {
  return (
    <aside className="flex gap-3 rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="space-y-1">
        <p className="font-medium text-foreground">Not available from Vercel Web Analytics</p>
        <ul className="list-disc space-y-0.5 pl-4">
          <li>
            Unique visitors across days, and new vs returning: Vercel identifies visitors with a hash that resets
            daily, so a person visiting on 3 days counts as 3 visitors.
          </li>
          <li>City-level location (country only).</li>
          <li>Feature usage (Spin, Start speaking, mode, category…): custom events need a Vercel Pro plan.</li>
          <li>History beyond {retention} days on the current plan (set ANALYTICS_RETENTION_DAYS after upgrading).</li>
        </ul>
      </div>
    </aside>
  );
}

function AccessDenied() {
  return (
    <div className="mx-auto mt-[10vh] max-w-md rounded-3xl border border-border bg-card p-6 text-center shadow-soft">
      <ShieldAlert className="mx-auto size-8 text-destructive" aria-hidden />
      <h1 className="mt-3 text-xl font-bold text-foreground">Access denied</h1>
      <p className="mt-1 text-sm text-muted-foreground">This GitHub account isn&apos;t authorized to view analytics.</p>
      <form method="post" action="/api/admin/auth/logout" className="mt-4">
        <Button type="submit" variant="outline">
          Sign out
        </Button>
      </form>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div role="status" aria-label="Loading overview" className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className={i === 0 ? "col-span-2 h-32 lg:col-span-1" : "h-32"} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-16 w-72" />
      <OverviewSkeleton />
      <PanelSkeleton title="Traffic over time" height="h-72" />
    </div>
  );
}
