# Release checklist (Sabuji)

Use before promoting a build to staging or production. Adjust owners and URLs for your environment.

## 1. Database

- [ ] **Check migration status (CLI):** from repo root, with the correct `*_DATABASE_URL` in each app’s `.env` (or exported), run `pnpm db:migrate:status:all` or `./scripts/migrate-status-all.sh`. On Railway: open a shell on each service (or `railway run`) with the service’s database URL and run `pnpm --filter platform-service run db:migrate:status` (and the same for auth/clients/social). Pending migrations must show **Database schema is up to date**.
- [ ] **Platform DB:** if admin APIs return **503** with `SCHEMA_DRIFT` or logs show Prisma **P2022** (missing column), apply migrations. Migration `20260407140000_repair_agency_business_mode_if_stuck` fixes a common case where column `mode` was never renamed to `business_mode`.
- [ ] In Railway **service settings**, clear any custom **Start Command** that runs only `node dist/index.js` — Docker images already run `prisma migrate deploy` before the server; a dashboard override skips migrations. If a variable **`RAILWAY_CUSTOM_START_COMMAND`** exists on a service, remove it: `railway variable delete RAILWAY_CUSTOM_START_COMMAND --service <name> -e production`.
- [ ] **Audit env vars (CLI):** `railway variable list --service bff -e production` (repeat for `platform-service`, `clients-service`, `auth-service`, `social-service`). Confirm **`CLIENTS_SERVICE_URL`**, **`PLATFORM_SERVICE_URL`**, **`AUTH_SERVICE_URL`**, **`JWT_SECRET`**, **`INTERNAL_SERVICE_TOKEN`** (same value everywhere), and each `*_DATABASE_URL` on the owning service.
- [ ] Run Prisma migrations in order for **auth**, **platform**, **clients**, and **social** services (`pnpm` scripts per app).
- [ ] Run any one-off data scripts documented for the release (for example plan slug migrations).
- [ ] Confirm new tables and constraints exist (e.g. `CampaignRequirement`, `FollowerSnapshot`, `GoogleIntegration`, `CompetitorAdSnapshot`, add-on columns on `Agency`).

## 2. Configuration

- [ ] **BFF (Next.js / `bff` service):** set **`CLIENTS_SERVICE_URL`**, **`PLATFORM_SERVICE_URL`**, **`AUTH_SERVICE_URL`**, and other `*_SERVICE_URL` values to each microservice’s **public Railway URL** (origin only, no path). If `/api/clients/*` returns **503** with `SERVICE_CONFIG_MISSING` or `SERVICE_UNREACHABLE`, the BFF cannot reach **clients-service** (wrong URL, service sleeping, or network).
- [ ] **Platform:** `INTERNAL_SERVICE_TOKEN` matches across services that call `/internal/*`.
- [ ] **SEO (optional):** `DATAFORSEO_LOGIN` / `DATAFORSEO_PASSWORD` for backlink and keyword APIs; `GOOGLE_PSI_API_KEY` for higher PageSpeed quota.
- [ ] **Google integrations:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` aligned with Google Cloud OAuth client (redirect must match exactly).
- [ ] **Meta Ad Library (optional):** `META_AD_LIBRARY_TOKEN` for competitor ad search.
- [ ] **JWT / CORS:** BFF and service URLs consistent with deployment hostnames. Set **`NEXTAUTH_URL`** on the BFF to the canonical public origin users see (e.g. `https://www.sabujipro.com`) so OAuth redirects and session cookies match the browser.

## 3. Feature flags and billing

- [ ] Agencies that should use **SEO Tools** or **Google Integration** have the correct add-on flags (or Stripe webhook updated them after purchase).
- [ ] Credit balance behavior verified for at least one non-exempt agency (DataForSEO routes deduct credits when add-on is on).

## 4. Automated tests

- [ ] `pnpm test` (or workspace test script) passes for **clients-service**, **platform-service**, and other services in scope.
- [ ] Optional: `pnpm test:e2e` against a staging URL with seeded credentials.

## 5. Smoke tests (staging)

- [ ] Sign in, open a brand, run **site-speed** (PageSpeed) once.
- [ ] With add-on + credits: **backlinks** or **keywords** returns 200, not 402/403/503 unexpectedly.
- [ ] **Campaign planner:** generate plan, **activate**, confirm draft/scheduled content appears.
- [ ] **Google:** OAuth completes; GA4 property list and/or GSC site list loads after connect (if using those flows).

## 6. Rollback

- [ ] Note the previous image/git tag and migration state.
- [ ] If a migration must be reverted, use a down migration or restore DB snapshot per your policy—**do not** assume `prisma migrate reset` on production.

## 7. Post-release

- [ ] Watch error rates and logs for `ADDON_REQUIRED`, `INSUFFICIENT_CREDITS`, `SEO_NOT_CONFIGURED`, and OAuth callback errors in the first hour.
