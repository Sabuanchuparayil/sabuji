# Social Media AI Platform

<!-- deploy: 2026-02-25 -->

AI-powered social media management platform: discovery, strategy generation, content creation, and analytics.

## Tech stack

- **Frontend:** Next.js 16 (App Router), TypeScript, Tailwind CSS, React Query, Recharts
- **Backend:** Microservices (Auth, Platform, Clients, Social) + Next.js BFF
- **Auth:** NextAuth.js v5 (Credentials) — see [Auth migration](#auth-migration) for custom JWT flow
- **AI:** Claude API (Anthropic)
- **Shared:** `@sabuji/shared` (env, encryption, AI config, structured logging with correlation IDs)

## Project structure

```
Sabuji/
├── apps/
│   ├── auth-service/      # Auth, JWT, user management (port 4001)
│   ├── platform-service/   # Agencies, plans, features (port 4002)
│   ├── clients-service/   # Clients, strategy, content, discovery (port 4003)
│   ├── social-service/   # Connections, publish, trends, ads (port 4004)
│   ├── intelligence-service/ # Regional intelligence APIs (port 4007)
├── src/                  # Next.js BFF (App Router UI + /api routes) — port 3000
├── packages/
│   ├── shared/           # env, encryption, ai-config, logger
│   ├── types/            # Shared types (JwtPayload, etc.)
│   └── regional-data/    # Market + cultural calendar seed data
├── scripts/              # api-test.sh, reset-user-password, etc.
└── docs/                 # ADRs (e.g. PlatformConnection ownership)
```

## Prerequisites

- Node.js 18+
- pnpm (recommended) or npm
- PostgreSQL (e.g. [Supabase](https://supabase.com) free tier)
- [Claude API key](https://console.anthropic.com)

## Setup

### 1. Install dependencies

```bash
pnpm install
# or: npm install
```

### 2. Environment variables

Copy the example env and fill in values:

```bash
cp .env.example .env.local
```

Required for MVP:

- **JWT_SECRET** – Shared secret for JWT signing (all services)
- **INTERNAL_SERVICE_TOKEN** – Token for inter-service /internal calls
- **AUTH_DATABASE_URL**, **PLATFORM_DATABASE_URL**, **CLIENTS_DATABASE_URL**, **SOCIAL_DATABASE_URL** – PostgreSQL URLs
- **CLAUDE_API_KEY** – From Anthropic console
- **NEXTAUTH_URL** – `http://localhost:3000` (or your app URL)
- **NEXTAUTH_SECRET** – Random string, e.g. `openssl rand -hex 32`

Optional: Facebook, Twitter, Google, TikTok keys for social integrations (see `env.example`).

### 3. Database

Generate Prisma clients (required after clone or before build):

```bash
pnpm run db:generate
```

Push schema to database:

```bash
pnpm run db:push
```

> **Note:** Prisma clients are generated into `generated/` and `apps/*/src/generated/`. Always run `pnpm run db:generate` after cloning or before building.

### 4. Run

Start all services (or run in separate terminals):

```bash
pnpm run dev:auth
pnpm run dev:platform
pnpm run dev:clients
pnpm run dev:social
pnpm run dev:intelligence
pnpm run dev:bff   # or: npx next dev
```

Or use `pnpm run dev` if it starts all workspaces.

Open [http://localhost:3000](http://localhost:3000).

## Main flows

1. **Sign up / Login** – `/auth/signup`, `/auth/login`
2. **Create client** – Dashboard → Create New Client → form + discovery chat
3. **Discovery** – Answer questions; data is saved and used for strategy
4. **Strategy** – After discovery, trigger strategy generation (POST `/api/clients/[id]/strategy`)
5. **Content** – From client Content tab, “Generate content” calls Claude and saves to calendar
6. **Publish** – Schedule content; Social service handles posting via connected platforms
7. **Analytics** – Client → Analytics tab (uses performance metrics when available)

## Integration tests

Run API smoke tests (requires all services + BFF running):

```bash
pnpm run test:api
```

With authenticated tests (login, create client, etc.):

```bash
TEST_USER_EMAIL=admin@example.com TEST_USER_PASSWORD=yourpass pnpm run test:api
```

BFF-only mode (e.g. deployed app):

```bash
./scripts/api-test.sh https://your-app.vercel.app bff-only
```

## Scripts

| Script | Usage |
|--------|-------|
| `scripts/reset-user-password.ts` | `AUTH_DATABASE_URL="postgresql://..." npx tsx apps/auth-service/scripts/reset-user-password.ts <email> <new-password>` |
| `scripts/api-test.sh` | `./scripts/api-test.sh [BFF_URL] [bff-only]` |
| `pnpm run db:generate` | Generate Prisma clients |
| `pnpm run db:push` | Push schema to all microservice DBs (not BFF root — run `pnpm exec prisma db push` for BFF) |
| `pnpm run verify:deploy-urls` | Validate `NEXTAUTH_URL` / `*_SERVICE_URL` when `NODE_ENV=production` |

## Auth migration

The platform uses **NextAuth.js v5** for session management. The BFF proxies requests to backend services with a JWT in the `Authorization` header. If migrating from a different auth setup:

- Backend services expect `Authorization: Bearer <jwt>`.
- JWT payload includes `sub`, `email`, `agencyId`, `agencyRole`, `stakeholderClients` (for client portal).
- Auth service issues JWTs via `/login` and `/internal` routes.

## Deployment

Follow **[`docs/PRODUCTION_RUNBOOK.md`](docs/PRODUCTION_RUNBOOK.md)** for:

- **GitHub Actions:** `ENCRYPTION_KEY` (64 hex: `openssl rand -hex 32`), optional E2E secrets
- **Production:** `NEXTAUTH_URL` and every `*_SERVICE_URL` — **HTTPS**, DNS, origin-only (no path); `NODE_ENV=production pnpm run verify:deploy-urls` after loading env
- **Databases:** create DBs, then `pnpm run db:generate`, **`pnpm exec prisma db push`** (BFF root schema) and **`pnpm run db:push`** (microservices), or migrations per service, **before** traffic

Also: `JWT_SECRET`, `INTERNAL_SERVICE_TOKEN`, and all `*_DATABASE_URL` values must match **[`docs/RAILWAY_VARIABLES_CHECKLIST.md`](docs/RAILWAY_VARIABLES_CHECKLIST.md)**. For multi-instance Social, set **`REDIS_URL`**; optional Upstash on BFF for rate limiting.

## License

Private / MIT as needed.
