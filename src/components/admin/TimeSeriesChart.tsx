"use client";

import { useEffect, useId, useRef, useState } from "react";
import { bucketLabel, formatCount, formatFull, niceTicks } from "@/components/admin/format";
import type { Interval } from "@/lib/analytics/ranges";
import { cn } from "@/lib/utils";

interface Point {
  t: number;
  pageviews: number;
  visitors: number;
}
type Metric = "visitors" | "pageviews";
const METRIC_LABEL: Record<Metric, string> = { visitors: "Visitors", pageviews: "Page views" };

const HEIGHT = 240;
const PAD = { top: 16, right: 44, bottom: 28, left: 44 };

/**
 * Single-series line chart (2px line, 10% area wash, end dot + end label),
 * with a crosshair tooltip on hover and arrow-key focus, and a table view.
 * Visitors and page views are toggled rather than drawn on one plot.
 */
export function TimeSeriesChart({ points, interval }: { points: Point[]; interval: Interval }) {
  const [metric, setMetric] = useState<Metric>("visitors");
  const [active, setActive] = useState<number | null>(null);
  const [width, setWidth] = useState(640);
  const wrap = useRef<HTMLDivElement>(null);
  const tableId = useId();

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const values = points.map((p) => p[metric]);
  const ticks = niceTicks(Math.max(...values, 0));
  const top = ticks[ticks.length - 1];
  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (points.length > 1 ? (i / (points.length - 1)) * plotW : plotW / 2);
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH;

  const line = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const area = values.length ? `${line}L${x(values.length - 1).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z` : "";
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(plotW / 84))));
  const last = points.length - 1;

  const pick = (clientX: number, rect: DOMRect) => {
    const rel = ((clientX - rect.left) / rect.width) * width - PAD.left;
    setActive(Math.min(last, Math.max(0, Math.round((rel / plotW) * last))));
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      setActive((a) => Math.min(last, Math.max(0, (a ?? last) + (e.key === "ArrowRight" ? 1 : -1))));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setActive(e.key === "Home" ? 0 : last);
    } else if (e.key === "Escape") setActive(null);
  };

  const a = active !== null ? points[active] : null;

  return (
    <div>
      <div role="group" aria-label="Metric" className="mb-3 inline-flex rounded-xl border border-border bg-background p-1">
        {(Object.keys(METRIC_LABEL) as Metric[]).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={metric === m}
            onClick={() => setMetric(m)}
            className={cn(
              "h-7 rounded-lg px-2.5 text-sm font-medium transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
              metric === m ? "bg-card text-foreground shadow-soft" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {METRIC_LABEL[m]}
          </button>
        ))}
      </div>

      <div ref={wrap} className="relative">
        <svg
          width={width}
          height={HEIGHT}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          role="img"
          tabIndex={0}
          aria-label={`${METRIC_LABEL[metric]} per ${interval}. Use the left and right arrow keys to read values, or open the table below.`}
          aria-describedby={tableId}
          className="block max-w-full touch-pan-y rounded-lg focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
          onPointerDown={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
          onPointerLeave={() => setActive(null)}
          onKeyDown={onKey}
          onBlur={() => setActive(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth={1} />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
                {formatCount(t)}
              </text>
            </g>
          ))}
          {points.map((p, i) =>
            i % labelEvery === 0 || i === last ? (
              i === last || last - i >= labelEvery / 2 ? (
                <text key={p.t} x={x(i)} y={HEIGHT - 8} textAnchor="middle" className="fill-muted-foreground text-[11px]">
                  {bucketLabel(p.t, interval)}
                </text>
              ) : null
            ) : null,
          )}
          <path d={area} fill="var(--primary)" fillOpacity={0.1} />
          <path d={line} fill="none" stroke="var(--primary)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {a && active !== null && (
            <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--muted-foreground)" strokeOpacity={0.5} strokeWidth={1} />
          )}
          {last >= 0 && (
            <>
              <circle cx={x(last)} cy={y(values[last])} r={4} fill="var(--primary)" stroke="var(--card)" strokeWidth={2} />
              <text x={x(last) + 8} y={y(values[last])} dy="0.32em" className="fill-foreground text-[11px] font-semibold tabular-nums">
                {formatCount(values[last])}
              </text>
            </>
          )}
          {a && active !== null && active !== last && (
            <circle cx={x(active)} cy={y(values[active])} r={4} fill="var(--primary)" stroke="var(--card)" strokeWidth={2} />
          )}
        </svg>
        {a && active !== null && (
          <div
            role="status"
            className="pointer-events-none absolute top-2 z-10 min-w-36 rounded-xl border border-border bg-popover px-3 py-2 text-xs shadow-lift"
            style={{
              left: Math.min(Math.max(x(active) - 72, 0), width - 152),
            }}
          >
            <p className="font-semibold text-foreground">{bucketLabel(a.t, interval, true)}</p>
            <p className="mt-1 flex justify-between gap-4 text-muted-foreground">
              Visitors <span className="font-semibold text-foreground tabular-nums">{formatFull(a.visitors)}</span>
            </p>
            <p className="flex justify-between gap-4 text-muted-foreground">
              Page views <span className="font-semibold text-foreground tabular-nums">{formatFull(a.pageviews)}</span>
            </p>
          </div>
        )}
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer rounded-sm text-muted-foreground hover:text-foreground">Show as table</summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-xl border border-border">
          <table id={tableId} className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-muted text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Period (UTC)</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Visitors</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Page views</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.t} className="border-t border-border">
                  <td className="px-3 py-1.5">{bucketLabel(p.t, interval, true)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{formatFull(p.visitors)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{formatFull(p.pageviews)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
