# Sabuji by Futureglob — Business Analysis & Enhancement Suggestions

## Purpose

This document provides a business-analyst review of the Sabuji application: current state, gaps, and enhancement suggestions for production readiness and competitive positioning.

---

## 1. Executive Summary

Sabuji is an AI-powered social media management platform for agencies and their clients. The core flows—discovery, strategy, content generation, and publishing—are implemented. Several areas need attention for production: analytics data sourcing, platform coverage, portal architecture consistency, and operational resilience.

---

## 2. Current State Assessment

### 2.1 Implemented Since Last Review

| Area | Status | Notes |
|------|--------|------|
| **Credit deduction** | ✅ Done | Deduct on create client, strategy, content; 402 handling in UI |
| **402 handling** | ✅ Done | StrategyDisplay, ContentCalendar, DiscoveryChat, onboarding show message + link to Usage |
| **Password change / forgot** | ✅ Done | Forgot password, reset password (Auth service + Resend) |
| **Rate limiting** | ✅ Done | Login, signup, forgot, invite_accept; Upstash Redis or in-memory |
| **Audit logs** | ✅ Done | Admin audit logs for agency/credit/plan changes |
| **Agency suspension** | ✅ Done | `suspended` flag; Auth checks at login |
| **Low-credit banner** | ✅ Done | Shows when credits < 10 (unless exempt) |
| **Stripe top-up** | ✅ Done | Usage page "Top up credits" → Stripe checkout |
| **Platform connections** | ✅ Done | OAuth for Facebook + Instagram; publish flow |
| **Content approval** | ✅ Partial | ApprovalRequest model + PendingApprovals UI; no automatic workflow trigger |
| **Website crawl/analysis** | ✅ Done | Client & competitor SEO crawl; Analysis tab |

### 2.2 Architecture Modes

- **Monolith:** BFF uses single `DATABASE_URL`; all data in one DB.
- **Microservices:** Auth, Platform, Clients, Social services; BFF proxies API calls. **Note:** Portal server components (e.g. `/portal/[clientId]/page.tsx`) use `prisma` directly—in full microservices deployment, BFF may not have clients DB access. This is an architectural inconsistency.

---

## 3. Gaps & Requirements

### 3.1 High Priority

| Gap | Description | Impact |
|-----|-------------|--------|
| **Analytics data source** | `PerformanceMetric` exists but no integration with Meta/Instagram Insights API. Analytics shows placeholder or empty data. | Core value proposition (measure ROI) is incomplete. |
| **Portal in microservices** | Portal pages use `prisma` from BFF. In microservices mode, BFF typically has no direct DB. | Portal may fail or require BFF to retain clients DB connection. |
| **Approval workflow automation** | ApprovalRequest can be created manually; no automatic creation when agency schedules content for client approval. | Approval feature is underutilized; manual only. |
| **API documentation** | `API_ENDPOINTS.md` missing: analysis (`/api/clients/:id/analysis`), social (`/api/social/*`), approvals. | Harder for integration and onboarding. |

### 3.2 Medium Priority

| Gap | Description | Impact |
|-----|-------------|--------|
| **Platform coverage** | Only Facebook + Instagram (Meta) fully implemented. Twitter, LinkedIn, TikTok, YouTube are stubs (`notImplemented`). | Limited platform choice vs competitors. |
| **Performance metrics sync** | No job/cron to pull metrics from connected platforms. | Analytics stays empty without manual/API integration. |
| **Content → approval link** | No "Request client approval" action when scheduling. | Approval flow is disconnected from content flow. |
| **Portal notifications** | No email when strategy ready, content scheduled, or invite received. | Poor engagement; clients may miss updates. |
| **Error UX** | Some errors surface raw API messages. | Confusing for non-technical users. |
| **Creative file upload** | Creatives use URL/fileKey; no direct S3/upload flow in UI. | Relies on external URLs; no native upload. |

### 3.3 Lower Priority

| Gap | Description | Impact |
|-----|-------------|--------|
| **Plan-based limits** | Only credits; no max clients, max content/month by plan. | Less flexible packaging. |
| **Agency branding** | `Agency.logoUrl` exists but not used in dashboard/emails. | Missed white-label opportunity. |
| **Bulk export** | No export of clients, usage, or content. | Manual reporting. |
| **Onboarding checklist** | No guided "first client" or "first strategy" tour. | Slower time-to-value. |
| **Client-facing billing** | No view of usage/overages for end clients. | Agencies can't show cost breakdown to clients. |
| **GDPR data export/deletion** | No self-serve export or delete. | Compliance risk in regulated markets. |

---

## 4. Enhancement Suggestions

### 4.1 Product Enhancements

| Enhancement | Value | Effort |
|-------------|-------|--------|
| **Meta Insights integration** | Pull impressions, engagements, reach from connected Instagram/Facebook. Populate `PerformanceMetric`. | High value, medium effort |
| **Content approval workflow** | When agency marks content "needs approval," create ApprovalRequest and notify client. Client approves → agency can publish. | High value, medium effort |
| **Multi-platform OAuth** | Implement Twitter/X, LinkedIn OAuth and publish adapters. | High value, high effort |
| **In-app notifications** | Bell icon with "Strategy ready," "Content scheduled," "Invite received." | Medium value, medium effort |
| **Content calendar improvements** | Drag-and-drop between dates; bulk schedule; recurring posts. | Medium value, medium effort |
| **Trend intelligence expansion** | Broaden trend reports; more platforms; industry filters. | Medium value, medium effort |
| **Brand kit in discovery** | Capture colors, fonts in discovery; use in content generation. | Medium value, low effort (schema exists) |

### 4.2 Operational Enhancements

| Enhancement | Value | Effort |
|-------------|-------|--------|
| **Portal via API in microservices** | Replace portal `prisma` calls with `/api/portal/*` or internal clients service calls. | Critical for microservices, medium effort |
| **Health dashboard** | Admin view: service status, queue depth, error rates. | Medium value, low effort |
| **Retry/backoff for publish jobs** | Exponential backoff on publish failures. | Medium value, low effort |
| **Token refresh automation** | Background job to refresh expiring OAuth tokens. | High value, low effort |
| **AI cost caps** | Per-agency or per-client token/cost limits. | Medium value, medium effort |

### 4.3 UX Enhancements

| Enhancement | Value | Effort |
|-------------|-------|--------|
| **Consistent error messages** | Use `messageFromApi` everywhere; avoid raw API errors. | Low value, low effort |
| **Empty states** | Clear CTAs when no clients, no strategy, no content. | Medium value, low effort |
| **Loading skeletons** | Replace "Loading…" with skeletons. | Low value, low effort |
| **Mobile responsiveness** | Audit dashboard/portal on mobile. | Medium value, medium effort |
| **Accessibility (a11y)** | Keyboard nav, ARIA, contrast. | Compliance, medium effort |

### 4.4 Security & Compliance

| Enhancement | Value | Effort |
|-------------|-------|--------|
| **Rate limit AI endpoints** | Protect strategy/content generation from abuse. | High value, low effort |
| **CSP headers** | Content-Security-Policy for production. | Medium value, low effort |
| **Data export (GDPR)** | Export user/agency/client data as JSON. | Compliance, medium effort |
| **Data deletion (GDPR)** | Soft or hard delete with cascade. | Compliance, medium effort |
| **Audit log retention** | Configurable retention; archive old logs. | Compliance, low effort |

---

## 5. Competitive Comparison (Indicative)

| Capability | Sabuji | Typical SMM Tools |
|------------|--------|-------------------|
| Multi-tenant agencies | ✅ | ✅ |
| AI discovery & strategy | ✅ | Emerging |
| AI content generation | ✅ | ✅ |
| Multi-platform publish | Partial (Meta only) | ✅ (5–10 platforms) |
| Analytics from platforms | ❌ | ✅ |
| Client portal | ✅ | ✅ |
| Approval workflows | Partial | ✅ |
| Scheduling | ✅ | ✅ |
| Credits/billing | ✅ | Varies |
| White-label | Partial | ✅ |

---

## 6. Recommended Roadmap

### Phase 1: Production Hardening (1–2 sprints)

1. Resolve portal + microservices: use API for portal data or document monolith-only for portal.
2. Add analysis and social endpoints to `API_ENDPOINTS.md`.
3. Rate limit AI endpoints (strategy, content, discovery).
4. Improve error messages and empty states.

### Phase 2: Core Value (2–3 sprints)

1. Meta Insights integration for analytics.
2. Content → approval workflow (create ApprovalRequest on "request approval").
3. Email notifications (strategy ready, invite, content scheduled).
4. Token refresh automation for OAuth.

### Phase 3: Growth (3+ sprints)

1. Twitter/X and LinkedIn OAuth + publish.
2. In-app notifications.
3. Plan-based limits (max clients, content/month).
4. GDPR export/deletion.

---

## 7. Summary

Sabuji has a solid foundation: discovery, strategy, content, publishing (Meta), credits, and team/portal flows. The main gaps are **analytics data** (no platform integration), **portal architecture** in microservices, **approval workflow automation**, and **platform coverage** beyond Meta. Addressing Phase 1 and 2 items will significantly improve production readiness and user value.

---

*Document updated from codebase investigation. Revise as product and compliance requirements evolve.*
