"use client";

import { Analytics } from "@vercel/analytics/next";
import { beforeSend } from "@/lib/analytics/before-send";

/** Vercel Web Analytics: cookieless, loads deferred from /_vercel/insights, tracks client navigations. */
export function SiteAnalytics() {
  return <Analytics beforeSend={beforeSend} />;
}
