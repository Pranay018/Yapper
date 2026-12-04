import { type NextRequest, NextResponse, after } from "next/server";
import { adminConfig, missingAdminConfig } from "@/lib/admin/access";
import { NO_STORE } from "@/lib/admin/server";
import {
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  STATE_COOKIE,
  safeEqual,
  secureCookie,
  signSession,
} from "@/lib/admin/session";

const TIMEOUT_MS = 10_000;

function redirectTo(request: NextRequest, path: string) {
  const res = NextResponse.redirect(new URL(path, request.url), { status: 303, headers: NO_STORE });
  res.cookies.set(STATE_COOKIE, "", { ...secureCookie, maxAge: 0 });
  return res;
}

/**
 * GitHub OAuth callback. Verifies `state`, exchanges the code, reads the user's
 * numeric id, then discards (and revokes) the GitHub token. Any GitHub user can
 * get this far; only ids in ADMIN_GITHUB_IDS are authorized (checked on every request).
 */
export async function GET(request: NextRequest) {
  if (missingAdminConfig().length > 0) return redirectTo(request, "/admin/login?error=config");
  const { githubClientId, githubClientSecret, sessionSecret } = adminConfig();

  const params = request.nextUrl.searchParams;
  if (params.has("error")) return redirectTo(request, "/admin/login?error=denied");
  const code = params.get("code");
  const state = params.get("state");
  const expected = request.cookies.get(STATE_COOKIE)?.value;
  if (!code || !state || !expected || code.length > 512 || !safeEqual(state, expected)) {
    return redirectTo(request, "/admin/login?error=state");
  }

  let user: { id: number; login: string };
  let accessToken: string;
  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: githubClientId,
        client_secret: githubClientSecret,
        code,
        redirect_uri: new URL("/api/admin/auth/callback", request.nextUrl.origin).toString(),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const tokenJson = (await tokenRes.json()) as { access_token?: unknown };
    if (!tokenRes.ok || typeof tokenJson.access_token !== "string") return redirectTo(request, "/admin/login?error=github");
    accessToken = tokenJson.access_token;

    const userRes = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "yapper-admin",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const userJson = (await userRes.json()) as { id?: unknown; login?: unknown };
    if (!userRes.ok || !Number.isSafeInteger(userJson.id) || typeof userJson.login !== "string") {
      return redirectTo(request, "/admin/login?error=github");
    }
    user = { id: userJson.id as number, login: userJson.login };
  } catch {
    return redirectTo(request, "/admin/login?error=github");
  }

  // We never store the GitHub token; revoke it once the response is sent.
  after(() =>
    fetch(`https://api.github.com/applications/${encodeURIComponent(githubClientId!)}/token`, {
      method: "DELETE",
      headers: {
        Authorization: `Basic ${btoa(`${githubClientId}:${githubClientSecret}`)}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "yapper-admin",
      },
      body: JSON.stringify({ access_token: accessToken }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch(() => {}),
  );

  const token = await signSession({ sub: String(user.id), login: user.login }, sessionSecret!);
  const res = redirectTo(request, "/admin/analytics");
  res.cookies.set(SESSION_COOKIE, token, { ...secureCookie, maxAge: SESSION_TTL_SECONDS });
  return res;
}
