import { type NextRequest, NextResponse } from "next/server";
import { checkAccess } from "@/lib/admin/access";
import { SESSION_COOKIE } from "@/lib/admin/session";

/**
 * First gate for the private dashboard pages, so they answer with real HTTP
 * status codes: 307 to the login page without a valid session, 403 for signed-in
 * non-admins. Pages and API routes repeat the check themselves (this is not
 * the only line of defence). The matcher keeps this off every public route.
 */
export async function proxy(request: NextRequest) {
  const access = await checkAccess(request.cookies.get(SESSION_COOKIE)?.value);
  if (access.status === "admin") return NextResponse.next();
  if (access.status === "anonymous") {
    return NextResponse.redirect(new URL("/admin/login", request.url), {
      headers: { "Cache-Control": "private, no-store" },
    });
  }
  return new NextResponse(FORBIDDEN_HTML, {
    status: 403,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

const FORBIDDEN_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>403 · Access denied</title></head>
<body style="font-family:system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1.5rem;color:#334155">
<h1 style="font-size:1.5rem">Access denied</h1>
<p>This GitHub account isn&#39;t authorized to view Yapper&#39;s analytics.</p>
<form method="post" action="/api/admin/auth/logout"><button type="submit">Sign out</button></form>
<p><a href="/">Go to Yapper</a></p>
</body></html>`;

export const config = {
  matcher: ["/admin/analytics", "/admin/analytics/:path*"],
};
