# Browser Walkthrough Test Plan — Sabuji Partner Dashboard

**Base URL:** set your deployed or local app URL (e.g. `http://localhost:3000` or `https://<your-app>.up.railway.app`).  
**Partner login:** `{BASE_URL}/auth/login`  
**Test account:** use a dedicated staging user; set `TEST_EMAIL` / `TEST_PASSWORD` when running `scripts/dashboard-walkthrough-test.mjs` (no credentials committed in this doc).

Use this checklist to verify all menus and functions. Mark ✅ or note the issue.

---

## 1. Login & session

| Step | Action | Expected | Result |
|------|--------|----------|--------|
| 1.1 | Open `{BASE_URL}/auth/login` | Login page with Email, Password, Sign in | |
| 1.2 | Enter your test email and password, click Sign in | Redirect to `/dashboard` (Pulse Dashboard) | |
| 1.3 | Refresh the page (F5) | Stay logged in (no unexpected sign-out) | |
| 1.4 | Click **Pulse Dashboard** in sidebar | Remain on dashboard (no sign-out) | |

---

## 2. Top-level dashboard menus

| Step | Action | Expected | Result |
|------|--------|----------|--------|
| 2.1 | Click **Pulse Dashboard** | Dashboard home: greeting, stats (Brands, Average Pulse, etc.), Brand health matrix or “No brands yet” | |
| 2.2 | Click **Brands** | List of brands or empty state with “Add brand” | |
| 2.3 | Click **Team Hub** (if visible) | Team Hub: users list, invite form if allowed | |
| 2.4 | Click **Credits & Plans** (if visible) | Usage page: partner name, credits, usage table or “service unavailable” | |
| 2.5 | Click **Referrals** | Referrals page: code, link, stats | |
| 2.6 | Click **Settings** | Settings: profile, security, export, delete | |
| 2.7 | Click **Glob Admin** (only if platform admin) | Admin panel | |
| 2.8 | Click **Sign out** | Redirect to home or login; session cleared | |

---

## 3. Brands list & add brand

| Step | Action | Expected | Result |
|------|--------|----------|--------|
| 3.1 | Go to **Brands** → **Add brand** (or “Add your first brand”) | Onboarding flow or “New brand” form | |
| 3.2 | Enter mock data: Business name, Industry, Description, Website URL | Form accepts input | |
| 3.3 | Submit / continue through steps | Progress to next step or new brand created | |
| 3.4 | If “Pulse Check” or “Discovery” step: complete or skip as available | Reach “Complete” or brand dashboard | |
| 3.5 | From **Brands** list, click a brand name | Open brand detail (`/dashboard/[clientId]`) | |

---

## 4. Brand detail — sections & tabs

From a brand’s page (`/dashboard/[clientId]`), test each section in the nav.

### 4.1 Pulse

| Step | Action | Expected | Result |
|------|--------|----------|--------|
| 4.1.1 | Open **Pulse** tab | Presence Score (ring), breakdown (website/social/brand), Pulse Report if exists | |
| 4.1.2 | If no pulse: click **Run Pulse Check** | Loading then score/breakdown or error message | |
| 4.1.3 | If report exists: click **Download report (PDF)** | New tab/window with printable report | |
| 4.1.4 | Check “Needs attention” and “Discoveries” blocks | No React error #31 (no “object with keys {brand, social, website}”) | |

### 4.2 Strategy

| Step | Action | Expected | Result |
|------|--------|----------|--------|
| 4.2.1 | Open **Strategy** tab | Strategy Plan / Brand Voice DNA / Intelligence Brief sub-tabs | |
| 4.2.2 | Strategy Plan: if no strategy, click **Generate strategy** or **Run discovery** | Either generation starts or redirect to discovery | |
| 4.2.3 | After discovery, return with `?section=strategy&generate=1` | Auto-generation starts; “Generating your 90-day strategy…” then strategy or error | |
| 4.2.4 | If strategy exists: **Share with brand** / **Unshare** | Toast success or error (no silent fail) | |
| 4.2.5 | **Brand Voice DNA**: Load then **Extract Voice DNA** or **Regenerate** | Voice card or error toast | |
| 4.2.6 | **Intelligence Brief**: **Generate Intelligence Brief** | Brief content or error toast | |

### 4.3 Studio

| Step | Action | Expected | Result |
|------|--------|----------|--------|
| 4.3.1 | Open **Studio** → Content Calendar | Pending approvals (if any), content list/calendar | |
| 4.3.2 | **Creatives**: upload or generate | List updates or error message | |
| 4.3.3 | **Brand Vault**: add asset, delete asset | List updates or error toast | |

### 4.4 Channels

| Step | Action | Expected | Result |
|------|--------|----------|--------|
| 4.4.1 | Open **Channels** → Connected Platforms | List of platforms (Facebook, Instagram, etc.) and connection status | |
| 4.4.2 | Click **Connect** on a platform | Redirect to OAuth or error toast (no silent 401) | |
| 4.4.3 | **Campaigns** tab | Campaign list or empty state; create campaign if allowed | |
| 4.4.4 | **Analytics** tab | Link to full analytics or inline metrics | |

### 4.5 Team (brand team)

| Step | Action | Expected | Result |
|------|--------|----------|--------|
| 4.5.1 | Open **Team** → Brand Team | Stakeholders list | |
| 4.5.2 | **Web Analysis** tab | Analysis list, crawl form | |

---

## 5. Other dashboard pages

| Step | Action | Expected | Result |
|------|--------|----------|--------|
| 5.1 | **Brands** → a brand → **Edit Profile** (top) | Edit brand profile page | |
| 5.2 | Brand detail → **Analytics** link (Channels → Analytics or direct) | Full analytics page for that client | |
| 5.3 | **Trend Radar** (if linked from somewhere) | Trends page: platform selector, refresh, trend data or “not available” | |
| 5.4 | **Credits & Plans** → **Top up credits** | Redirect to checkout or message | |
| 5.5 | **Settings** → change name / password (mock) | Success or validation error | |

---

## 6. Error and edge cases

| Step | Action | Expected | Result |
|------|--------|----------|--------|
| 6.1 | Invalid login (wrong password) | Error message, stay on login | |
| 6.2 | Open `/dashboard` without cookie | Redirect to login | |
| 6.3 | Open `/dashboard/[invalid-id]` | “Brand not found” or error with Back to brands | |
| 6.4 | Trigger an API error (e.g. disconnect network, then action) | Toast or inline error, no uncaught exception | |

---

## 7. Notes

- **Quillbot extension:** `quillbot-content.js` / `chrome-extension://invalid` errors in the console are from the browser extension, not the app. Ignore for this test.
- **React #31:** If you see “Objects are not valid as a React child (object with keys {brand, social, website})”, the page is rendering `presenceBreakdown` objects as text; this should be fixed on Pulse and onboarding complete step.
- **401 on /api/social/connections:** Usually means session/cookie was lost (e.g. after sign-out or wrong domain). Ensure you’re logged in and not hitting sign-out by mistake (e.g. prefetch on Sign out link is fixed with plain `<a>`).

Mark any **blocks** (steps that fail or show errors) in the Result column and add them to the problems list below.

---

# Known problems & blocks (from codebase and past issues)

Use this list when walking through the test plan. Fixes that are already in code may still appear if the deployment is old or env is misconfigured.

## 1. Authentication & session

| Problem | Where it shows | Cause / fix |
|--------|-----------------|-------------|
| **Unexpected sign-out when clicking “Pulse Dashboard”** | After login, click Pulse Dashboard in sidebar → user is logged out | Fixed: Sign out was a `<Link>` that prefetched `/api/auth/signout` and cleared cookie. Sidebars now use plain `<a href="/api/auth/signout">`. Ensure latest deploy. |
| **Redirect to login on refresh** | Refresh dashboard → sent to `/auth/login` | Session cookie not seen by server (e.g. Railway proxy, cookie domain). SessionGuard does client-side session check before redirect. |
| **“Auth service is not running” on login** | Login page after Submit | BFF got 503 from auth-service. Check AUTH_SERVICE_URL and auth-service health on Railway. |
| **“No agency account” after partner login** | After login with partner credentials | User has no agencyId in DB. Needs to be linked to an agency (admin or backoffice). |

## 2. API errors (network / backend)

| Problem | Where it shows | Cause / fix |
|--------|-----------------|-------------|
| **401 on /api/social/connections** | Brand detail → Channels → Connected Platforms | Cookie missing or invalid when BFF calls social-service. Check JWT_SECRET and INTERNAL_SERVICE_TOKEN match across BFF and social-service; ensure cookie is sent. |
| **502 / 503 on dashboard or brand list** | Dashboard home or brand detail fails to load | Backend (clients-service, platform-service, etc.) down or unreachable. Check Railway service status and env vars (service URLs). |
| **Failed to load brands / Failed to load connections** | Dashboard or Channels tab | Now shows toast + inline error. If persistent, check network and backend. |

## 3. UI / React errors

| Problem | Where it shows | Cause / fix |
|--------|-----------------|-------------|
| **React error #31 — “object with keys {brand, social, website}”** | Brand Pulse tab or onboarding “Complete” step | `presenceBreakdown` values were objects rendered as React children. Fixed in `[clientId]/page.tsx` and `clients/new/page.tsx` by extracting numeric `score`. Deploy must include these fixes. |
| **Images or step numbers not visible on homepage** | Homepage (e.g. Pulse steps 1,2,3) | SVG/Image config and contrast (e.g. text-slate-200 for numbers). Fixed in next.config.js and HomeClient. |
| **Client logo URL — `ERR_CERT_COMMON_NAME_INVALID`** | Any page that loads client logo from DB | External URL has invalid SSL. Replace logo URL in DB with HTTPS host that has valid cert (or same-origin asset). |

## 4. Feature-specific

| Problem | Where it shows | Cause / fix |
|--------|----------------|-------------|
| **Strategy not auto-generating after discovery** | Complete discovery → land on Strategy tab → nothing happens | Redirect should include `?section=strategy&generate=1`; StrategyDisplay should run generation when `autoGenerate` and no strategy. Check clients/new completion redirect and StrategyDisplay props. |
| **Trend Intelligence not available** | Trend Radar page | Feature flag `trend_intelligence` for agency. Show “Contact your Glob administrator” if off. |
| **Credits & Plans shows “temporarily unavailable”** | Usage page | 502/503 from platform-service. Check PLATFORM_SERVICE_URL and service health. |
| **Team Hub — “You don’t have permission”** | Team page | User role cannot manage team (need Admin/Super Admin or team.invite permission). |
| **Share / Unshare strategy or creative fails silently** | Strategy or Creatives tab | Now shows toast on success/failure. If still silent, check network and API response. |

## 5. Environment / deployment

| Problem | Where it shows | Cause / fix |
|--------|----------------|-------------|
| **JWT_SECRET / INTERNAL_SERVICE_TOKEN mismatch** | 401s on API calls from BFF to backends | All services that verify BFF requests must use same JWT_SECRET and INTERNAL_SERVICE_TOKEN as BFF. Use Railway dashboard or CLI to sync. |
| **Intelligence service not found** | Scripts or BFF config | intelligence-service may not be deployed. BFF and scripts handle “not found” for optional services. |

---

**How to run the test**

- **Automated (Playwright):** From repo root run `pnpm run test:dashboard-walkthrough` (or `node scripts/dashboard-walkthrough-test.mjs` after `npx playwright install chromium`). The script prints a **BLOCKS / PROBLEMS** list and exit code 1 if any blocks were found.
- **Manual in Cursor browser:** Open Cursor’s built-in browser (e.g. Simple Browser), go to `{BASE_URL}/auth/login`, sign in with your staging credentials, then follow the test plan above (sections 1–6) and note any step that fails. Compare failures to the “Known problems & blocks” list.

*Note: The cursor-ide-browser MCP tools are not always available to the agent; use the Playwright script above for automated walkthrough and BLOCKS report.*
