import Link from "next/link";
import { cn } from "@/lib/utils";

/** URL-driven segmented control (range / interval). Server-rendered links, no client state. */
export function SegmentedLinks({
  label,
  options,
}: {
  label: string;
  options: { label: string; href: string; active: boolean; title?: string }[];
}) {
  return (
    <nav aria-label={label}>
      <ul className="inline-flex rounded-xl border border-border bg-card p-1 shadow-soft">
        {options.map((o) => (
          <li key={o.href}>
            <Link
              href={o.href}
              prefetch={false}
              scroll={false}
              title={o.title}
              aria-current={o.active ? "page" : undefined}
              className={cn(
                "inline-flex h-8 min-w-10 items-center justify-center rounded-lg px-2.5 text-sm font-medium transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                o.active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {o.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
