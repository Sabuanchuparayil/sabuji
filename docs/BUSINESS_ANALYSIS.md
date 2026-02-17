# Sabuji by Futureglob — Business Analysis & Requirements Review

## Purpose

This document captures a business-analyst-style review of the application: current features, behaviour, and identified gaps or requirements for production and future releases.

---

## 1. Current Features & Functions

### 1.1 Platform (Sabuji) Admin

- **Agency management:** Create agencies (name, slug), list all agencies with user/client counts.
- **Credit & restrictions:** Set per-agency credits, plan, and “Work without credits” (exempt). Manage via “Manage” on each agency row.
- **Agency invites:** Create invite links for an agency (with `agencyId` when platform admin), share link for users to join that agency.
- **Access:** Only users with `agencyId === null` and platform admin role can access `/admin`.

### 1.2 Agency Users (Dashboard)

- **Clients:** List clients (agency-scoped), create client (credit check applies unless agency is exempt), view client detail (strategy, content, creatives, stakeholders, analytics).
- **Onboarding:** New-client flow (form + discovery). Client creation consumes credits unless exempt.
- **Strategy:** Generate AI marketing strategy per client (credit check; exempt agencies skip).
- **Content:** Generate AI content items (credit check; exempt agencies skip).
- **Team:** List agency users, create agency invites (agency-scoped).
- **Usage & billing:** Per-client usage breakdown (strategy, content items, campaigns, creatives, connections, stakeholders, etc.) for effort/cost assessment.
- **Settings:** Profile, agency info, plan, credits (or “Unlimited” when exempt).

### 1.3 Client Portal

- **Stakeholder access:** Users with client-stakeholder membership can access assigned clients.
- **Per client:** Dashboard (overview), Requirements, Social handles, Brand & assets; CLIENT_ADMIN can manage Stakeholders.
- **Invites:** Agency can invite client stakeholders; accept flow sets stakeholder membership.

### 1.4 Auth & Tenancy

- **Signup:** Only first user can sign up (becomes platform admin). Others join via agency or client invite.
- **Login:** Credentials; session includes `agencyId`, `agencyRole`, `isPlatformAdmin`.
- **Data isolation:** All client/agency data filtered by `agencyId`; platform admin can see all agencies.

### 1.5 Credits & Billing (Current)

- **Restrictions:** Create client, generate strategy, generate content require credits (configurable required amount) unless agency is **credit exempt**.
- **Exempt agencies:** “Work without credits” set by platform admin; no credit checks.
- **Admin:** Sets credits (numeric), plan (text), and exempt flag per agency. No automatic deduction yet (no credit consumption on success).

---

## 2. Gaps & Requirements

### 2.1 Credits & Billing

| Gap / Requirement | Priority | Notes |
|--------------------|----------|--------|
| **Credit deduction** | High | On successful create client / generate strategy / generate content, decrement agency credits when not exempt. |
| **Credit packages** | Medium | Admin or self-serve way to add credits (e.g. “Add 100 credits”); may tie to Stripe or manual top-up. |
| **Low-credit warning** | Low | Notify agency (e.g. in UI or email) when credits fall below a threshold. |
| **Plan-based limits** | Medium | Enforce limits by plan (e.g. max clients, max content per month) in addition to or instead of raw credits. |
| **Usage-based billing** | Future | Map usage types (see Usage & billing page) to cost and integrate with billing provider. |

### 2.2 Platform Admin

| Gap / Requirement | Priority | Notes |
|--------------------|----------|--------|
| **Audit log** | Medium | Log admin actions (agency create/update, invite, credit/plan changes) for compliance and support. |
| **Global settings** | Low | e.g. default credit cost per action, feature flags, maintenance mode. |
| **Agency suspension** | Medium | Ability to disable an agency (block login or access) without deleting data. |

### 2.3 Agency & Dashboard

| Gap / Requirement | Priority | Notes |
|--------------------|----------|--------|
| **402 handling in UI** | High | When API returns 402 (insufficient credits), show clear message and link to plan/contact admin. |
| **Password change** | High | Users cannot change password; no “Forgot password” flow. |
| **Profile edit** | Medium | Update name (and email if safe); optional avatar. |
| **Agency branding** | Low | Use `Agency.logoUrl` in dashboard/emails. |
| **Bulk actions** | Low | e.g. bulk export clients or usage. |

### 2.4 Client Portal

| Gap / Requirement | Priority | Notes |
|--------------------|----------|--------|
| **Client-facing billing** | Low | If agency wants to show “included” usage or overages to end client. |
| **Notifications** | Medium | Email/in-app when strategy ready, content scheduled, or when invited. |
| **Approval workflows** | Future | e.g. content approval by client before publish. |

### 2.5 Security & Compliance

| Gap / Requirement | Priority | Notes |
|--------------------|----------|--------|
| **Rate limiting** | High | Protect auth and API (e.g. login, invite, AI endpoints). |
| **CORS / CSP** | Medium | Harden headers for production. |
| **Secrets** | High | Ensure no secrets in client bundle; `NEXTAUTH_SECRET`, `CLAUDE_API_KEY`, etc. in env only. |
| **Data export / deletion** | Medium | GDPR-style: export or delete user/agency/client data on request. |

### 2.6 Integrations & AI

| Gap / Requirement | Priority | Notes |
|--------------------|----------|--------|
| **Platform connections** | High | OAuth and posting to Instagram, Facebook, etc. are not fully implemented. |
| **Scheduling** | Medium | Content “scheduled for” and actual publish to connected platforms. |
| **AI cost control** | Medium | Cap tokens or cost per agency; optional per-client caps. |

### 2.7 UX & Documentation

| Gap / Requirement | Priority | Notes |
|--------------------|----------|--------|
| **Error messages** | Medium | Consistent, user-friendly messages; avoid raw API errors in UI. |
| **Help / docs** | Low | In-app or external docs for agency and client flows. |
| **Onboarding checklist** | Low | Guided “first client” or “first strategy” for new agencies. |

---

## 3. Production Readiness Checklist (Summary)

- **Credits:** Restrictions and exempt agencies implemented; add deduction and 402 handling in UI.
- **Env:** No hardcoded `localhost` or default credentials in production; seed requires env vars.
- **Placeholders:** Landing and client cards use local placeholders or `NEXT_PUBLIC_*` URLs.
- **Base URL:** Invite and upload URLs use `getBaseUrl()`; production requires `NEXTAUTH_URL`.
- **Schema:** `Agency.creditExempt` added; run migration before deploy.

---

## 4. Suggested Next Steps

1. **Implement credit deduction** on successful create client, strategy generation, and content generation (when not exempt).
2. **Handle 402 in frontend** (create client, strategy, content) with clear message and CTA.
3. **Add password change and forgot-password** (e.g. token-based reset).
4. **Introduce rate limiting** on auth and key API routes.
5. **Optionally add audit log** for admin actions (agency/credit/plan changes).

---

*Document generated as part of credit-restrictions and production-hardening work. Update as product and compliance requirements evolve.*
