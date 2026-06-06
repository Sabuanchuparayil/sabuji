# Sabuji — Features & Functions

This document describes the **current features and functions** of the Sabuji application: a multi-tenant, AI-powered social media management platform for agencies and their clients.

---

## 1. Product Overview

**Sabuji** lets agencies:

- Onboard and manage multiple clients in one place  
- Run an AI-driven discovery and strategy flow per client  
- Generate and manage content (with optional credit controls)  
- Invite agency members and client stakeholders  
- View usage and billing-style breakdowns per client  

**Client stakeholders** can:

- Access a dedicated portal for each assigned client  
- View requirements, social handles, and brand assets  
- (As CLIENT_ADMIN) Manage other stakeholders and invites  

**Platform admins** can:

- Manage agencies (create, credits, plan, suspend)  
- Create agency invite links  
- View audit logs and API provider settings  

---

## 2. User Roles & Access

| Role | Who | Access |
|------|-----|--------|
| **Platform admin** | First signup or assigned; `agencyId === null` | `/admin` — agencies, audit logs, API settings, agency invites |
| **Agency user** | User with an `agencyId` (owner/member) | `/dashboard` — clients, strategy, content, team, usage, settings |
| **Client stakeholder** | User with client-stakeholder membership | `/portal` — only assigned clients; Dashboard, Requirements, Social handles, Brand assets, (optional) Stakeholders |
| **Client admin** | Stakeholder with role `CLIENT_ADMIN` | Same as stakeholder + manage stakeholders and invites for that client |

- **Signup:** Only the first user can sign up (becomes platform admin). All others join via **agency invite** or **client invite**.  
- **Login:** Email/password; session carries `agencyId`, `agencyRole`, `isPlatformAdmin`, and `stakeholderClients` (for portal access).  
- **Data isolation:** All client and agency data is scoped by `agencyId`; platform admin can see all agencies.

---

## 3. Features by Area

### 3.1 Platform Admin (`/admin`)

| Feature | Description |
|--------|-------------|
| **Agency management** | Create agencies (name, slug); list all agencies with user/client counts. |
| **Credits & plan** | Per agency: set credits (numeric), plan (text), and **“Work without credits”** (exempt). Manage via “Manage” on each agency row. |
| **Agency invites** | Create invite links for an agency (with `agencyId`); share link so users can join that agency. |
| **Audit logs** | List admin actions (agency create/update, credit/plan changes, etc.) for compliance and support. |
| **API settings** | List/create/update/delete API provider configs (e.g. AI, email, future integrations). |
| **Access** | Only users with `agencyId === null` and platform admin role can access `/admin`. |

---

### 3.2 Agency Dashboard (`/dashboard`)

| Feature | Description |
|--------|-------------|
| **Clients** | List clients for the agency; create new client (credit check unless agency is exempt). Each client links to a detail view. |
| **Client detail** | Per-client tabs: **Overview**, **Strategy**, **Content**, **Analytics**, **Stakeholders**, **Creatives**. |
| **Onboarding** | New-client flow: form (name, industry, etc.) + **discovery** (e.g. chat/questions). Client creation consumes credits unless exempt. |
| **Discovery** | Answer discovery questions; data is saved and used for strategy generation. |
| **Strategy** | Generate AI marketing strategy per client (credit check; exempt agencies skip). View/regenerate from Strategy tab. |
| **Content** | Generate AI content items (credit check; exempt agencies skip). List and edit content; calendar view. |
| **Creatives** | List and add creatives (name, type, url, fileKey) per client. |
| **Stakeholders** | List stakeholders and pending invites; create client invite; remove stakeholder. |
| **Analytics** | Performance metrics per client (impressions, engagements, conversions, spend) when available. |
| **Team** | List agency users; create agency invites (agency-scoped). |
| **Usage & billing** | Per-client usage breakdown (strategy, content items, campaigns, creatives, connections, stakeholders, etc.) for effort/cost assessment. |
| **Settings** | Profile, agency info, plan, credits (or “Unlimited” when exempt). |

---

### 3.3 Client Portal (`/portal`)

| Feature | Description |
|--------|-------------|
| **Client list** | Stakeholder sees only clients they are assigned to; select a client to enter its portal. |
| **Dashboard** | Per-client overview (dashboard home). |
| **Requirements** | View and edit client requirements (upsert via API). |
| **Social handles** | List, add, update, delete social handles for the client. |
| **Brand & assets** | List, add, update, delete brand assets for the client. |
| **Stakeholders** | (CLIENT_ADMIN only) List stakeholders, create client invite, remove stakeholder. |
| **Invites** | Agency creates client invite; invitee accepts (name, email, password); user is created/verified and added as stakeholder. |

---

### 3.4 Auth & Account

| Feature | Description |
|--------|-------------|
| **Login** | `/auth/login` — email/password; BFF calls Auth service, sets JWT cookie, returns user. |
| **Signup** | `/auth/signup` — only first user can sign up (becomes platform admin). |
| **Session** | `/api/auth/session` — current session from JWT (decoded in BFF). |
| **Forgot password** | Request password reset email (token-based). |
| **Reset password** | Reset password with token (from email link). |
| **Profile** | GET/PATCH profile (e.g. name; password change when implemented). |
| **Agency invite accept** | User follows agency invite link; accepts with name/email/password; joins agency. |
| **Client invite accept** | User follows client invite link; accepts with name/email/password; becomes stakeholder for that client. |

---

### 3.5 Credits & Billing (Current Behavior)

| Item | Description |
|------|-------------|
| **Restrictions** | Create client, generate strategy, and generate content **require credits** (configurable) unless the agency is **credit exempt**. |
| **Exempt agencies** | “Work without credits” set by platform admin; no credit checks. |
| **Admin controls** | Platform admin sets credits (numeric), plan (text), and exempt flag per agency. |
| **Usage view** | Agency sees usage breakdown per client (strategy, content, campaigns, creatives, etc.). |
| **Deduction** | Credit deduction on successful create client / generate strategy / generate content is implemented (internal credits/deduct); 402 handling in UI can show message and link to plan/contact. |

---

## 4. Main User Flows

1. **Landing**  
   `/` — Marketing-style landing; links to Agency Login, Sign up, Client Portal.

2. **Sign up / Login**  
   `/auth/signup`, `/auth/login` — First user signs up (platform admin); others use login or accept an invite.

3. **Create client**  
   Dashboard → Create New Client → form + discovery (onboarding flow). Credits checked unless exempt.

4. **Discovery**  
   During onboarding (or later): answer questions; data saved and used for strategy.

5. **Strategy**  
   From client detail → Strategy tab: trigger generation (POST strategy) with discovery data; view/regenerate.

6. **Content**  
   From client detail → Content tab: “Generate content” (AI); list and edit; calendar view.

7. **Client portal**  
   Stakeholder logs in → Portal → choose client → Dashboard, Requirements, Social handles, Brand assets, (if CLIENT_ADMIN) Stakeholders.

8. **Agency invite**  
   Admin or agency creates agency invite link → user opens link → accept with name/email/password → joins agency.

9. **Client invite**  
   Agency (or CLIENT_ADMIN) creates client invite → invitee opens link → accept → becomes stakeholder for that client.

---

## 5. Application Structure (Routes)

### 5.1 Public / Auth

| Path | Purpose |
|------|--------|
| `/` | Landing page |
| `/auth/login` | Login |
| `/auth/signup` | Sign up (first user only) |
| `/auth/forgot-password` | Forgot password |
| `/auth/reset-password` | Reset password (with token) |
| `/auth/accept-invite?token=...` | Accept client invite |
| `/auth/accept-agency-invite?token=...` | Accept agency invite |

### 5.2 Platform Admin

| Path | Purpose |
|------|--------|
| `/admin` | Admin home (agencies list) |
| `/admin/audit-logs` | Audit logs |
| `/admin/api-settings` | API provider configs |

### 5.3 Agency Dashboard

| Path | Purpose |
|------|--------|
| `/dashboard` | Dashboard home |
| `/dashboard/clients` | Client list |
| `/dashboard/[clientId]` | Client detail (tabs: Overview, Strategy, Content, Analytics, Stakeholders, Creatives) |
| `/dashboard/[clientId]/analytics` | Client analytics (dedicated page) |
| `/dashboard/team` | Agency team & invites |
| `/dashboard/usage` | Usage & billing |
| `/dashboard/settings` | Agency/user settings |
| `/onboarding/new-client` | New client onboarding (form + discovery) |

### 5.4 Client Portal

| Path | Purpose |
|------|--------|
| `/portal` | Portal home (list of assigned clients) |
| `/portal/[clientId]` | Client dashboard |
| `/portal/[clientId]/requirements` | Requirements |
| `/portal/[clientId]/social-handles` | Social handles |
| `/portal/[clientId]/brand-assets` | Brand & assets |
| `/portal/[clientId]/stakeholders` | Stakeholders (CLIENT_ADMIN) |

---

## 6. Architecture Overview

- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, React, Recharts (analytics).  
- **BFF:** Next.js API routes at `/api/*`; handles login/session, proxies other requests to backend services with JWT.  
- **Backend:** Three Node/Express services, each with its own PostgreSQL database:

| Service | Port (typical) | Database | Responsibility |
|---------|----------------|----------|----------------|
| **Auth** | 4001 | Auth DB | Users, password reset, profile, agency/users, internal create-user / ensure-user / batch users |
| **Platform** | 4002 | Platform DB | Agencies, credits, audit logs, API config, agency invites; internal credits/check, credits/deduct, suspended |
| **Clients** | 4003 | Clients DB | Clients, strategy, content, creatives, stakeholders, discovery, metrics, portal (requirements, social-handles, brand-assets), invites |

- **Auth:** NextAuth-compatible session; JWT issued by Auth service; BFF sets cookie and exposes session.  
- **AI:** Strategy and content generation use AI (e.g. Claude); API keys and provider config can be managed via Admin API settings.

For **API details**, see [API_ENDPOINTS.md](./API_ENDPOINTS.md).  
For **database layout**, see [MULTIPLE_DATABASES.md](./MULTIPLE_DATABASES.md).  
For **gaps and requirements**, see [BUSINESS_ANALYSIS.md](./BUSINESS_ANALYSIS.md).

---

## 7. Quick Reference

| What | Where |
|------|--------|
| API reference | [docs/API_ENDPOINTS.md](./API_ENDPOINTS.md) |
| Three databases | [docs/MULTIPLE_DATABASES.md](./MULTIPLE_DATABASES.md) |
| Business analysis & gaps | [docs/BUSINESS_ANALYSIS.md](./BUSINESS_ANALYSIS.md) |
| Microservices migration | [docs/MICROSERVICES_MIGRATION_GUIDE.md](./MICROSERVICES_MIGRATION_GUIDE.md) |
| Setup & run | [README.md](../README.md) |

---

## 8. Repository layout (2026)

The **Next.js BFF** (browser-facing API routes, auth session, and React UI) lives at the repository root under `src/`, not under `apps/web`. Microservices run under `apps/`:

| Service | Port (local) | Role |
|---------|----------------|------|
| `auth-service` | 4001 | Users, JWT, token denylist |
| `platform-service` | 4002 | Agencies, billing, plan limits, admin |
| `clients-service` | 4003 | Clients, strategy, content, Pulse leads |
| `social-service` | 4004 | OAuth connections, publish, growth |
| `intelligence-service` | 4005 | Trends, competitive intel |

Shared utilities: `packages/shared`, types in `packages/types`, regional data in `packages/regional-data`.

Plan limits (`maxTeamMembers`, `maxPlatformConnections`, `maxCampaigns`, etc.) are enforced at the service layer via atomic credit reserve and internal plan-limit checks.

---

*This document reflects the current application features and functions. Update it when adding or changing product capabilities.*
