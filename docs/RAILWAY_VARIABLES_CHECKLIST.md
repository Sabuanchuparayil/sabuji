# Railway Variables Checklist

Use this to verify all services have the correct environment variables. Run `railway variable list -s <service> -e production` to inspect.

## Automated validation

Required variables are checked for presence **and format** (http(s) service URLs that are not localhost, `postgres://` database URLs, `ENCRYPTION_KEY` ≥ 32 chars) by `packages/shared/src/production-config.ts`:

- **Boot (every service):** `assertProductionConfig(<scope>)` exits on the same failures, so Railway's healthcheck keeps the previous deploy live. Do not put `node scripts/validate-env.mjs` in the root `railway.json` `preDeployCommand`: Railway applies that file to every service, and the script is not in the backend images.
- **Manual:** `railway run -s <service> pnpm env:check <bff|auth|platform|clients|social|intelligence|all>` (or `./scripts/check-env.sh <scope>`).

## Backend Build Fix (Dockerfile)

Backend services (auth, platform, clients, social) use **DOCKERFILE** builder because Railpack with `root_dir=apps/*` only had that folder in context—`cd ../..` failed with `No package.json found in /`. The Dockerfile builds from monorepo root. Remove `RAILPACK_INSTALL_CMD` from backend service variables if present (no longer needed).

**intelligence-service:** If `GET /health` returns `"service":"bff"`, the service is still building from the repo root Railpack/Next config. Fix: set **`RAILWAY_DOCKERFILE_PATH`** on that Railway service to `apps/intelligence-service/Dockerfile`, redeploy (e.g. `railway deployment up -s <service> -e production -c`), then confirm `/health` shows `"service":"intelligence"`. Point the BFF at the service **root** only: `INTELLIGENCE_SERVICE_URL`.

## Production verification (CLI snapshot)

Ran `railway variable list -s <service> -e production` (keys only). **bff** has required service URLs (`AUTH_*`, `PLATFORM_*`, `CLIENTS_*`, `SOCIAL_*`, optional `INTELLIGENCE_*`), `DATABASE_URL`, `JWT_SECRET`, `NEXTAUTH_*`, `INTERNAL_SERVICE_TOKEN`, `NODE_ENV`. **intelligence-service** in this project exposes a minimal set (`JWT_SECRET`, `INTERNAL_SERVICE_TOKEN`, `PORT`, `NODE_ENV`); confirm that matches how you call it (JWT or internal token).

## Summary: Issues Found (as of last check)

| Service | Issue | Fix |
|---------|-------|-----|
| **bff** | Missing `DATABASE_URL` | Add Postgres reference: `${{Postgres.DATABASE_URL}}` |
| **bff** | `SOCIAL_SERVICE_URL` uses internal URL | Use public: `https://<your-social-service>.up.railway.app` |
| **clients-service** | `SOCIAL_SERVICE_URL` is placeholder | Set to `https://<your-social-service>.up.railway.app` |
| **clients-service** | Missing `CLAUDE_API_KEY` | Add Anthropic API key for AI content generation |
| **auth-service** | Missing `BREVO_API_KEY` | Optional: for password reset emails |
| **platform-service** | Missing `BREVO_API_KEY` | Optional: for agency invite emails |
| **clients-service** | Missing `BREVO_API_KEY` | Optional: for client invite emails |

---

## BFF (Next.js)

| Variable | Required | Notes |
|----------|----------|-------|
| `DATABASE_URL` | ✅ Yes | BFF Prisma schema. Reference: `${{Postgres.DATABASE_URL}}` |
| `NEXTAUTH_URL` | ✅ Yes | BFF public URL, e.g. `https://www.sabujipro.com` (or `https://<your-bff>.up.railway.app` before custom domain) |
| `NEXTAUTH_SECRET` | ✅ Yes | `openssl rand -hex 32` |
| `JWT_SECRET` | ✅ Yes | Same value across BFF + all backends |
| `AUTH_SERVICE_URL` | ✅ Yes | **Public** URL: `https://<your-auth-service>.up.railway.app` |
| `PLATFORM_SERVICE_URL` | ✅ Yes | **Public** URL: `https://<your-platform-service>.up.railway.app` |
| `CLIENTS_SERVICE_URL` | ✅ Yes | **Public** URL: `https://<your-clients-service>.up.railway.app` |
| `SOCIAL_SERVICE_URL` | ✅ Yes | **Public** URL: `https://<your-social-service>.up.railway.app` |
| `INTERNAL_SERVICE_TOKEN` | ✅ Yes | Same across BFF + all backends (for billing webhook) |
| `NODE_ENV` | ✅ Yes | `production` |

**Set when intelligence-service is deployed:** `INTELLIGENCE_SERVICE_URL` — use the service’s **public** Railway URL (same pattern as other backends). If unset, intelligence API routes return 503. `railway-set-variables.sh` sets it when `INTELLIGENCE_URL` is available.

**Optional:** `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (billing), `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (rate limiting)

---

## auth-service

| Variable | Required | Notes |
|----------|----------|-------|
| `AUTH_DATABASE_URL` | ✅ Yes | Reference: `${{Postgres.DATABASE_URL}}` or separate DB |
| `JWT_SECRET` | ✅ Yes | Same as BFF |
| `PORT` | ✅ Yes | `4001` |
| `PLATFORM_SERVICE_URL` | ✅ Yes | Internal OK: `http://platform-service.railway.internal:4002` |
| `CLIENTS_SERVICE_URL` | ✅ Yes | Internal OK: `http://clients-service.railway.internal:4003` |
| `BASE_URL` | ✅ Yes | BFF URL: `https://<your-bff>.up.railway.app` |
| `INTERNAL_SERVICE_TOKEN` | ✅ Yes | Same as BFF |
| `NODE_ENV` | ✅ Yes | `production` |

**Optional:** `BREVO_API_KEY`, `NOTIFY_EMAIL_FROM` (password reset emails). Self-serve signup only creates the first (platform) account; additional users must use invites.

---

## platform-service

| Variable | Required | Notes |
|----------|----------|-------|
| `PLATFORM_DATABASE_URL` | ✅ Yes | Reference: `${{Postgres.DATABASE_URL}}` or separate DB |
| `JWT_SECRET` | ✅ Yes | Same as BFF |
| `PORT` | ✅ Yes | `4002` |
| `AUTH_SERVICE_URL` | ✅ Yes | Internal OK: `http://auth-service.railway.internal:4001` |
| `CLIENTS_SERVICE_URL` | ✅ Yes | Internal OK: `http://clients-service.railway.internal:4003` |
| `BASE_URL` | ✅ Yes | BFF URL |
| `ENCRYPTION_KEY` | ✅ Yes | Prefer **`openssl rand -hex 32`** (64 hex chars; AES-256 key mode in `@sabuji/shared`) |
| `ENCRYPTION_SALT` | ✅ Yes | 16+ chars |
| `INTERNAL_SERVICE_TOKEN` | ✅ Yes | Same as BFF |
| `NODE_ENV` | ✅ Yes | `production` |

**Optional:** `BREVO_API_KEY`, `EMAIL_FROM` (agency invites)

---

## clients-service

| Variable | Required | Notes |
|----------|----------|-------|
| `CLIENTS_DATABASE_URL` | ✅ Yes | Reference: `${{Postgres.DATABASE_URL}}` or separate DB |
| `JWT_SECRET` | ✅ Yes | Same as BFF |
| `PORT` | ✅ Yes | `4003` |
| `PLATFORM_SERVICE_URL` | ✅ Yes | Internal OK |
| `SOCIAL_SERVICE_URL` | ✅ Yes | **Must be real URL** (not placeholder): `https://<your-social-service>.up.railway.app` |
| `AUTH_SERVICE_URL` | ✅ Yes | Internal OK |
| `INTERNAL_SERVICE_TOKEN` | ✅ Yes | Same as BFF |
| `NODE_ENV` | ✅ Yes | `production` |

**Required for AI:** `CLAUDE_API_KEY` (Anthropic)  
**Optional:** `BREVO_API_KEY`, `BASE_URL`, `OPENAI_API_KEY`, `GOOGLE_AI_KEY` / `GEMINI_API_KEY` (if using Google as AI provider), `INTELLIGENCE_SERVICE_URL` (Pulse / ROI features that call intelligence; also set on BFF)

**Google Gemini:** When `AI_PROVIDER=google` (or agencies use Google in API settings), set `AI_MODEL` to a current id such as **`gemini-2.5-flash`**. Older names (`gemini-1.5-flash`, `gemini-2.0-flash`, etc.) are rewritten at runtime by `@sabuji/shared`, but new configs should use 2.5.

**Scheduled executive report emails:** The analytics UI stores `reportSchedule` on each client. **clients-service** sends mail when you hit **`POST /internal/cron/scheduled-reports`** once per day (UTC) with header **`x-internal-token: INTERNAL_SERVICE_TOKEN`**. Configure **`BREVO_API_KEY`** and platform **`EMAIL_FROM`** (or env). **Weekly** schedules use the chosen weekday in **UTC**; **monthly** runs on the **1st** of each month **UTC**. Helper: `./scripts/trigger-scheduled-reports-cron.sh`.

**Trend intelligence (AI) auto-refresh:** **`POST /internal/cron/trend-refresh`** on **clients-service** (same `x-internal-token`) enqueues trend jobs on **social-service** for brands whose agency has **`trend_intelligence`** enabled. Requires **`SOCIAL_SERVICE_URL`** and **`PLATFORM_SERVICE_URL`** on clients-service. Optional **`TREND_CRON_MAX_CLIENTS`** (default 50). Use **`REDIS_URL`** on social-service so BullMQ dedupes one job per brand/platform/day. Helper: `./scripts/trigger-trend-refresh-cron.sh`. See **`docs/MARKET_INTELLIGENCE_AUTOMATION.md`**.

**Pulse “online footprint” (optional — any subset improves report coverage; set via Railway, not Platform Admin UI):**

| Variable | Service | Notes |
|----------|---------|--------|
| `SERPER_API_KEY` | clients-service | Serper.dev — web search mentions in Pulse footprint (Google results API) |
| `NEWS_API_KEY` | clients-service | newsapi.org |
| `YOUTUBE_DATA_API_KEY` | clients-service | YouTube Data API v3 (not the same as `YOUTUBE_CLIENT_ID` / OAuth on social-service) |
| `NEWS_API_FROM_DAYS` | clients-service | Optional: NewsAPI `from=` lookback in days — unset → **14**; **0** → omit `from` (no date floor); else clamp **1–30** |

Outbound footprint calls use **`cache: no-store`** + **`Cache-Control: no-cache`** so your app does not reuse stale HTTP responses; Google’s index and NewsAPI’s own rules can still make totals feel “laggy” — that’s upstream, not Sabuji disk cache.

**CLI — apply NewsAPI lookback on Railway:** `./scripts/railway-footprint-freshness.sh` (sets `NEWS_API_FROM_DAYS` on **clients-service**).

Set with: `export SERPER_API_KEY=... NEWS_API_KEY=... YOUTUBE_DATA_API_KEY=... && ./scripts/railway-set-api-keys.sh`

**Verify `YOUTUBE_DATA_API_KEY` (Pulse “YouTube video mentions”):** In Google Cloud Console, ensure **YouTube Data API v3** is enabled for the project that owns the key, and that API key restrictions allow `youtube.googleapis.com` (or unrestricted for testing). Quick check (replace `YOUR_KEY`):

`curl -s "https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=1&q=test&key=YOUR_KEY" | head -c 400`

A valid key returns JSON with `items` or a structured `error` (e.g. quota exceeded). `403` with “API key not valid” means rotate/fix restrictions. Set the same value on **clients-service** in Railway (`railway service link clients-service` then `railway variables`).

---

## social-service

| Variable | Required | Notes |
|----------|----------|-------|
| `SOCIAL_DATABASE_URL` | ✅ Yes | Reference: `${{Postgres.DATABASE_URL}}` or separate DB |
| `REDIS_URL` | ✅ Recommended | Reference: `${{Redis.REDIS_URL}}`. Without it (or while Redis is down) jobs run in-process: works on one instance but jobs are not durable across restarts. Set `REDIS_REQUIRED=true` to refuse to boot without it. |
| `JWT_SECRET` | ✅ Yes | Same as BFF |
| `PORT` | ✅ Yes | `4004` |
| `PLATFORM_SERVICE_URL` | ✅ Yes | Internal OK |
| `CLIENTS_SERVICE_URL` | ✅ Yes | Internal OK |
| `BASE_URL` | ✅ Yes | BFF URL |
| `ENCRYPTION_KEY` | ✅ Yes | Same as platform when sharing encrypted payloads |
| `ENCRYPTION_SALT` | ✅ Yes | Same as platform |
| `INTERNAL_SERVICE_TOKEN` | ✅ Yes | Same as BFF |
| `NODE_ENV` | ✅ Yes | `production` |
| `META_APP_SECRET` | ✅ Yes (production) | **Required** for WhatsApp webhooks (`POST /webhooks/whatsapp` signature verification). Without it, Pulse lead WhatsApp confirmation never completes. |
| `WHATSAPP_WEBHOOK_VERIFY_TOKEN` | ✅ Yes (production) | Must match Meta’s webhook verify token for `GET/POST …/webhooks/whatsapp`. If unset, `META_WEBHOOK_VERIFY_TOKEN` is used. |

**Optional:** `CLAUDE_API_KEY`, `BREVO_API_KEY`, `NOTIFY_EMAIL_FROM`, `META_APP_ID`, `META_WEBHOOK_VERIFY_TOKEN`, `TWITTER_CLIENT_ID`, `TWITTER_CONSUMER_SECRET`, `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`

**Paid ads (optional, social-service):** `GOOGLE_ADS_DEVELOPER_TOKEN`, `GOOGLE_ADS_LOGIN_CUSTOMER_ID`, `GOOGLE_ADS_REDIRECT_URI`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `TIKTOK_ADS_APP_ID`, `TIKTOK_ADS_SECRET`, `TIKTOK_ADS_REDIRECT_URI`. Google and TikTok stay hidden in the dashboard until `NEXT_PUBLIC_ENABLE_ADS_GOOGLE` / `NEXT_PUBLIC_ENABLE_ADS_TIKTOK` are `true`. Live launch needs an approved Google Ads developer token and test account, and an approved TikTok Marketing API app with a sandbox advertiser. Checklist: [PAID_ADS_VERIFICATION.md](./PAID_ADS_VERIFICATION.md).

**Ad metrics sync:** `POST /internal/cron/ad-sync` on **clients-service** (header `x-internal-token`) asks **social-service** to enqueue a metrics refresh for every active or paused campaign that already has a platform id. Schedule it about every 6 hours. Helper: `./scripts/trigger-ad-sync-cron.sh`.

**Pulse marketing chatbot:** See [WHATSAPP_PULSE_LEADS_WEBHOOK.md](./WHATSAPP_PULSE_LEADS_WEBHOOK.md) for the full WhatsApp → social-service → clients-service flow.

---

## Strategy 503 (Service Unavailable)

If `/api/clients/:id/strategy` returns 503:

1. **Use a real Anthropic key** — Replace `sk-ant-...` with your actual key from https://console.anthropic.com
2. **Set and redeploy:**
   ```bash
   export CLAUDE_API_KEY="sk-ant-api03-..."   # your real key
   ./scripts/railway-set-api-keys.sh
   ```
3. **Trigger redeploy** — Railway redeploys when variables change; if not, redeploy clients-service manually
4. **Verify:** `railway variable list -s clients-service` — ensure `CLAUDE_API_KEY` is set (value is masked). Or curl the health endpoint: `curl -s https://clients-service-xxx.up.railway.app/health` — response should include `"aiConfigured":true`

---

## Configure all variables via CLI

From repo root after `railway login` and `railway link`:

```bash
# Set secrets (JWT, NEXTAUTH, INTERNAL_SERVICE_TOKEN, ENCRYPTION_*) and service URLs.
# Script tries to fetch each service's domain with `railway domain -s <service>`; any missing URLs can be passed as env vars.
./scripts/railway-set-variables.sh

# Or only set secrets and PORT/NODE_ENV (no URLs):
./scripts/railway-set-variables.sh --secrets-only

# With explicit URLs (e.g. if domain fetch didn't work):
BFF_URL=https://your-bff.up.railway.app \
AUTH_URL=https://auth-service-xxx.up.railway.app \
PLATFORM_URL=https://platform-xxx.up.railway.app \
CLIENTS_URL=https://clients-xxx.up.railway.app \
SOCIAL_URL=https://social-xxx.up.railway.app \
INTELLIGENCE_URL=https://intelligence-xxx.up.railway.app \
./scripts/railway-set-variables.sh
```

Database URLs (AUTH_DATABASE_URL, PLATFORM_DATABASE_URL, etc.) must be added in the Railway dashboard as variable references, e.g. `AUTH_DATABASE_URL = ${{Postgres.DATABASE_URL}}`. Then run `./scripts/railway-set-api-keys.sh` for CLAUDE_API_KEY, BREVO_API_KEY, etc. Verify with `./scripts/railway-verify-config.sh`.

## Quick Fix Commands

```bash
cd /path/to/Sabuji
railway link

# Fix BFF: SOCIAL_SERVICE_URL (use public URL, not railway.internal)
railway variable set -s bff SOCIAL_SERVICE_URL="https://<your-social-service>.up.railway.app"

# Fix BFF: DATABASE_URL (add in dashboard: Variables → New → DATABASE_URL = ${{Postgres.DATABASE_URL}})

# Fix clients-service: SOCIAL_SERVICE_URL (replace placeholder)
railway variable set -s clients-service SOCIAL_SERVICE_URL="https://<your-social-service>.up.railway.app"

# Configure all API keys at once (set env vars then run):
export CLAUDE_API_KEY="sk-ant-..."
export BREVO_API_KEY="xkeysib-..."
./scripts/railway-set-api-keys.sh
```

## Configure API keys via CLI (all services)

Use the script to set API keys and optional vars from your environment:

```bash
cd /path/to/Sabuji
railway link

# Required for AI (discovery, strategy): Anthropic
export CLAUDE_API_KEY="sk-ant-..."

# Optional: email (password reset, invites)
export BREVO_API_KEY="xkeysib-..."
export EMAIL_FROM="Sabuji <noreply@sabujipro.com>"

# Optional: OpenAI for creatives
export OPENAI_API_KEY="sk-..."

# Optional: Pulse online footprint (clients-service)
export SERPER_API_KEY="..."
export NEWS_API_KEY="..."
export YOUTUBE_DATA_API_KEY="..."

./scripts/railway-set-api-keys.sh
```

See `scripts/railway-set-api-keys.sh` for all optional vars (Meta, Twitter, LinkedIn, TikTok, YouTube OAuth, footprint keys above).

## Curl tests (verify endpoints)

Run health and key endpoints against local or Railway:

```bash
# Local (services must be running on 4001–4004)
./scripts/curl-tests.sh

# Railway (use your deployed service URLs)
AUTH_URL=https://<your-auth-service>.up.railway.app \
PLATFORM_URL=https://<your-platform-service>.up.railway.app \
CLIENTS_URL=https://<your-clients-service>.up.railway.app \
SOCIAL_URL=https://<your-social-service>.up.railway.app \
TEST_EMAIL=admin@sabujipro.com \
TEST_PASSWORD=YourAdminPassword \
./scripts/curl-tests.sh
```

Get your exact URLs from Railway dashboard (each service → Settings → Domains) or `railway status` after linking.

---

## Database Setup Note

All services currently point to the same Postgres database (`railway`). For production, consider:
- **Option A:** One Postgres with multiple databases: `sabuji_auth`, `sabuji_platform`, `sabuji_clients`, `sabuji_social`
- **Option B:** One Postgres, one database, separate schemas (requires schema config in Prisma)

If using Option A, create databases and set:
- `AUTH_DATABASE_URL` → `.../railway` or `.../sabuji_auth`
- `PLATFORM_DATABASE_URL` → `.../sabuji_platform`
- etc.
