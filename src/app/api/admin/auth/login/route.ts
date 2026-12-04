import { type NextRequest, NextResponse } from "next/server";
import { adminConfig, missingAdminConfig } from "@/lib/admin/access";
import { NO_STORE } from "@/lib/admin/server";
import { STATE_COOKIE, STATE_TTL_SECONDS, randomToken, secureCookie } from "@/lib/admin/session";

/** Starts GitHub OAuth. A random `state` is bound to this browser in a short-lived HttpOnly cookie. */
export function GET(request: NextRequest) {
  if (missingAdminConfig().length > 0) {
    return NextResponse.redirect(new URL("/admin/login?error=config", request.url), { status: 303, headers: NO_STORE });
  }
  const { githubClientId } = adminConfig();
  const state = randomToken();
  const authorize = new URL("https://github.com/login/oauth/authorize");
  authorize.searchParams.set("client_id", githubClientId!);
  authorize.searchParams.set("redirect_uri", new URL("/api/admin/auth/callback", request.nextUrl.origin).toString());
  authorize.searchParams.set("state", state);
  // No scopes: only the public profile (numeric id + login) is needed.
  authorize.searchParams.set("allow_signup", "false");

  const res = NextResponse.redirect(authorize, { status: 303, headers: NO_STORE });
  res.cookies.set(STATE_COOKIE, state, { ...secureCookie, maxAge: STATE_TTL_SECONDS });
  return res;
}
