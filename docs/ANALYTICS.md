# Analytics: implementation guide

Yapper collects anonymous page views with **Vercel Web Analytics** and shows them in a private dashboard at **`/admin/analytics`**. Only the site owner's GitHub account can open it, and the public site has no links to it.

## 1. What's integrated

| Part | What it does |
|---|---|
| Collection | `<Analytics />` from `@vercel/analytics/next` in the root layout. It tracks first loads and client-side navigations, uses no third-party cookies and loads deferred from `/_vercel/insights/*`, which is same-origin and allowed by the CSP. It renders only on Vercel builds (`VERCEL=1`). |
| Privacy filter | `src/lib/analytics/before-send.ts` drops `/admin` and `/api/admin` views so your own visits aren't counted. It strips query strings and fragments except `utm_*` tags. |
| Dashboard | `/admin/analytics`. Server components read Vercel's Web Analytics query API (`api.vercel.com/v1/query/web-analytics/…`) with a server-only token. Responses are cached for 5 minutes per query (`"use cache"`). Each panel loads, fails and shows "no data" independently. |
| JSON API | `GET /api/admin/analytics?range=7d&interval=day&top=25` returns the same data as JSON. It's protected the same way as the dashboard. |
| Auth | GitHub OAuth, implemented by hand with no auth library. The session is an HMAC-signed, HttpOnly, Secure, SameSite=Lax `__Host-` cookie that lasts 8 hours. Admins are allowlisted by numeric GitHub user ID. |

**Feature tracking (Spin, Start speaking, mode, category and so on) is not implemented.** Vercel custom events need a Pro plan. Section 9 explains how to add it later.

## 2. Packages

- `@vercel/analytics` 2.0.1. It has no dependencies of its own, and it's the only new package.

## 3. Files

New:
- `src/components/SiteAnalytics.tsx`: client wrapper for `<Analytics beforeSend>`
- `src/lib/analytics/`
  - `before-send.ts`
  - `ranges.ts`: allowlisted ranges, intervals and windows
  - `sources.ts`: groups referrers into Google, Direct, Instagram, Facebook and Other
  - `vercel-api.ts`: cached API client with strict response parsing
  - `dashboard.ts`
- `src/lib/admin/`
  - `session.ts`: signing and verification
  - `access.ts`: config and the anonymous/forbidden/admin decision
  - `server.ts`: page and API guards
- `src/proxy.ts`: first gate for `/admin/analytics`. Returns 307 to login, or 403.
- `src/app/admin/`
  - `layout.tsx`: noindex
  - `login/page.tsx`
  - `analytics/page.tsx` and `analytics/sections.tsx`
- `src/app/api/admin/`
  - `auth/login`, `auth/callback` and `auth/logout` route handlers
  - `analytics/route.ts`
- `src/components/admin/*`: dashboard UI (panels, bar lists, SVG line chart, sparklines)
- `tests/unit/admin-auth.test.ts`, `tests/unit/analytics.test.ts`, `tests/e2e/admin.spec.ts`, `tests/e2e/admin-env.ts`

Changed:
- `src/app/layout.tsx`: adds `<SiteAnalytics />`
- `next.config.ts`: `X-Robots-Tag: noindex` and `Cache-Control: private, no-store` on `/admin/*` and `/api/admin/*`, plus a `/admin` → `/admin/analytics` redirect. The CSP is unchanged.
- `src/app/robots.ts`: disallows `/admin` and `/api/admin`
- `src/app/privacy/page.tsx` and `src/app/llms.txt/route.ts`: now disclose anonymous visit statistics. They previously said "no analytics".
- `playwright.config.ts`: gives the e2e server dummy, test-only admin env values
- `tests/setup.ts`: skips the jsdom shims in node-environment tests

The public UI, routes, SEO metadata and sitemap are otherwise unchanged.

## 4. Enable Vercel Web Analytics (dashboard step)

1. Open vercel.com → the **Yapper** project → **Analytics** tab → **Enable**.
2. Redeploy production. Vercel only adds the `/_vercel/insights/*` routes on the next deployment.

## 5. Environment variables

Set these in **Vercel → Project → Settings → Environment Variables**, scoped to **Production**. None of these names exist in the project today, so nothing gets overwritten. None of them use the `NEXT_PUBLIC_` prefix, so they never reach the browser.

| Variable | Required | Value |
|---|---|---|
| `GITHUB_CLIENT_ID` | yes | From the GitHub OAuth app (see below) |
| `GITHUB_CLIENT_SECRET` | yes | From the GitHub OAuth app. Mark it **Sensitive**. |
| `ADMIN_GITHUB_IDS` | yes | Your **numeric** GitHub user ID; separate several with commas. Get it from `https://api.github.com/users/<your-username>` (the `"id"` field). |
| `ADMIN_SESSION_SECRET` | yes | At least 32 random characters. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`. Mark it **Sensitive**. |
| `VERCEL_ANALYTICS_TOKEN` | yes | A Vercel access token from **Account Settings → Tokens → Create**. Scope it to the team that owns the project and give it a sensible expiry. Mark it **Sensitive**. |
| `VERCEL_ANALYTICS_PROJECT_ID` | yes | Project → Settings → General → **Project ID** (`prj_…`) |
| `VERCEL_ANALYTICS_TEAM_ID` | if the project is in a team | Team → Settings → General → **Team ID** (`team_…`). Your project URL shows the team `pranay-patankars-projects`, so you most likely need this. |
| `ANALYTICS_RETENTION_DAYS` | no | Days of history your plan keeps. The default is `30` (Hobby). Set `365` on Pro or `730` on Pro with Web Analytics Plus, which unlocks the 90-day and 12-month ranges. |
| `VERCEL_ANALYTICS_API_URL` | no | Testing only: points the client at a mock API. Leave it unset in Vercel. |

**GitHub OAuth app:** GitHub → Settings → Developer settings → **OAuth Apps** → New OAuth App.
- Homepage URL: `https://yapper56x.site`
- Authorization callback URL: `https://yapper56x.site/api/admin/auth/callback`
- Then generate a client secret.

Admin sign-in therefore works on the production domain. To use it on a preview URL, create a second OAuth app with that callback.

After adding the variables, **redeploy**. Environment variables only apply to new deployments.

## 6. Using the dashboard

1. Go to `https://yapper56x.site/admin/analytics`. Without a session you're redirected to `/admin/login`.
2. Click **Sign in with GitHub** and approve. The app asks for no scopes, only your public profile.
3. Use the range buttons (24h / 7d / 30d, more after upgrading) and **Sign out** when you're done. Sessions expire after 8 hours.

### Security model
- **Proxy** (`src/proxy.ts`), which runs only on `/admin/analytics*`, returns:
  - **307** to the login page when there's no valid session
  - **403** for a signed-in GitHub account that isn't in `ADMIN_GITHUB_IDS`
- **Every page and route handler checks again on the server**, so the proxy isn't the only defence. The dashboard page calls `requireAdmin()`, and `/api/admin/analytics` returns **401** to anonymous requests and **403** to non-admins before reading any input.
- Admin status is decided **on every request** from `ADMIN_GITHUB_IDS`. Removing an ID revokes access immediately. Rotating `ADMIN_SESSION_SECRET` signs everyone out.
- **OAuth flow:**
  - A random `state` is bound to the browser in a 10-minute HttpOnly cookie and compared in constant time.
  - The GitHub access token is never stored and is revoked right after login.
- Logout is POST-only, and cross-origin requests to it are refused.
- **Fail-closed:** if any auth variable is missing, or the secret is shorter than 32 characters, nobody can sign in.
- **No visitor PII is stored by Yapper.** Admin pages and API responses are `noindex` and `no-store`. `/admin` is left out of the sitemap and disallowed in robots.txt; that only affects search engines, not access.

## 7. Verify tracking

1. After the redeploy, open `https://yapper56x.site` in a normal browser window without an ad blocker.
2. Open DevTools → Network:
   - `/_vercel/insights/script.js` should load with 200.
   - Each page view sends a request to `/_vercel/insights/view` (the exact path may vary).
3. Click Guide, go back and open Privacy. Each client-side navigation sends one view.
4. The visit shows up in Vercel's own Analytics tab within a minute or two.
5. It shows up in `/admin/analytics` within about 5 minutes, which is the cache window.
6. Visits to `/admin/*` are dropped on purpose and never appear.

## 8. Troubleshooting

| Symptom | Fix |
|---|---|
| `script.js` returns 404 | Web Analytics isn't enabled, or the site wasn't redeployed after enabling it |
| No requests at all | An ad blocker or privacy extension is blocking them, or you're looking at a local build (analytics only renders on Vercel) |
| Login shows "isn't configured" | One of the 4 auth variables is missing, or the secret is under 32 characters. Redeploy after setting them. |
| GitHub says "redirect_uri mismatch" | The OAuth app's callback URL must be exactly `https://yapper56x.site/api/admin/auth/callback` |
| "Access denied" (403) after logging in | `ADMIN_GITHUB_IDS` needs your **numeric** ID, not your username |
| Panels show "Vercel rejected the API token (HTTP 401/403)" | The token is wrong or expired, it's scoped to the wrong team, or `VERCEL_ANALYTICS_TEAM_ID` is missing |
| "Vercel couldn't find the project (HTTP 404)" | Check `VERCEL_ANALYTICS_PROJECT_ID` and `VERCEL_ANALYTICS_TEAM_ID` |
| "Unexpected response from Vercel's analytics API (fields: …)" | Vercel's response format differs from its published schema. The dashboard deliberately shows an error rather than zeros. Report the field names. Parsing lives in `src/lib/analytics/vercel-api.ts`. |
| Collection stops mid-month | Hobby includes 50,000 events a month and can't buy more. Collection pauses until the next cycle. |

**Not verified yet:**
- Vercel's docs don't say whether the query API is available on Hobby or which token scopes it needs.
- Its response schema doesn't name the count fields for aggregates. The parser expects `pageviews`/`visitors`, as the count endpoint documents.

Both need a check against your live project once the token is set.

## 9. What's available and what isn't

Available, all real data from Vercel, production traffic, UTC:
- Visitors and page views for the selected range, plus today, the last 7 days and the last 30 days
- Page views per visitor, and growth compared with the previous equal-length period when it falls inside the retained history
- Daily, hourly and weekly (and on paid plans monthly) visitor and page-view charts
- Traffic sources grouped into Google, Direct, Instagram, Facebook and Other, plus the top referring sites
- Countries, devices (desktop/mobile/tablet), browsers and operating systems
- Popular pages with visitors and page views each, plus a trend line for the top 5

Not available, and stated as such on the dashboard:
- **Unique visitors across days and new vs returning visitors.** Vercel's visitor hash is discarded after 24 hours, so a visitor on 3 days counts as 3. "Total" and "unique" visitors aren't separate numbers.
- **City.** The API offers country only.
- **Feature usage events.** These need Vercel Pro (Pro allows 2 properties per event). After upgrading, call `track("spin", { mode })` from `@vercel/analytics` at the action handlers in `src/components/practice/PracticeApp.tsx`, and query `/v1/query/web-analytics/events/aggregate`. Only send fixed names and enum values, never topic text.
- **History beyond the plan's retention.** Hobby keeps 1 month, Pro 12 months, Plus/Enterprise 24 months.

## 10. Scale and limitations

- Analytics adds one small deferred script and one tiny beacon per page view. It runs after hydration, so pages stay static and CDN-cached, and if Vercel's endpoint fails nothing on the site breaks.
- Dashboard reads are cached for 5 minutes per query and window. Each dashboard view triggers at most about 20 upstream calls on a cold cache and none on a warm one. If one panel's call fails, only that panel shows an error.
- **What this doesn't change about capacity.** Static pages served from Vercel's CDN handle large traffic well, but no specific number of simultaneous users is guaranteed. The real limits are your Vercel plan's:
  - **Analytics:** Hobby's 50,000 events a month. Past that, collection pauses.
  - **Function and bandwidth quotas:** only the admin routes and the proxy run functions; public pages don't.
  - **Fair-use terms:** Vercel's Hobby terms don't allow commercial use.
