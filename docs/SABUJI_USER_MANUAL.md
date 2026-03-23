# Sabuji User Manual

## 1) What Sabuji Is

Sabuji is an AI-powered, multi-tenant social media management platform for:

- Platform admins who manage agencies, plans, governance, and platform settings
- Agency teams who manage brands, content, media, strategy, and collaboration
- Client stakeholders who access assigned brand workspaces through the client portal

The product combines planning, content workflows, approvals, media handling, and analytics in one system.

## 2) Who Uses Sabuji (Roles and Access)

### Platform Admin

- Access area: `/admin`
- Core capabilities:
  - Create/manage agencies
  - Control plans, credits, and enterprise feature availability
  - Manage API provider settings
  - Review audit logs
  - Access platform governance tools

### Agency User (Partner Workspace)

- Access area: `/dashboard`
- Typical roles include admin/editor/viewer with permission-based access
- Core capabilities:
  - Manage brands
  - Run discovery and strategy generation
  - Generate and manage content
  - Manage media library
  - Invite/manage team members (if allowed)
  - Review usage/credits and workspace settings

### Client Stakeholder

- Access area: `/portal`
- Sees only assigned brands/clients
- Core capabilities:
  - View workspace dashboard
  - Manage requirements, social handles, and brand assets
  - Client admins can manage portal stakeholders and invites

## 3) Main Application Areas

## 3.1 Public and Authentication

- `/` - Landing page
- `/auth/login` - Login
- `/auth/signup` - Initial platform signup flow
- `/auth/forgot-password` - Password reset request
- `/auth/reset-password` - Password reset completion
- `/auth/accept-agency-invite` - Join agency via invite
- `/auth/accept-invite` - Join client portal via invite

## 3.2 Platform Admin Console

- `/admin` - Admin home and agency controls
- `/admin/plans` - Plan and feature control
- `/admin/roles` - Roles and permissions management
- `/admin/api-settings` - Platform LLM providers, tests, and AI action routing. Pulse “online footprint” keys (Google CSE, NewsAPI, YouTube Data) are set on **Railway → clients-service**, not in this UI — see `docs/RAILWAY_VARIABLES_CHECKLIST.md` and `scripts/railway-set-api-keys.sh`.
- `/admin/audit-logs` - Compliance and governance trail

## 3.3 Partner Dashboard

- `/dashboard` - Partner home with KPI and management center
- `/dashboard/clients` - Brand/client list and management
- `/dashboard/[clientId]` - Brand workspace (strategy/content/analytics/stakeholders/creatives)
- `/dashboard/library` - Media library
- `/dashboard/team` - Team hub and invites
- `/dashboard/usage` - Credits and plan usage
- `/dashboard/settings` - Profile, security, workspace settings (API keys also under **API Interface** → `/dashboard/api-settings`)

## 3.4 Client Portal

- `/portal` - Portal home with assigned clients
- `/portal/[clientId]` - Client dashboard
- `/portal/[clientId]/requirements` - Requirements editor
- `/portal/[clientId]/social-handles` - Social profile management
- `/portal/[clientId]/brand-assets` - Brand asset library
- `/portal/[clientId]/stakeholders` - Portal collaborator management

## 4) End-to-End Workflows

## 4.1 Platform Setup Workflow (Admin)

1. Create agency records
2. Configure plans, limits, and feature access
3. Set credits and credit-exempt behavior as needed
4. Configure API providers
5. Share agency invite links with agency team users

## 4.2 Agency Onboarding Workflow

1. Agency user logs in from `/auth/login`
2. Opens `/dashboard/clients` and creates a new brand/client
3. Completes discovery/onboarding prompts
4. Generates strategy from discovery context
5. Generates and refines content
6. Uploads and manages creative assets in Media Library
7. Invites internal team members (if permission exists)

## 4.3 Client Collaboration Workflow

1. Agency sends client invite
2. Stakeholder accepts invite and logs in to `/portal`
3. Stakeholder updates requirements, social handles, and brand assets
4. Client admin manages additional stakeholder invites
5. Agency and stakeholder collaborate on execution

## 5) Management Center and Permission-Aware Navigation

Sabuji shows management shortcuts based on role + permission checks to keep navigation clean and secure.

Examples:

- **Brand Management** appears when user can view brands/clients
- **Media Library** appears when user has creative/media view permission
- **Team Hub** appears when user can invite/manage/remove team users
- **Settings & Security** is always available as workspace-level access

Platform admins can see restricted capabilities regardless of agency-level grants.

## 6) Enterprise and API Interface

Enterprise/API availability is controlled through:

- Agency feature flags (for example `own_api`)
- Plan-level capabilities (including backward-compatible `apiAccess` support)
- Permission grants such as API settings access

When enabled, users can access API-related controls from:

- Dashboard sidebar (`API Interface`)
- Settings page API configuration section

## 7) Team and Access Control

Permission behavior includes:

- Role-based default access by agency role
- Fine-grained permission checks for specific UI blocks and actions
- Team hub soft-access messaging when user can access area but lacks certain management actions

Typical team actions:

- View users
- Invite users
- Manage roles (if allowed)
- Remove users (if allowed)

## 8) Media Library and Creative Management

Capabilities include:

- Upload media/creative files
- View media by selected brand/client
- Share creatives with brand workspaces
- Delete creatives (with confirmation and permission checks)

Delete flow:

1. User clicks delete on a creative
2. Confirmation prompt appears
3. System validates access and permissions
4. Creative and related share references are removed
5. UI refreshes to reflect deletion

## 9) Credits, Plans, and Usage

Sabuji supports plan and usage controls to manage operational limits.

- Credits and plan controls are configurable by admin
- Agency workspace can show usage breakdown and plan state
- Certain actions may consume credits (depending on plan/policy)
- Credit-exempt agencies can continue workflow without credit gating

## 10) Notifications, Auditing, and Governance

- Admin-side audit logs record important administrative actions
- Notification endpoints support operational visibility
- Permission-sensitive actions are guarded at both UI and API layers

This helps platform teams with:

- Compliance
- Operational traceability
- Safer multi-tenant access control

## 11) Troubleshooting Guide

## 11.1 API Interface Not Visible

Check:

- Agency feature entitlement (`own_api` / API access)
- Plan-level API access flags
- User permission for API settings/key management
- Session refresh after role/permission update

## 11.2 Team Hub Access Issues

Check:

- User role and assigned team permissions
- Session payload includes current permissions
- Agency invite/team endpoints are returning authorized responses

## 11.3 Unable to Save Profile Name

Check:

- Auth/session validity
- Profile API response for validation errors
- Browser/network response payload for message details

## 11.4 Media Delete Fails

Check:

- User has creative upload/edit/delete authority
- User belongs to allowed agency/client scope
- API route returns success and item still exists

## 11.5 Deployment/Build Fails

Check:

- TypeScript build in both BFF and service workspaces
- JSX syntax validity in changed pages
- Service-specific build/start configuration in Railway

## 12) Best Practices for Teams

- Use invite-based onboarding for both agency and client users
- Keep permissions minimal and role-appropriate
- Review audit logs for sensitive admin actions
- Keep API keys and provider settings restricted to authorized users
- Validate major permission changes in a non-production workspace first

## 13) Quick Start Checklist

### For Platform Admin

- Create agency
- Configure plan/features/credits
- Configure API settings
- Share invite link

### For Agency Admin

- Create first brand/client
- Complete discovery
- Generate strategy and content
- Upload creatives
- Invite team

### For Client Stakeholder

- Accept invite
- Access portal
- Update requirements/handles/assets
- Collaborate with agency on execution

## 14) Pulse report: competitors & online footprint

- **Competitors:** Add competitor website URLs in **Discovery**. Each Pulse run crawls up to five of those URLs (public HTML), scores basic on-page SEO signals, notes tech/analytics hints from the page, pulls social profile links embedded on their site, and (when possible) estimates follower counts—then compares their checklist score to your brand’s homepage crawl.
- **Scan coverage:** The Pulse report lists every major check Sabuji ran (website, your socials, competitor sites, discovery Q&A context, benchmarks, Wikipedia, and each optional API).
- **Online footprint (multi-source):** **clients-service** runs these in parallel when a business name exists:
  - **Wikipedia** (free): English Wikipedia OpenSearch title matches—no API key.
  - **Google Programmable Search** (optional): `GOOGLE_CSE_API_KEY` + `GOOGLE_CSE_CX` — open-web query, news-oriented query, YouTube via Google, and (if the brand has a website URL) a `site:yourdomain` sample.
  - **NewsAPI** (optional): `NEWS_API_KEY` from [newsapi.org](https://newsapi.org) — recent article search; respect their pricing and attribution rules.
  - **YouTube Data API v3** (optional): `YOUTUBE_DATA_API_KEY` — video search totals and sample videos (enable the API in Google Cloud).
  - Any source without keys is reported as “not configured”—Sabuji does not invent counts.

## 15) Browser console & common errors

- **401 on `/api/auth/me` or `/api/agency/users`:** Usually a missing or expired session. Sign out and sign in again. If it persists, clear site cookies for Sabuji.
- **401 on social connections (`/api/social/...`):** The app forwards your session to the Social service; ensure `INTERNAL_SERVICE_TOKEN` and `JWT_SECRET` match across BFF and Social on Railway.
- **502 Bad Gateway on `/api/social/...` or `/api/referrals/...`:** The BFF reached your app but the upstream service crashed, timed out, or the URL is wrong. In Railway, open logs for **social-service** (channels) or **platform-service** (referrals) and confirm `SOCIAL_SERVICE_URL` / `PLATFORM_SERVICE_URL` on the Next.js service point to the live public URLs.
- **503 / “Service unavailable”:** The target microservice may be down or its URL env var is wrong. Check Railway logs for `social-service`, `clients-service`, or `intelligence-service`.
- **QuillBot / other extension errors (`chrome-extension://invalid`):** These come from browser extensions, not Sabuji. Ignore them or disable extensions while debugging.

## 16) Operational Note

This manual reflects the current production behavior and architecture of Sabuji.  
When features, permissions, or navigation change, update this document in the same release cycle.
