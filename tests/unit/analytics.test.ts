import { describe, expect, it } from "vitest";
import { beforeSend } from "@/lib/analytics/before-send";
import {
  availableRanges,
  bucketStarts,
  currentWindow,
  growth,
  parseInterval,
  parseRange,
  parseTopLimit,
  previousWindow,
  retentionDays,
  todayWindow,
} from "@/lib/analytics/ranges";
import { classifyReferrer, groupSources } from "@/lib/analytics/sources";
import { AnalyticsError, odataString, parseCount, parseRows, parseSeries } from "@/lib/analytics/vercel-api";

describe("traffic source grouping", () => {
  it.each([
    [null, "Direct"],
    ["", "Direct"],
    ["yapper56x.site", "Direct"],
    ["www.yapper56x.site", "Direct"],
    ["yapper-abc.vercel.app", "Direct"],
    ["www.google.com", "Google"],
    ["google.co.in", "Google"],
    ["com.google.android.googlequicksearchbox", "Google"],
    ["l.instagram.com", "Instagram"],
    ["instagram.com", "Instagram"],
    ["m.facebook.com", "Facebook"],
    ["lm.facebook.com", "Facebook"],
    ["notgoogle.com", "Other"],
    ["instagram.com.evil.example", "Other"],
    ["reddit.com", "Other"],
  ])("%s → %s", (host, group) => {
    expect(classifyReferrer(host)).toBe(group);
  });

  it("sums rows per group", () => {
    const groups = groupSources([
      { key: null, visitors: 5, pageviews: 9 },
      { key: "l.instagram.com", visitors: 3, pageviews: 4 },
      { key: "instagram.com", visitors: 2, pageviews: 2 },
    ]);
    expect(groups.find((g) => g.group === "Instagram")).toEqual({ group: "Instagram", visitors: 5, pageviews: 6 });
    expect(groups.find((g) => g.group === "Google")?.visitors).toBe(0);
  });
});

describe("range validation", () => {
  it("only allows ranges inside the plan's retention", () => {
    expect(availableRanges(30)).toEqual(["24h", "7d", "30d"]);
    expect(availableRanges(365)).toEqual(["24h", "7d", "30d", "90d", "12m"]);
    expect(parseRange("90d", 30)).toBeNull();
    expect(parseRange("90d", 365)).toBe("90d");
    expect(parseRange("1; drop", 30)).toBeNull();
    expect(parseRange(["7d"], 30)).toBeNull();
  });

  it("only allows intervals that suit the range", () => {
    expect(parseInterval("week", "30d")).toBe("week");
    expect(parseInterval("month", "7d")).toBeNull();
    expect(parseInterval("hour", "24h")).toBe("hour");
  });

  it("validates page limits and retention", () => {
    expect(parseTopLimit("25")).toBe(25);
    expect(parseTopLimit("26")).toBeNull();
    expect(retentionDays(undefined)).toBe(30);
    expect(retentionDays("365")).toBe(365);
    expect(retentionDays("-1")).toBe(30);
  });

  it("windows are rounded for caching and comparisons respect retention", () => {
    const now = Date.UTC(2026, 11, 4, 10, 7, 30);
    const win = currentWindow("7d", now);
    expect(win.until).toBe(Date.UTC(2026, 11, 4, 10, 5));
    expect(win.until - win.since).toBe(7 * 86_400_000);
    expect(previousWindow(win, 30, now)).toEqual({ since: win.since - 7 * 86_400_000, until: win.since });
    expect(previousWindow(currentWindow("30d", now), 30, now)).toBeNull();
    expect(todayWindow(now).since).toBe(Date.UTC(2026, 11, 4));
  });

  it("builds UTC buckets for hour/day only", () => {
    const win = { since: Date.UTC(2026, 0, 1, 12), until: Date.UTC(2026, 0, 3, 12) };
    expect(bucketStarts(win, "day")).toEqual([Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 2), Date.UTC(2026, 0, 3)]);
    expect(bucketStarts(win, "week")).toBeNull();
  });

  it("growth needs a non-zero baseline", () => {
    expect(growth(150, 100)).toBe(50);
    expect(growth(5, 0)).toBeNull();
    expect(growth(5, null)).toBeNull();
  });
});

describe("Vercel API response parsing", () => {
  it("reads counts", () => {
    expect(parseCount({ data: { pageviews: 12, visitors: 5 } })).toEqual({ pageviews: 12, visitors: 5 });
  });

  it("reads breakdown rows and series", () => {
    expect(parseRows({ data: [{ country: "IN", pageviews: 3, visitors: 2 }, { country: "", pageviews: 1, visitors: 1 }] }, "country")).toEqual([
      { key: "IN", pageviews: 3, visitors: 2 },
      { key: null, pageviews: 1, visitors: 1 },
    ]);
    const s = parseSeries({ data: [{ timestamp: "2026-01-02T00:00:00Z", pageviews: 1, visitors: 1 }, { timestamp: "2026-01-01T00:00:00Z", pageviews: 2, visitors: 2 }] });
    expect(s.map((p) => p.t)).toEqual([Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 2)]);
  });

  it("an unexpected shape is an error, never a silent zero", () => {
    expect(() => parseCount({ data: { total: 4 } })).toThrow(AnalyticsError);
    expect(() => parseCount({})).toThrow(AnalyticsError);
    expect(() => parseRows({ data: {} }, "country")).toThrow(AnalyticsError);
    expect(() => parseSeries({ data: [{ pageviews: 1, visitors: 1 }] })).toThrow(AnalyticsError);
  });

  it("escapes OData string literals", () => {
    expect(odataString("/it's")).toBe("'/it''s'");
  });
});

describe("analytics beforeSend", () => {
  const ev = (url: string) => ({ type: "pageview" as const, url });

  it("drops the private admin area", () => {
    expect(beforeSend(ev("https://yapper56x.site/admin/analytics"))).toBeNull();
    expect(beforeSend(ev("https://yapper56x.site/admin"))).toBeNull();
    expect(beforeSend(ev("https://yapper56x.site/api/admin/analytics"))).toBeNull();
  });

  it("keeps public pages, strips everything but utm tags", () => {
    expect(beforeSend(ev("https://yapper56x.site/administer"))?.url).toBe("https://yapper56x.site/administer");
    expect(beforeSend(ev("https://yapper56x.site/guide?utm_source=instagram&email=a@b.c#x"))?.url).toBe(
      "https://yapper56x.site/guide?utm_source=instagram",
    );
  });
});
