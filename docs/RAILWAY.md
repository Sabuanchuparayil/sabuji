# Deploying to Railway

This repo is a **monorepo** with one BFF (Next.js) and four backend services. Railway does **not** create multiple services from one GitHub repo automatically. You create **one Railway service per app** and point each to this repo with the right settings.

**Project created via CLI:** Run `railway init -n sabuji-platform` then `railway add -s <name>` for each of: `bff`, `auth-service`, `platform-service`, `clients-service`, `social-service`.

**Connect GitHub (dashboard only):** The Railway CLI cannot connect a service to a GitHub repo. In the dashboard, for each service open **Settings → Source → Connect Repo** and select your repo (e.g. `Sabuanchuparayil/sabuji`). Connect the same repo and branch for all five services.

**Configure root directories:** Run from the **repo root** (the `Sabuji` project folder), not from your home directory:
```bash
cd /path/to/Sabuji
railway link
# Create an account token at https://railway.com/account/tokens, then:
RAILWAY_API_TOKEN=your_token ./scripts/railway-configure-roots.sh
```
This sets root directory to repo root for **bff** and to `apps/auth-service`, `apps/platform-service`, etc. for the backends.

## Services (5 app + 2 data)

| Service        | What to run              | Root / build              | Port (internal) |
|----------------|--------------------------|---------------------------|------------------|
| **BFF**        | Next.js (front + API)    | repo root                 | 3000             |
| **auth**       | Node (Express)           | `apps/auth-service`       | 4001             |
| **platform**   | Node (Express)           | `apps/platform-service`   | 4002             |
| **clients**    | Node (Express)           | `apps/clients-service`    | 4003             |
| **social**     | Node (Express)           | `apps/social-service`     | 4004             |
| **Postgres**   | Database                 | *(added via `railway add --database postgres`)* | — |
| **Redis**      | Cache / queues           | *(added via `railway add --database redis`)*    | — |

Use Railway’s **Variables** to reference the Postgres and Redis connection strings in your app services (e.g. link `DATABASE_URL` from Postgres, or create multiple DBs in one Postgres and set `AUTH_DATABASE_URL`, `PLATFORM_DATABASE_URL`, etc. from the same service).

## Steps (after connecting GitHub)

1. **Create a new project** in Railway, then **add 5 services** from the same GitHub repo (or use “Clone” to duplicate and change settings).

2. **For each service**
   - **Connect** the same GitHub repo and branch.
   - **Root directory** (if supported): set to repo root for BFF, or `apps/auth-service`, `apps/platform-service`, etc. for backends.
   - **Build command**: BFF: `npm install && npm run build` (from root; Next.js). Backends: `npm install` (from repo root so workspaces install) and ensure the start command runs from the app folder or use `npm run dev:auth` etc. from root.
   - **Start command**:  
     - BFF: `npm run dev:bff` or `npx next start` (from root).  
     - Auth: `npm run dev:auth` or `npx tsx src/index.ts` from `apps/auth-service`.  
     - Same idea for platform, clients, social (each from its `apps/*` directory or via root `npm run dev:platform` etc.).
   - **Variables**: add all env vars from `.env.example` for that service (see below). Use Railway’s **public URL** for the BFF (custom domain e.g. `https://www.sabujipro.com`, or `https://your-app.up.railway.app` until DNS is ready) and each backend’s **Railway-generated URL** for `AUTH_SERVICE_URL`, `PLATFORM_SERVICE_URL`, etc. on the BFF and between services.

3. **Databases**  
   Create PostgreSQL (and Redis if you use it) in Railway. One database per backend (sabuji_auth, sabuji_platform, sabuji_clients, sabuji_social) or one Postgres with multiple databases. Set `AUTH_DATABASE_URL`, `PLATFORM_DATABASE_URL`, etc. from Railway’s connection strings.

4. **Env vars per service**
   - **BFF**: `NEXTAUTH_URL` = your BFF public URL, `NEXTAUTH_SECRET`, `JWT_SECRET`, `AUTH_SERVICE_URL`, `PLATFORM_SERVICE_URL`, `CLIENTS_SERVICE_URL`, `SOCIAL_SERVICE_URL` (use each backend’s Railway URL).
   - **Auth**: `AUTH_DATABASE_URL`, `JWT_SECRET`, `PORT=4001`, `PLATFORM_SERVICE_URL`, `CLIENTS_SERVICE_URL`, `BASE_URL` (BFF URL), `INTERNAL_SERVICE_TOKEN`.
   - **Platform / Clients / Social**: same pattern — their DB URL, `JWT_SECRET`, `PORT`, other service URLs, `INTERNAL_SERVICE_TOKEN`, and any keys (e.g. `CLAUDE_API_KEY`, `ENCRYPTION_KEY`).

5. **After first deploy**  
   Run migrations or `npx prisma db push` for each backend (e.g. via Railway’s shell or a one-off job), then open the BFF URL and test login.

## Config in repo

- **Root `railway.json`**: Used when the BFF service is deployed from repo root (build + start for Next.js). For the four backends, set **Root Directory** in the dashboard to each app (e.g. `apps/auth-service`) and set build/start there.

## Set variables via CLI

**First deploy:** Add minimal vars in dashboard for build to succeed:

```bash
railway variable set -s bff NEXTAUTH_SECRET=$(openssl rand -hex 32) JWT_SECRET=$(openssl rand -hex 32)
```

**After first deploy:** Get service URLs from Railway dashboard, then run:

```bash
cd /path/to/Sabuji
railway link
BFF_URL=https://xxx.up.railway.app AUTH_URL=... PLATFORM_URL=... CLIENTS_URL=... SOCIAL_URL=... ./scripts/railway-set-variables.sh
```

This sets `JWT_SECRET`, `NEXTAUTH_SECRET`, `INTERNAL_SERVICE_TOKEN`, `ENCRYPTION_KEY`/`SALT`, and service URLs. You must still add in the dashboard:

- **Database URLs**: Add Postgres, then in each service reference `${{Postgres.DATABASE_URL}}` (or create separate DBs: `AUTH_DATABASE_URL`, `PLATFORM_DATABASE_URL`, etc.)
- **CLAUDE_API_KEY**: For clients and social services
- **RESEND_API_KEY**: For auth, platform, clients (emails)
- **REDIS_URL**: For social service (if using Redis)

## Note

Railway will **not** “generate all services automatically” from the repo. You must create each of the 5 services, set root directory / build / start commands, and env vars as above. Use `.env.example` as the checklist for each service.
