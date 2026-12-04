import type { MetadataRoute } from "next";
import { IS_INDEXABLE, absoluteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  // Preview/local builds: block everything so they never compete with production.
  if (!IS_INDEXABLE) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    // Keeps the private admin area out of search. This is not access control:
    // /admin and /api/admin enforce authentication on the server.
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/admin"] },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
