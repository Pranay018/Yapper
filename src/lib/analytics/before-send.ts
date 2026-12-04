import type { BeforeSendEvent } from "@vercel/analytics/next";

const PRIVATE_PATH = /^\/(admin|api\/admin)(\/|$)/;

/**
 * Runs in the browser before each Vercel Web Analytics event is sent.
 * - Drops the private admin area so the owner's own visits aren't counted.
 * - Strips query strings and fragments except utm_* campaign tags, so nothing
 *   unexpected in a URL is ever sent.
 */
export function beforeSend<T extends BeforeSendEvent>(event: T): T | null {
  let url: URL;
  try {
    url = new URL(event.url);
  } catch {
    return null;
  }
  if (PRIVATE_PATH.test(url.pathname)) return null;
  const kept = new URLSearchParams();
  url.searchParams.forEach((value, key) => {
    if (/^utm_(source|medium|campaign|content|term)$/.test(key)) kept.append(key, value.slice(0, 100));
  });
  url.search = kept.toString();
  url.hash = "";
  return { ...event, url: url.toString() };
}
