import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

// Served from a route handler instead of the `manifest.ts` file convention so the
// <link rel="manifest"> in the root layout can always set crossorigin="use-credentials".
// Next only adds that on VERCEL_ENV=preview, but Vercel Deployment Protection also
// guards branch aliases of production (e.g. yapper-git-main-*). Without credentials
// the manifest fetch is redirected to vercel.com/sso-api and blocked by manifest-src.
const manifest: MetadataRoute.Manifest = {
  name: "Yapper: impromptu speaking practice",
  short_name: SITE_NAME,
  description: SITE_DESCRIPTION,
  start_url: "/",
  display: "standalone",
  background_color: "#f8fafc",
  theme_color: "#f8fafc",
  categories: ["education", "productivity"],
  icons: [
    { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    { src: "/apple-icon", sizes: "180x180", type: "image/png" },
  ],
};

export function GET() {
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json" },
  });
}
