# API Endpoints Reference

All client requests go to the **BFF** (Next.js) at `/api/*`. The BFF proxies to the appropriate service with the JWT cookie as `Authorization: Bearer <token>` (except where noted).

---

## BFF-only (no proxy)

| Method | BFF path | Description |
|--------|----------|-------------|
| POST | /api/auth/login | Login; BFF calls Auth, sets JWT cookie, returns user |
| GET | /api/auth/session | Current session from JWT cookie (decoded in BFF) |

---

## Auth service (AUTH_SERVICE_URL, port 4001)

| Method | BFF path | Service path | Description |
|--------|----------|--------------|-------------|
| POST | /api/auth/signup | POST /signup | First-user signup (platform admin) |
| POST | /api/auth/refresh | POST /refresh | Refresh JWT (e.g. new stakeholder memberships) |
| POST | /api/auth/forgot-password | POST /forgot-password | Request password reset email |
| POST | /api/auth/reset-password | POST /reset-password | Reset password with token |
| GET | /api/auth/me | GET /me | Current user profile (requires JWT) |
| PATCH | /api/auth/profile | PATCH /profile | Update name / password (requires JWT) |

**Internal (called by other services or BFF):**

| Method | Service path | Description |
|--------|--------------|-------------|
| GET | /agency/users | List users for current agency (JWT). Used via Platform proxy. |
| POST | /internal/create-user | Create user with agency (Platform invite accept) |
| POST | /internal/ensure-user | Create or verify user (Clients invite accept) |
| GET | /internal/users?ids=id1,id2 | Batch resolve user id → { id, email, name } |

---

## Platform service (PLATFORM_SERVICE_URL, port 4002)

### Admin (platform admin only, JWT required)

| Method | BFF path | Service path | Description |
|--------|----------|--------------|-------------|
| GET | /api/admin/plans | GET /admin/plans | List plan limit templates |
| POST | /api/admin/plans | POST /admin/plans | Create plan template |
| PATCH | /api/admin/plans/:id | PATCH /admin/plans/:id | Update plan template |
| DELETE | /api/admin/plans/:id | DELETE /admin/plans/:id | Delete plan template |
| GET | /api/admin/agencies/:agencyId/plan-override | GET /admin/agencies/:agencyId/plan-override | Get agency plan override |
| PUT | /api/admin/agencies/:agencyId/plan-override | PUT /admin/agencies/:agencyId/plan-override | Set or clear agency plan override |
| GET | /api/admin/agencies | GET /admin/agencies | List agencies |
| POST | /api/admin/agencies | POST /admin/agencies | Create agency |
| GET | /api/admin/agencies/:agencyId | GET /admin/agencies/:agencyId | Get agency |
| PATCH | /api/admin/agencies/:agencyId | PATCH /admin/agencies/:agencyId | Update agency (credits, plan, suspended, etc.) |
| GET | /api/admin/audit-logs | GET /admin/audit-logs | List audit logs |
| GET | /api/admin/api-settings | GET /admin/api-settings | List API provider configs |
| POST | /api/admin/api-settings | POST /admin/api-settings | Create API provider config |
| PATCH | /api/admin/api-settings | PATCH /admin/api-settings | Update API provider config |
| DELETE | /api/admin/api-settings?id=... | DELETE /admin/api-settings?id=... | Delete API provider config |

### Agency (agency or platform admin, JWT required)

| Method | BFF path | Service path | Description |
|--------|----------|--------------|-------------|
| GET | /api/agency/me | GET /agency/me | Agency info (BFF may merge with user from session) |
| GET | /api/agency/usage | GET /agency/usage | Agency credits + usage by client (calls Clients internal) |
| GET | /api/agency/users | GET /agency/users | List agency users (Platform forwards to Auth) |
| GET | /api/agency/invites | GET /agency/invites | List pending agency invites |
| POST | /api/agency/invites | POST /agency/invites | Create agency invite |
| GET | /api/agency/invites/:token | GET /agency/invites/:token | Get invite details (for accept page) |
| POST | /api/agency/invites/:token/accept | POST /agency/invites/:token/accept | Accept invite (creates user via Auth, marks invite used) |

**Internal (called by other services):**

| Method | Service path | Description |
|--------|--------------|-------------|
| GET | /internal/agency/:id/suspended | Check if agency is suspended (Auth at login) |
| GET | /internal/agency/:agencyId/plan-limits | Returns { maxClients, maxContentPerMonth } for plan |
| POST | /internal/credits/check | Body: { agencyId, required }; check credits |
| POST | /internal/credits/deduct | Body: { agencyId, amount }; deduct credits |

---

## Clients service (CLIENTS_SERVICE_URL, port 4003)

### Clients (agency or portal stakeholder, JWT required)

| Method | BFF path | Service path | Description |
|--------|----------|--------------|-------------|
| GET | /api/clients | GET /clients | List clients for tenant |
| POST | /api/clients | POST /clients | Create client (credit check + deduct) |
| GET | /api/clients/:clientId | GET /clients/:clientId | Get client |
| PATCH | /api/clients/:clientId | PATCH /clients/:clientId | Update client |
| GET | /api/clients/:clientId/strategy | GET /clients/:clientId/strategy | Get marketing strategy |
| POST | /api/clients/:clientId/strategy | POST /clients/:clientId/strategy | Generate strategy (credit + AI). Rate limited: 5/15min per user. |
| GET | /api/clients/:clientId/content | GET /clients/:clientId/content | List content items |
| POST | /api/clients/:clientId/content | POST /clients/:clientId/content | Generate content (credit + AI). Rate limited: 20/15min per user. |
| PATCH | /api/clients/:clientId/content/:contentId | PATCH /clients/:clientId/content/:contentId | Update content item |
| GET | /api/clients/:clientId/creatives | GET /clients/:clientId/creatives | List creatives |
| POST | /api/clients/:clientId/creatives | POST /clients/:clientId/creatives | Add creative (JSON: name, type, url, fileKey) |
| GET | /api/clients/:clientId/stakeholders | GET /clients/:clientId/stakeholders | Stakeholders + pending invites |
| POST | /api/clients/:clientId/stakeholders | POST /clients/:clientId/stakeholders | Create client invite |
| DELETE | /api/clients/:clientId/stakeholders/:id | DELETE /clients/:clientId/stakeholders/:id | Remove stakeholder |
| POST | /api/clients/:clientId/discovery | POST /clients/:clientId/discovery | Save discovery form data |
| GET | /api/clients/:clientId/metrics | GET /clients/:clientId/metrics | Performance metrics (?aggregate=true) |
| GET | /api/clients/:clientId/analysis | GET /clients/:clientId/analysis | List site analyses (agency only) |
| POST | /api/clients/:clientId/analysis/crawl | POST /clients/:clientId/analysis/crawl | Crawl URL and store SEO analysis (agency editors only). Body: { url, type?: "client" \| "competitor" } |
| GET | /api/clients/:clientId/approvals | GET /clients/:clientId/approvals | List approval requests for client |
| POST | /api/clients/:clientId/approvals | POST /clients/:clientId/approvals | Create approval request (agency only). Body: { contentId?, campaignId?, type?, expiresAt? } |
| PATCH | /api/clients/:clientId/approvals/:id | PATCH /clients/:clientId/approvals/:id | Approve or reject (CLIENT_ADMIN). Body: { status: "approved" \| "rejected", comments? } |

### Portal (client stakeholder only, JWT with stakeholderClients)

| Method | BFF path | Service path | Description |
|--------|----------|--------------|-------------|
| GET | /api/portal/clients | GET /portal/clients | List clients for stakeholder (from JWT stakeholderClients) |
| GET | /api/portal/clients/:clientId/overview | GET /portal/clients/:clientId/overview | Client + requirements + socialHandles + brandAssets + role + **portalBranding** (agency white-label + client name for stakeholder UI) |
| GET | /api/portal/clients/:clientId/requirements | GET /portal/clients/:clientId/requirements | Get requirements |
| PUT | /api/portal/clients/:clientId/requirements | PUT /portal/clients/:clientId/requirements | Upsert requirements |
| GET | /api/portal/clients/:clientId/social-handles | GET /portal/clients/:clientId/social-handles | List social handles |
| POST | /api/portal/clients/:clientId/social-handles | POST /portal/clients/:clientId/social-handles | Add social handle |
| PATCH | /api/portal/clients/:clientId/social-handles/:id | PATCH /portal/.../social-handles/:id | Update social handle |
| DELETE | /api/portal/clients/:clientId/social-handles/:id | DELETE /portal/.../social-handles/:id | Delete social handle |
| GET | /api/portal/clients/:clientId/brand-assets | GET /portal/clients/:clientId/brand-assets | List brand assets |
| POST | /api/portal/clients/:clientId/brand-assets | POST /portal/clients/:clientId/brand-assets | Add brand asset |
| PATCH | /api/portal/clients/:clientId/brand-assets/:id | PATCH /portal/.../brand-assets/:id | Update brand asset |
| DELETE | /api/portal/clients/:clientId/brand-assets/:id | DELETE /portal/.../brand-assets/:id | Delete brand asset |
| GET | /api/portal/clients/:clientId/stakeholders | GET /portal/clients/:clientId/stakeholders | List stakeholders (portal view) |
| POST | /api/portal/clients/:clientId/stakeholders | POST /portal/clients/:clientId/stakeholders | Create client invite (CLIENT_ADMIN) |
| DELETE | /api/portal/clients/:clientId/stakeholders/:id | DELETE /portal/.../stakeholders/:id | Remove stakeholder (CLIENT_ADMIN) |

### Invites (client invite flow)

| Method | BFF path | Service path | Description |
|--------|----------|--------------|-------------|
| GET | /api/invites/:token | GET /invites/:token | Get invite details (public) |
| POST | /api/invites/:token/accept | POST /invites/:token/accept | Accept invite (name, email, password); creates/verifies user via Auth, adds stakeholder |

**Internal (called by other services):**

| Method | Service path | Description |
|--------|--------------|-------------|
| GET | /internal/users/:userId/stakeholder-memberships | Stakeholder list for JWT (Auth) |
| GET | /internal/agency/:agencyId/usage | Usage by client for agency (Platform) |

---

## Social service (SOCIAL_SERVICE_URL, port 4004)

All paths require JWT except OAuth callbacks. Use `?clientId=...` where scoped to a client.

### Connections (OAuth for Meta, etc.)

| Method | BFF path | Service path | Description |
|--------|----------|--------------|-------------|
| GET | /api/social/connections | GET /connections | List connections for client (?clientId=) |
| GET | /api/social/connections/callback | GET /connections/callback | OAuth callback (no JWT; state/code in query) |
| GET | /api/social/connections/auth-url | GET /connections/auth-url | Get OAuth URL (?platform=meta&clientId=) |
| DELETE | /api/social/connections/:id | DELETE /connections/:id | Disconnect account |
| POST | /api/social/connections/:id/refresh | POST /connections/:id/refresh | Refresh token |

### Publishing

| Method | BFF path | Service path | Description |
|--------|----------|--------------|-------------|
| POST | /api/social/publish | POST /publish | Schedule publish job. Body: { clientId, contentId, platform, scheduledAt?, ... } |
| GET | /api/social/publish/:jobId | GET /publish/:jobId | Get publish job status |
| DELETE | /api/social/publish/:jobId | DELETE /publish/:jobId | Cancel scheduled job |
| GET | /api/social/publish/client/:clientId | GET /publish/client/:clientId | List publish jobs for client |

### Trends

| Method | BFF path | Service path | Description |
|--------|----------|--------------|-------------|
| GET | /api/social/trends/:clientId | GET /trends/:clientId | Get trends (?platform=meta, ?trigger=true to refresh) |

### Ads (Meta Ads)

| Method | BFF path | Service path | Description |
|--------|----------|--------------|-------------|
| POST | /api/social/ads/campaigns | POST /ads/campaigns | Create campaign |
| GET | /api/social/ads/campaigns | GET /ads/campaigns | List campaigns |
| PATCH | /api/social/ads/campaigns/:id | PATCH /ads/campaigns/:id | Update campaign |
| POST | /api/social/ads/campaigns/:id/launch | POST /ads/campaigns/:id/launch | Launch campaign |
| POST | /api/social/ads/campaigns/:id/pause | POST /ads/campaigns/:id/pause | Pause campaign |
| GET | /api/social/ads/campaigns/:id/insights | GET /ads/campaigns/:id/insights | Get campaign insights |

### Webhooks (no JWT; signature verification)

| Method | BFF path | Service path | Description |
|--------|----------|--------------|-------------|
| GET | /api/social/webhooks/meta | GET /webhooks/meta | Meta webhook verification |
| POST | /api/social/webhooks/meta | POST /webhooks/meta | Meta webhook events |
| GET | /api/social/webhooks/twitter | GET /webhooks/twitter | Twitter webhook verification |
| POST | /api/social/webhooks/twitter | POST /webhooks/twitter | Twitter webhook events |

---

## Generic proxy (optional)

| Method | BFF path | Description |
|--------|----------|-------------|
| GET/POST/PATCH/DELETE | /api/proxy/:service/... | Forward to service; :service = auth \| platform \| clients. Path after service is forwarded as-is. (Social uses /api/social/*.) |

---

## Health checks

| Service | URL | Response |
|---------|-----|----------|
| Auth | GET {AUTH_SERVICE_URL}/health | { status: "ok", service: "auth" } |
| Platform | GET {PLATFORM_SERVICE_URL}/health | { status: "ok", service: "platform" } |
| Clients | GET {CLIENTS_SERVICE_URL}/health | { status: "ok", service: "clients", aiConfigured: boolean } |
| Social | GET {SOCIAL_SERVICE_URL}/health | { status: "ok", service: "social", aiConfigured: boolean } |

---

*Generated from current BFF and service route definitions. Update this doc when adding or changing endpoints.*
