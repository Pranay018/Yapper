import { formatCount, formatFull, formatPercent } from "@/components/admin/format";

export interface BarItem {
  label: string;
  value: number;
  /** Extra detail for the hover tooltip (e.g. page views). */
  detail?: string;
}

/**
 * Ranked horizontal bars, one hue. The list is itself the table view: every
 * row carries its label, value and share as text; the bar only adds magnitude.
 */
export function BarList({ items, unit = "visitors", total }: { items: BarItem[]; unit?: string; total?: number }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  const sum = total ?? items.reduce((s, i) => s + i.value, 0);
  return (
    <ul className="space-y-2.5">
      {items.map((item) => {
        const share = sum > 0 ? (item.value / sum) * 100 : 0;
        const tip = `${item.label}: ${formatFull(item.value)} ${unit} (${formatPercent(share, 1)})${item.detail ? ` · ${item.detail}` : ""}`;
        return (
          <li key={item.label} title={tip} className="group">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate text-foreground">{item.label}</span>
              <span className="shrink-0 text-foreground tabular-nums">
                {formatCount(item.value)}
                <span className="ml-1.5 inline-block w-11 text-right text-xs text-muted-foreground">{formatPercent(share)}</span>
              </span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-muted" aria-hidden>
              <div
                className="h-2 rounded-full bg-primary transition-[filter] group-hover:brightness-110"
                style={{ width: `${Math.max((item.value / max) * 100, item.value > 0 ? 1.5 : 0)}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
