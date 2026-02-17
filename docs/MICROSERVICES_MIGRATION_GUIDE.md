# Sabuji — Microservices Migration Guide

This document describes how to evolve the current **Next.js monolith** (Sabuji) into a **microservices architecture**, including service boundaries, data strategy, and a phased migration plan.

---

## 1. Current Architecture (Summary)

| Aspect | Current state |
|--------|----------------|
| **App** | Single Next.js 14 app (App Router) |
| **Database** | One PostgreSQL database, single Prisma schema |
| **API** | Next.js API routes under `/api/*` (auth, admin, agency, clients, portal, invites) |
| **Auth** | NextAuth (Credentials) with session; tenant context from `agencyId` / `agencyRole` |
| **Shared logic** | `lib/`: db, auth, tenant, rbac, ai (contentGenerator), email, rateLimit, audit, etc. |

**Domains in the monolith:**

- **Auth** — signup, login, session, forgot/reset password, profile
- **Platform Admin** — agencies CRUD, credits/plan, audit logs, API settings
- **Agency** — agency me, users, invites, usage
- **Clients** — clients CRUD, discovery, strategy, content, creatives, stakeholders, metrics
- **Client Portal** — stakeholders, brand-assets, social-handles, requirements (client-facing)
- **Invites** — client invites (token lookup, accept)

---

## 2. Target: Microservices Boundaries

Split by **business capability** and **ownership**, keeping services cohesive and minimizing cross-service calls for hot paths.

| Service | Responsibility | Key data (owned) | API surface |
|---------|----------------|------------------|-------------|
| **Auth** | Identity, login, session, password reset, profile, JWT issuance | User (id, email, name, password hash), AgencyInvite (for context) | POST /login, /signup, /refresh, /forgot-password, /reset-password, GET/PATCH /profile |
| **Platform Admin** | Agencies, credits, plans, audit, API config | Agency, AdminAuditLog, ApiProviderConfig | CRUD agencies, PATCH credits/plan, GET/POST audit-logs, API settings |
| **Agency** | Agency-scoped users, invites, usage aggregation | AgencyInvite, usage views (or read from Clients/Billing) | GET /me, /users, /invites, POST invites, GET /usage |
| **Clients** | Clients, strategy, content, creatives, discovery, stakeholders, metrics | Client, MarketingStrategy, ContentItem, Creative, ClientStakeholder, ClientInvite, Campaign, PerformanceMetric, etc. | Full CRUD clients, strategy, content, creatives, stakeholders, metrics |
| **Portal** | Client portal (stakeholders, brand-assets, social-handles, requirements) | Can be part of **Clients** or a thin **BFF** that calls Clients | Same resources as clients but with portal RBAC |
| **Billing / Credits** (optional) | Credit checks, deduction, packages, low-credit warnings | Credits balance (or in Agency DB); events for deduction | GET/POST credits, deduct (internal), webhooks |

**Recommendation:** Start with **4–5 services** to limit operational cost:

1. **Auth** — identity and session/JWT
2. **Platform** — admin + agencies + credits (keep Agency + Admin in one service initially)
3. **Clients** — all client-related data and operations (including portal resources)
4. **Gateway / BFF** — Next.js front-end + API gateway that routes to the above and handles tenant context

Optionally split **Billing** later when credit packages and Stripe are added.

---

## 3. Data Strategy

### 3.1 Database per service (implemented — see docs/MULTIPLE_DATABASES.md)

- Each service owns its database (or schema). No service accesses another service’s DB.
- **Auth DB:** User, PasswordResetToken; optionally minimal Agency/User link for “which agency” at login.
- **Platform DB:** Agency, AdminAuditLog, ApiProviderConfig (and credits live here if Billing is merged).
- **Clients DB:** Client, MarketingStrategy, ContentItem, Creative, ClientStakeholder, ClientInvite, Campaign, PerformanceMetric, PlatformConnection, etc.

### 3.2 Shared DB first (pragmatic migration)

- Keep **one PostgreSQL** instance but **separate schemas** (e.g. `auth`, `platform`, `clients`) and one Prisma schema per service (or multi-schema in one repo).
- Each service’s code only connects to its schema. This avoids cross-DB joins and prepares for a future physical split.
- **Benefit:** Single DB to backup and migrate; simpler initially. **Later:** Move schemas to separate DBs when needed.

### 3.3 Duplication and events

- **User id / Agency id** are shared identifiers; no need to duplicate full User in Clients service—only `userId`, `agencyId` for FK and tenant checks.
- For “current user” name/email in UI, either:
  - Call Auth service from BFF, or
  - Publish **User.Updated** events from Auth and let other services keep a minimal read-only copy (e.g. `user_display` table with id, name, email).
- **Credits:** Platform service owns credits. Clients service does **not** deduct directly; it calls Platform “reserve/deduct” API or emits “ContentGenerated” and Platform consumes it (event-driven deduction).

---

## 4. API Gateway / BFF

- **Next.js app** remains the front-end. It can act as **BFF (Backend for Frontend)** and **API Gateway**.
- All browser requests go to Next.js. Next.js then:
  - Calls **Auth** for login/signup/session/refresh and validates JWT on each request.
  - Proxies **admin** and **agency** calls to **Platform** service.
  - Proxies **clients**, **portal**, **invites** to **Clients** service.
- Alternative: Use a standalone API Gateway (Kong, AWS API Gateway, etc.) in front of services; Next.js only talks to the gateway. Start with BFF-in-Next for simplicity.

**Routing example (BFF):**

- `POST /api/auth/*` → Auth service
- `GET/POST /api/admin/*` → Platform service
- `GET/POST /api/agency/*` → Platform service (or Agency service if split)
- `GET/POST /api/clients/*`, `/api/portal/*`, `/api/invites/*` → Clients service

**Tenant context:** BFF obtains `userId`, `agencyId`, `agencyRole`, `isPlatformAdmin` from the Auth service (JWT or session lookup) and passes them as headers (e.g. `X-User-Id`, `X-Agency-Id`, `X-Agency-Role`) to downstream services. Downstream services **never** trust client-supplied tenant ids for authorization; they validate using these headers and their own data.

---

## 5. Authentication in a Distributed System

- **Option A (recommended): JWT**
  - Auth service issues **JWT** after login (short-lived access + optional refresh token).
  - BFF and every service validate JWT (signature + expiry). Claims: `sub` (userId), `agencyId`, `agencyRole`, `isPlatformAdmin`, `email`.
  - No server-side session store for access tokens; refresh can be stored in Auth DB or Redis.
- **Option B: Central session store**
  - Auth service stores session in **Redis**. BFF sends session id cookie; BFF or gateway resolves session and passes user/tenant to services. Services do not need to understand cookies.

**Stakeholder (client portal):** Keep `stakeholderClients` in JWT or resolve in Auth/BFF and pass as header or in JWT so Clients service can enforce portal RBAC.

---

## 6. Inter-Service Communication

- **Sync (REST/gRPC):** BFF → Auth, BFF → Platform, BFF → Clients. Use for request/response flows.
- **Async (events):** Use when you need to decouple and avoid blocking:
  - **Auth** → “User.Created”, “User.Updated” (optional; for user display copies).
  - **Platform** → “Agency.Updated”, “Credits.Deducted” (for analytics/audit).
  - **Clients** → “Client.Created”, “Content.Generated”, “Strategy.Generated” so **Platform/Billing** can deduct credits (or reserve) without Clients calling Platform synchronously.

**Event bus:** Redis Streams, RabbitMQ, or AWS SQS/SNS. Start with Redis or a single queue to keep ops simple.

---

## 7. Phased Migration Plan

### Phase 1: Prepare the monolith (no new services yet)

1. **Modularize by domain** in the monolith:
   - Group API routes and lib code by service (e.g. `src/services/auth/`, `src/services/platform/`, `src/services/clients/`).
   - Introduce clear boundaries: e.g. “clients” code must not import “auth” DB access directly; use a small internal API or shared types only.
2. **Introduce an internal “service adapter” layer:** e.g. `getTenantContext()` calls a function that could later be replaced by “call Auth API”. Same for `checkAgencyCredits` → later “call Platform API”.
3. **Document all cross-domain calls** (auth used by clients, credits used by clients, etc.) so you know what will become inter-service calls.

### Phase 2: Extract Auth service

1. New **Auth** service (Node/Express, Fastify, or NestJS): signup, login, JWT issue, refresh, forgot-password, reset-password, profile.
2. Auth DB: User, PasswordResetToken (and minimal Agency link if needed for login).
3. Next.js becomes BFF: replace NextAuth credentials with “call Auth service”; set JWT in cookie or return to client.
4. All other routes in Next.js still use monolith DB; BFF validates JWT and passes tenant to existing handlers.

### Phase 3: Extract Platform service

1. New **Platform** service: agencies CRUD, credits/plan, audit logs, API settings.
2. Platform DB: Agency, AdminAuditLog, ApiProviderConfig.
3. BFF proxies `/api/admin/*`, `/api/agency/*` to Platform. Platform exposes REST; BFF forwards JWT or user/agency headers.
4. **Credit check:** Clients (still in monolith) call Platform HTTP API for “check credits” and “deduct” instead of using shared DB. Or emit “Content.Generated” and let Platform deduct asynchronously.

### Phase 4: Extract Clients service

1. New **Clients** service: all client, strategy, content, creatives, stakeholders, invites, metrics, portal resources.
2. Clients DB: all Client-related tables (split from current Prisma schema).
3. BFF proxies `/api/clients/*`, `/api/portal/*`, `/api/invites/*` to Clients.
4. Clients service validates tenant via headers (X-Agency-Id, X-User-Id) and enforces RBAC; it never talks to Auth/Platform DBs, only to their APIs if needed (e.g. “validate invite token” might still call Auth or Platform).

### Phase 5: Optional splits and event-driven flows

1. **Billing service:** Move credit deduction and packages to a dedicated service; consume “Strategy.Generated”, “Content.Generated”, “Client.Created” events.
2. **Portal BFF:** If portal has very different UX, consider a small Portal BFF that only talks to Auth + Clients.
3. **Async credit deduction:** Clients service publishes events; Billing subscribes and deducts credits, then publishes “Credits.Deducted” for UI/audit.

---

## 8. Repository and Codebase Layout

**Option A — Monorepo (recommended at first):**

- Single repo; each service in a folder: `apps/auth`, `apps/platform`, `apps/clients`, `apps/web` (Next.js BFF).
- Shared: `packages/types` (TS types, JWT payload), `packages/events` (event schemas).
- Each app has its own `package.json`, Prisma schema (pointing to its DB or schema), and deployable artifact.

**Option B — Multi-repo:**

- One repo per service. Share types via npm package or git submodule. More isolation, more overhead for cross-change.

**Suggested monorepo structure:**

```
/
├── apps/
│   ├── web/                 # Next.js BFF + UI
│   ├── auth-service/        # Auth API (Node)
│   ├── platform-service/    # Platform/Admin + Agency API
│   └── clients-service/     # Clients + Portal API
├── packages/
│   ├── types/               # Shared TypeScript types, JWT shape
│   ├── events/              # Event payload types (optional)
│   └── prisma-auth/         # Prisma schema + client for Auth (optional)
├── package.json             # Workspace root (pnpm/npm/yarn workspaces)
└── docs/
```

---

## 9. Key Technical Decisions

| Decision | Recommendation |
|----------|----------------|
| **API style** | REST for BFF ↔ services; keep Next.js API routes as proxy layer. |
| **Auth** | JWT issued by Auth service; BFF and services validate JWT. |
| **Tenant context** | Carried in JWT or in headers set by BFF (from JWT); never from client. |
| **Credits** | Owned by Platform (or Billing); Clients calls API or emits events for deduction. |
| **Database** | Start with one DB, separate schemas per service; move to DB-per-service when needed. |
| **Events** | Introduce when you add async credit deduction or user-display copies; Redis or queue. |
| **Deployment** | Per-service containers (e.g. Docker); one container per app in `apps/`. |

---

## 10. What to Avoid

- **Big bang rewrite:** Migrate one service at a time; keep the rest in the monolith until extracted.
- **Distributed transactions:** Use events and eventual consistency for cross-service flows (e.g. credits).
- **Services calling each other in a chain for one request:** Prefer BFF calling each service in parallel or in one hop.
- **Leaking tenant checks:** Every service must enforce tenant (agencyId) and roles from trusted context (JWT/headers), not from request body or query params.

---

## 11. Next Steps (Concrete)

1. **Create `docs/MICROSERVICES_MIGRATION_GUIDE.md`** (this file) and keep it updated.
2. **Phase 1:** In the current repo, create `src/services/auth`, `src/services/platform`, `src/services/clients` and move route handlers + lib code into these modules; introduce adapters for `getTenantContext` and `checkAgencyCredits` so they can be swapped for HTTP later.
3. **Phase 2:** Add `apps/auth-service` in a monorepo, implement login/signup/JWT and a small Auth DB; switch Next.js to use Auth service for login and validate JWT in middleware; leave all other APIs still hitting the monolith DB.
4. **Phase 3–4:** Extract Platform and Clients similarly, with BFF proxying and tenant headers.
5. **Phase 5:** Add events and optional Billing service when credit automation and packages are required.

This gives you a clear path from the current Sabuji monolith to a microservices architecture without a single large cutover.
