# Deploying to Railway

This repo is a **monorepo** with one BFF (Next.js) and four backend services. Railway does **not** create multiple services from one GitHub repo automatically. You create **one Railway service per app** and point each to this repo with the right settings.

## Services to create (5 total)

| Service        | What to run              | Root / build              | Port (internal) |
|----------------|--------------------------|---------------------------|------------------|
| **BFF**        | Next.js (front + API)    | repo root                 | 3000             |
| **auth**       | Node (Express)           | `apps/auth-service`       | 4001             |
| **platform**   | Node (Express)           | `apps/platform-service`   | 4002             |
| **clients**    | Node (Express)           | `apps/clients-service`    | 4003             |
| **social**     | Node (Express)           | `apps/social-service`     | 4004             |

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
   - **Variables**: add all env vars from `.env.example` for that service (see below). Use Railway’s **public URL** for the BFF (e.g. `https://your-app.up.railway.app`) and each backend’s **Railway-generated URL** for `AUTH_SERVICE_URL`, `PLATFORM_SERVICE_URL`, etc. on the BFF and between services.

3. **Databases**  
   Create PostgreSQL (and Redis if you use it) in Railway. One database per backend (sabuji_auth, sabuji_platform, sabuji_clients, sabuji_social) or one Postgres with multiple databases. Set `AUTH_DATABASE_URL`, `PLATFORM_DATABASE_URL`, etc. from Railway’s connection strings.

4. **Env vars per service**
   - **BFF**: `NEXTAUTH_URL` = your BFF public URL, `NEXTAUTH_SECRET`, `JWT_SECRET`, `AUTH_SERVICE_URL`, `PLATFORM_SERVICE_URL`, `CLIENTS_SERVICE_URL`, `SOCIAL_SERVICE_URL` (use each backend’s Railway URL).
   - **Auth**: `AUTH_DATABASE_URL`, `JWT_SECRET`, `PORT=4001`, `PLATFORM_SERVICE_URL`, `CLIENTS_SERVICE_URL`, `BASE_URL` (BFF URL), `INTERNAL_SERVICE_TOKEN`.
   - **Platform / Clients / Social**: same pattern — their DB URL, `JWT_SECRET`, `PORT`, other service URLs, `INTERNAL_SERVICE_TOKEN`, and any keys (e.g. `CLAUDE_API_KEY`, `ENCRYPTION_KEY`).

5. **After first deploy**  
   Run migrations or `npx prisma db push` for each backend (e.g. via Railway’s shell or a one-off job), then open the BFF URL and test login.

## Note

Railway will **not** “generate all services automatically” from the repo. You must create each of the 5 services, set root directory / build / start commands, and env vars as above. Use `.env.example` as the checklist for each service.
