/** Groups Vercel's `referrerHostname` values into the traffic sources the dashboard reports. */

export const SOURCE_GROUPS = ["Google", "Direct", "Instagram", "Facebook", "Other"] as const;
export type SourceGroup = (typeof SOURCE_GROUPS)[number];

const OWN_HOSTS = ["yapper56x.site"];

function normalise(host: string | null | undefined): string {
  return (host ?? "")
    .trim()
    .toLowerCase()
    .replace(/^[a-z-]+:\/\//, "")
    .replace(/[/:].*$/, "")
    .replace(/^www\./, "");
}

const isOrUnder = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

export function classifyReferrer(host: string | null | undefined, ownHosts: readonly string[] = OWN_HOSTS): SourceGroup {
  const h = normalise(host);
  // No referrer: typed/bookmarked URLs, many in-app browsers and apps that strip it.
  // Same-site referrers are internal navigation, not an outside source.
  if (!h || ownHosts.some((own) => isOrUnder(h, own)) || h.endsWith(".vercel.app") || h === "localhost") return "Direct";
  if (/(^|\.)google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(h) || h === "com.google.android.googlequicksearchbox") return "Google";
  if (isOrUnder(h, "instagram.com")) return "Instagram";
  if (isOrUnder(h, "facebook.com") || isOrUnder(h, "fb.com") || h === "fb.me") return "Facebook";
  return "Other";
}

export interface SourceRow {
  group: SourceGroup;
  visitors: number;
  pageviews: number;
}

export function groupSources(rows: readonly { key: string | null; visitors: number; pageviews: number }[]): SourceRow[] {
  const totals = new Map<SourceGroup, SourceRow>(SOURCE_GROUPS.map((g) => [g, { group: g, visitors: 0, pageviews: 0 }]));
  for (const row of rows) {
    const t = totals.get(classifyReferrer(row.key))!;
    t.visitors += row.visitors;
    t.pageviews += row.pageviews;
  }
  return [...totals.values()].sort((a, b) => b.visitors - a.visitors);
}
