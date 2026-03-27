# Deployment Readiness Checklist

**Last verified:** 2026-03-26

## Lint, TypeScript, and Tests

| Check | Status |
|-------|--------|
| ESLint (BFF `src/`) | ✅ Pass |
| TypeScript (Next.js) | ✅ `tsc --noEmit` |
| Backend builds (shared, types, auth, platform, clients, social) | ✅ `pnpm run build` |
| Auth / platform / clients / social / marketplace / shared / regional-data unit tests | ✅ `pnpm test` (run in CI; counts vary by package) |
| Playwright (`e2e/`) | ✅ CI job `e2e-smoke` after `next build` |

## Pre-deploy Commands

```bash
# 1. Install dependencies
pnpm install

# 2. Generate Prisma clients
pnpm run db:generate

# 3. Build all packages
pnpm run build

# 4. Run lint
pnpm run lint

# 5. Run unit tests
pnpm run test

# 6. (Optional) BFF smoke E2E — build first, then Playwright (starts `next start` when CI=true).
# With `next start`, NODE_ENV=production: set service URLs to non-localhost (CI uses https://example.com placeholders).
pnpm exec next build
pnpm exec playwright install chromium
CI=true NEXTAUTH_URL=https://example.com PLATFORM_SERVICE_URL=https://example.com CLIENTS_SERVICE_URL=https://example.com \
  AUTH_SERVICE_URL=https://example.com SOCIAL_SERVICE_URL=https://example.com INTELLIGENCE_SERVICE_URL=https://example.com \
  MARKETPLACE_SERVICE_URL=https://example.com pnpm exec playwright test e2e/
# Or locally with dev server on :3000: pnpm run test:e2e

# 7. (Optional) API smoke tests (requires services running)
TEST_USER_EMAIL=... TEST_USER_PASSWORD=... pnpm run test:api
```

## Environment Variables (Production)

Canonical checklist: **[`docs/PRODUCTION_RUNBOOK.md`](PRODUCTION_RUNBOOK.md)** (secrets, `ENCRYPTION_KEY`, URL/TLS, **`pnpm run db:push`** / migrations).

Summary:

- **JWT_SECRET** – Required for all services
- **INTERNAL_SERVICE_TOKEN** – For inter-service calls
- **AUTH_DATABASE_URL**, **PLATFORM_DATABASE_URL**, **CLIENTS_DATABASE_URL**, **SOCIAL_DATABASE_URL**
- **NEXTAUTH_URL**, **NEXTAUTH_SECRET**
- **CLAUDE_API_KEY** (or agency-configured AI keys)
- **ENCRYPTION_KEY** – Prefer **`openssl rand -hex 32`** (64 hex chars); see `packages/shared/src/encryption.ts`
- **REDIS_URL** – For Social service workers (publish, trends, insights)
- **CORS_ORIGIN** – Allowed frontend origin(s)
- **SENTRY_DSN** (optional) – Next.js BFF (`src/instrumentation.ts`) and clients-service (`@sentry/node`) when set
- **SENTRY_ENVIRONMENT**, **SENTRY_TRACES_SAMPLE_RATE** (optional) – Tune Sentry environment and trace volume

**URL sanity check:** `NODE_ENV=production pnpm run verify:deploy-urls` (with production env loaded).

## Observability & tracing

- BFF proxies set **`x-correlation-id`** on upstream requests (aligned with `@sabuji/shared` middleware on Express services). Responses echo the id when the backend returns it.
- Structured request logs on services that use **`correlationIdMiddleware`** + **`requestLogMiddleware`**.

## Known Considerations

- Root lint only covers `src/` (Next.js BFF). Backend services (`apps/*`) are not linted by root.
- `req: any` and `as any` are used in backend routes; consider tightening types over time.
- Next.js build (`next build`) should be run separately for BFF deployment.
