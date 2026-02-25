# Deployment Readiness Checklist

**Last verified:** 2025-02-25

## Lint, TypeScript, and Tests

| Check | Status |
|-------|--------|
| ESLint (BFF `src/`) | ✅ Pass |
| TypeScript (Next.js) | ✅ `tsc --noEmit` |
| Backend builds (shared, types, auth, platform, clients, social) | ✅ `pnpm run build` |
| Auth service tests | ✅ 3 tests pass |
| Clients service tests | ✅ 18 tests pass |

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

# 6. (Optional) API smoke tests (requires services running)
TEST_USER_EMAIL=... TEST_USER_PASSWORD=... pnpm run test:api
```

## Environment Variables (Production)

- **JWT_SECRET** – Required for all services
- **INTERNAL_SERVICE_TOKEN** – For inter-service calls
- **AUTH_DATABASE_URL**, **PLATFORM_DATABASE_URL**, **CLIENTS_DATABASE_URL**, **SOCIAL_DATABASE_URL**
- **NEXTAUTH_URL**, **NEXTAUTH_SECRET**
- **CLAUDE_API_KEY** (or agency-configured AI keys)
- **ENCRYPTION_KEY** (64 hex chars recommended)
- **REDIS_URL** – For Social service workers (publish, trends, insights)
- **CORS_ORIGIN** – Allowed frontend origin(s)

## Known Considerations

- Root lint only covers `src/` (Next.js BFF). Backend services (`apps/*`) are not linted by root.
- `req: any` and `as any` are used in backend routes; consider tightening types over time.
- Next.js build (`next build`) should be run separately for BFF deployment.
