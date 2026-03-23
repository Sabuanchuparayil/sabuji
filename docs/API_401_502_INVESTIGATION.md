# Investigation: 401, 400, 403, and 502 Errors on Dashboard API Calls

## Observed Errors

| Endpoint | Status | When |
|----------|--------|------|
| `/api/agency/me` | 401 Unauthorized | Dashboard load, Team Hub, etc. |
| `/api/auth/me` | 401 Unauthorized | Settings page, user profile |
| `/api/agency/users` | 401 Unauthorized | Team Hub |
| `/api/agency/invites` | 403 Forbidden | Team Hub |
| `/api/agency/api-settings` | 400 Bad Request | API Settings page (platform admin) |
| `/api/referrals/summary`, `/api/referrals/code`, `/api/referrals` | 403 Forbidden | Referrals page (platform admin) |
| `/api/clients` | 502 Bad Gateway | Brands list, dashboard |
| `/api/clients/:clientId` | 502 Bad Gateway | Single client / brand detail |

---

## Request Flow

1. **Browser** → `fetch("/api/agency/me", { credentials: "include", headers: { Authorization: "Bearer <token>" } })`
   - Token comes from `DashboardTokenProvider` (server passed it from `getToken()` cookie).
   - If token is empty, only `credentials: "include"` is sent (cookie `sabuji_token`).

2. **BFF (Next.js API route)** → `extractToken(request)`:
   - Tries: Cookie header → `request.cookies.get("sabuji_token")` → `Authorization: Bearer`
   - If no token → returns **401** with `code: "NO_TOKEN"`.
   - If token invalid/expired (JWT verify fails) → returns **401** with `code: "TOKEN_INVALID"`.
   - Then forwards to backend with `Authorization: Bearer <token>` and `x-internal-token` + `x-user-*` headers.

3. **Platform service** (`/agency/me`, `/notifications/unread-count`):
   - `requireAuth` middleware: accepts `x-internal-token` + `x-user-id`, or JWT from `Authorization`.
   - If neither valid → returns **401** `{ error: "Unauthorized" }`.

4. **Clients service** (`/clients`):
   - `requireAuth` then `GET /` lists clients. If the service crashes (e.g. missing DB column) or is unreachable → BFF gets failure and returns **502** or **503**.

---

## Root Causes (Why 401)

1. **Token not reaching the BFF**
   - Cookie `sabuji_token` not sent: e.g. wrong domain, `SameSite`, or request not same-origin.
   - Server passed `token=""` to the client (layout had no cookie), and client sends no `Authorization`; cookie might still not be sent on that request.

2. **Token invalid**
   - JWT expired or `JWT_SECRET` differs between Auth, BFF, and Platform.

3. **Backend returns 401**
   - BFF forwards request to platform-service. If platform doesn’t receive `Authorization` or `x-internal-token` (e.g. wrong URL, or not using private networking), `requireAuth` fails and returns 401.

---

## Root Causes (Why 502 on /api/clients)

1. **Clients-service crash**
   - Prisma expects columns/tables that don’t exist in DB (e.g. `Client.brandKit`). We added `brandKit` and missing tables via `prisma db execute`; ensure all migrations are applied and service restarted.

2. **BFF can’t reach clients-service**
   - `CLIENTS_SERVICE_URL` wrong or unreachable (e.g. public URL when backend is only on private network). Use **Railway private networking**: `http://clients-service.railway.internal:4003`.

---

## What to Verify on Railway

1. **BFF service – Variables**
   - `PLATFORM_SERVICE_URL` = `http://platform-service.railway.internal:4002`
   - `CLIENTS_SERVICE_URL` = `http://clients-service.railway.internal:4003`
   - `AUTH_SERVICE_URL` = `http://auth-service.railway.internal:4001`
   - `SOCIAL_SERVICE_URL` = `http://social-service.railway.internal:4004`
   - `JWT_SECRET` = same value as on Auth and Platform
   - `INTERNAL_SERVICE_TOKEN` = same value as on Platform and Clients

2. **Platform / Clients / Auth**
   - Same `JWT_SECRET` and `INTERNAL_SERVICE_TOKEN` as BFF.
   - Database URLs and migrations applied (clients: `brandKit` and any other missing columns/tables).

3. **After changing variables**
   - Redeploy or restart the BFF so it picks up the new URLs.

---

## Response Bodies (for debugging)

- BFF 401 no token: `{ "error": "Session expired...", "code": "NO_TOKEN" }`
- BFF 401 invalid token: `{ "error": "Session expired...", "code": "TOKEN_INVALID" }`
- Platform 401: `{ "error": "Unauthorized" }` (no `code`)

If the client receives `code: "NO_TOKEN"` or `"TOKEN_INVALID"`, the failure is at the BFF (token missing or invalid). If it’s plain `"Unauthorized"`, the platform-service rejected the request.

---

## 400 on GET /api/agency/api-settings

**Cause:** Platform returns 400 with `"Agency context required"` when `req.user.agencyId` is null. Platform admins have `agencyId = null` in their JWT.

**Fixes implemented:**
- **DashboardSidebar:** Platform admins now see API Interface → `/admin/api-settings` (not `/dashboard/api-settings`).
- **Dashboard API Settings page:** Handles 400 gracefully and shows: "This page is for partner agency accounts. Platform admins should use Admin → API Settings" with a link to `/admin/api-settings`.

---

## 403 on /api/referrals/* and /api/agency/invites

**Cause:** These endpoints require an agency context (`agencyId`). Platform admins don't have an agency, so they get 403.

**Fixes implemented:**
- **Referrals page:** Detects 403 and shows a friendly message: "Referrals are for partner agency accounts. Platform admins don't have an agency referral program."
- **Referrals API mapping:** Page now maps `referralCode`, `converted`, `paid`, etc. from the API to the UI fields.

---

## 502 on /api/clients/:clientId

**Cause:** Same as `/api/clients` — the BFF proxies to the clients-service. 502 typically means:
- Clients-service is down, unreachable, or returning an error that can't be parsed.
- `CLIENTS_SERVICE_URL` is wrong or the service isn't running on Railway.

**Remediation:** Verify `CLIENTS_SERVICE_URL` on the BFF and ensure the clients-service is healthy. Check Railway logs for the clients-service for startup errors or missing DB migrations.
