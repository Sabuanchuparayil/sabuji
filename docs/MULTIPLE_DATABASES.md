# Multiple Databases (Microservices)

The application is split into **three services**, each with its **own PostgreSQL database**.

## Database layout

| Service        | Env var              | Purpose                                      |
|----------------|----------------------|----------------------------------------------|
| **Auth**       | `AUTH_DATABASE_URL`  | Users, password reset tokens, user insights  |
| **Platform**   | `PLATFORM_DATABASE_URL` | Agencies, credits, audit logs, API config, agency invites |
| **Clients**    | `CLIENTS_DATABASE_URL`  | Clients, strategy, content, creatives, stakeholders, metrics, portal data |

## Creating the three databases

1. **Same server, three databases (recommended for dev):**

   ```bash
   createdb sabuji_auth
   createdb sabuji_platform
   createdb sabuji_clients
   ```

2. **Set env for each service:**

   - In `apps/auth-service`: `AUTH_DATABASE_URL=postgresql://user:pass@localhost:5432/sabuji_auth`
   - In `apps/platform-service`: `PLATFORM_DATABASE_URL=postgresql://user:pass@localhost:5432/sabuji_platform`
   - In `apps/clients-service`: `CLIENTS_DATABASE_URL=postgresql://user:pass@localhost:5432/sabuji_clients`

3. **Run migrations (from repo root):**

   ```bash
   npm run db:push:auth
   npm run db:push:platform
   npm run db:push:clients
   ```

   Or from each app:

   ```bash
   cd apps/auth-service && npx prisma db push
   cd apps/platform-service && npx prisma db push
   cd apps/clients-service && npx prisma db push
   ```

## Migrating from a single monolith DB

If you currently have one database with the original Prisma schema:

1. Create the three new databases as above.
2. Use a one-time migration script (or manual steps) to:
   - Copy `User`, `PasswordResetToken`, `Insight` → **Auth** DB.
   - Copy `Agency`, `AdminAuditLog`, `ApiProviderConfig`, `AgencyInvite` → **Platform** DB.
   - Copy all Client-related tables → **Clients** DB.
3. Point each service at its new DB and run the app.

Example (psql) for copying agencies to the new platform DB:

```bash
pg_dump -t "Agency" -t "AdminAuditLog" -t "ApiProviderConfig" -t "AgencyInvite" $DATABASE_URL | psql $PLATFORM_DATABASE_URL
```

(Repeat for Auth and Clients tables.)

## BFF (Next.js) and services

The Next.js app at the repo root acts as the **BFF**. It can run in two modes:

1. **Monolith (default):** Uses a single `DATABASE_URL` and Prisma schema in `prisma/schema.prisma`. No service URLs set.
2. **Microservices:** Set `AUTH_SERVICE_URL`, `PLATFORM_SERVICE_URL`, `CLIENTS_SERVICE_URL`. The BFF proxies API calls to these services and uses JWT (cookie `sabuji_token`) for auth.

For microservices, also set `JWT_SECRET` (same value as in Auth service) so the BFF can decode the JWT for session/tenant context.

## .env.example (microservices)

See `.env.example` in the repo root for a full list of variables for the BFF and for each service.

## Running the app with microservices

1. **Create the three databases** and set `AUTH_DATABASE_URL`, `PLATFORM_DATABASE_URL`, `CLIENTS_DATABASE_URL` for each service.
2. **Run migrations:** from each service dir run `npx prisma db push` (or `db:migrate`).
3. **Start the three services:**
   - `npm run dev:auth` (port 4001)
   - `npm run dev:platform` (port 4002)
   - `npm run dev:clients` (port 4003)
4. **Start the BFF:** `npm run dev` (Next.js on 3000). Set `AUTH_SERVICE_URL`, `PLATFORM_SERVICE_URL`, `CLIENTS_SERVICE_URL`, and `JWT_SECRET` in `.env`.
5. **Auth flow:** Use `POST /api/auth/login` (email/password) to sign in; the BFF sets a JWT cookie and proxies other auth to the Auth service. Use `GET /api/auth/session` for the current session (from JWT).
6. **Proxied routes:** `/api/auth/*` (except login/session) → Auth; `/api/admin/*`, `/api/agency/*` → Platform; `/api/clients/*`, `/api/portal/*`, `/api/invites/*` → Clients.

**Creatives upload:** The Clients service accepts JSON `{ name, type, url, fileKey, uploadedBy }`. For file uploads, the BFF can add a route that accepts `multipart/formData`, saves the file to `public/uploads`, then `POST`s that JSON to the Clients service.
