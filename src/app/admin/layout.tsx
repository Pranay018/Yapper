import type { Metadata } from "next";

/**
 * Private admin area. Not linked from the public site, not in the sitemap,
 * disallowed in robots.txt and marked noindex (header + meta). None of that is
 * access control: every page and API route checks the session on the server.
 */
export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Yapper admin" },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  alternates: {},
  openGraph: null,
  twitter: null,
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <div className="min-h-svh bg-background">{children}</div>;
}
