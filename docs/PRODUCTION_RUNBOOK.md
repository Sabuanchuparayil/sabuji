# Production runbook: secrets, URLs, databases

Use this before sending traffic to a new environment. It matches **CI** (`.github/workflows/ci.yml`), **`.env.example`**, and **`docs/RAILWAY_VARIABLES_CHECKLIST.md`**.

## 1. GitHub Actions secrets (repository)

Configure under **Settings → Secrets and variables → Actions**.

| Secret | Required | Purpose |
|--------|----------|---------|
| **`ENCRYPTION_KEY`** | **Strongly recommended** | 64 hex characters (see below). CI uses repository secret `ENCRYPTION_KEY` when set; otherwise the workflow supplies a fixed dev-only key for unit tests. **Set the real secret on `main` for production parity.** |
| **`E2E_USER_EMAIL`** | Optional | Enables optional Playwright `e2e/dashboard-auth.spec.ts` (full login → dashboard). |
| **`E2E_USER_PASSWORD`** | Optional | Same as above. |

**Generate `ENCRYPTION_KEY` (64 hex chars, recommended):**

```bash
openssl rand -hex 32
```

`@sabuji/shared` treats a **64+ hex** string as a raw AES-256 key (first 32 bytes). Use the **same** value on **platform-service** and **social-service** (and anywhere else that decrypts the same ciphertext). See `packages/shared/src/encryption.ts`.

**Other secrets:** Production hosts (Railway, Vercel, etc.) are **not** stored in GitHub. Set them on each platform per the checklist below.

---

## 2. Production / hosting environment variables

### Shared across services

| Variable | Notes |
|----------|--------|
| **`JWT_SECRET`** | Same value on BFF and every backend that verifies JWTs (min 32 chars; `openssl rand -hex 32` is fine). |
| **`INTERNAL_SERVICE_TOKEN`** | Same on BFF + backends for `/internal` and billing webhook. |
| **`NEXTAUTH_URL`** | **Public canonical URL of the BFF**, e.g. `https://app.yourdomain.com` — **HTTPS**, no trailing slash. Must match what users see in the browser (affects OAuth redirects and cookies). |
| **`NEXTAUTH_SECRET`** | `openssl rand -hex 32`. |
| **`ENCRYPTION_KEY`** | Prefer **`openssl rand -hex 32`** (64 hex chars). Required where encryption is used (platform, social per `.env.example`). |
| **`ENCRYPTION_SALT`** | Required in **production** when `ENCRYPTION_KEY` is **not** 64+ hex (passphrase mode). If you use 64 hex, salt is not used for key derivation; some deploys still set a salt for consistency—see `encryption.ts`. |

### Per-service database URLs

| Variable | Service |
|----------|---------|
| **`DATABASE_URL`** | BFF (root Prisma schema) |
| **`AUTH_DATABASE_URL`** | auth-service |
| **`PLATFORM_DATABASE_URL`** | platform-service |
| **`CLIENTS_DATABASE_URL`** | clients-service |
| **`SOCIAL_DATABASE_URL`** | social-service |
| **`MARKETPLACE_DATABASE_URL`** | marketplace-service |

### Downstream service URLs (BFF → backends)

Set on the **BFF** only (unless a backend also calls another service):

- `AUTH_SERVICE_URL`, `PLATFORM_SERVICE_URL`, `CLIENTS_SERVICE_URL`, `SOCIAL_SERVICE_URL`
- `INTELLIGENCE_SERVICE_URL`, `MARKETPLACE_SERVICE_URL` when those services are deployed

**Rules (see `src/lib/env.ts`):**

1. **`NODE_ENV=production`**: each URL must be a **valid absolute URL** and **must not use `localhost`** (the BFF throws at startup otherwise).
2. Use **HTTPS** in production (valid TLS certificate on each host).
3. Set the **origin only** — no path suffix (e.g. `https://platform-production.up.railway.app`, not `.../api`). The BFF strips paths and logs a warning if you include one.

Full matrix: **`docs/RAILWAY_VARIABLES_CHECKLIST.md`** and **`.env.example`**.

---

## 3. Confirm URLs, TLS, and DNS (before traffic)

Automated checks (requires the same env vars as production, e.g. exported from Railway CLI or a local `.env.production`):

```bash
# Load production env first, e.g.:
#   set -a && source .env.production && set +a
node scripts/verify-deployment-urls.mjs
```

**Manual checks:**

1. **`NEXTAUTH_URL`**: Open the exact string in a browser → landing page loads over **HTTPS** without certificate warnings.
2. **Each `*_SERVICE_URL`**: `curl -sS -o /dev/null -w "%{http_code}\n" https://your-auth-service/health` (or `/health` as deployed) → expect **200** (or your service’s health contract).
3. **DNS**: Each hostname resolves to the expected provider (dig / `nslookup`).
4. **No mixed content**: Browser devtools → no blocked HTTP requests on an HTTPS page.

---

## 4. Databases: create DBs, then migrate or push **before** traffic

1. **Create** empty PostgreSQL databases (one per service that uses Prisma). See **`docs/DATABASE_SETUP.md`** and **`scripts/create-databases.sh`**.

2. **Generate clients** (any machine with repo + env):

   ```bash
   export DATABASE_URL="postgresql://..."           # BFF
   export AUTH_DATABASE_URL="postgresql://..."
   export PLATFORM_DATABASE_URL="postgresql://..."
   export CLIENTS_DATABASE_URL="postgresql://..."
   export SOCIAL_DATABASE_URL="postgresql://..."
   export MARKETPLACE_DATABASE_URL="postgresql://..."
   pnpm run db:generate
   ```

3. **Apply schema** (choose one approach per environment):

   - **Push (common for greenfield / internal):** from repo root, with the same `*_DATABASE_URL` / `DATABASE_URL` exported:

     ```bash
     pnpm exec prisma db push          # BFF (root schema)
     pnpm run db:push                  # auth, platform, clients, social, marketplace
     ```

   - **Migrations (if you use migrate dev / deploy in that service):** from root:

     ```bash
     pnpm run db:migrate:auth
     pnpm run db:migrate:platform
     pnpm run db:migrate:clients
     ```

     Or run the equivalent `prisma migrate deploy` in each `apps/*-service` directory per **`apps/*/prisma/README-Migrate.md`** if your team uses migrate deploy in CI/CD.

4. **Order:** Auth and platform often have fewer cross-DB dependencies; the monorepo `db:push` order is **auth → platform → clients → social → marketplace**. If a service fails, fix that DB first, then rerun from that step.

5. **After schema changes in a release:** repeat `db:generate` on the build image and run **push/migrate** against production DBs **before** switching traffic to the new revision.

---

## 5. Related docs

- **`docs/RAILWAY_VARIABLES_CHECKLIST.md`** — per-service variable list  
- **`docs/RAILWAY.md`** — Railway-oriented deploy notes  
- **`docs/DEPLOYMENT_READINESS.md`** — lint, tests, E2E  
- **`.github/workflows/ci.yml`** — CI jobs and `ENCRYPTION_KEY` usage  
