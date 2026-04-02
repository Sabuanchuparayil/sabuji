# Sabuji Sprint Execution Plan (PRD v2.0 Aligned)

This plan maps the PRD/functional requirements to the current codebase and breaks delivery into concrete engineering sprints.

## Baseline (Current State)

- Existing services: `auth-service`, `platform-service`, `clients-service`, `social-service`
- Existing BFF/UI: Next.js app in `src/`
- Existing shared packages: `packages/shared`, `packages/types`
- Major existing capabilities: auth/RBAC, clients, discovery, strategy, content, approvals, analytics, usage
- Largest PRD gaps for launch: intelligence service, deeper Pulse, multilingual hardening, cultural calendar, content swipe *(the former `marketplace-service` app was removed from the monorepo; product no longer includes marketplace integrations.)*

## Sprint Cadence

- Sprint length: 2 weeks
- Release train: every sprint to staging, every 2 sprints to production
- Branch model: short-lived feature branches with PR checks (lint/typecheck/tests)

## Sprint 1 (Foundation + Intelligence bootstrap)

### Goals

- Establish implementation backbone for PRD Phase 1.
- Add foundational regional intelligence domain and BFF wiring.

### Deliverables

- New package: `packages/regional-data`
  - market metadata for key launch markets
  - cultural calendar seed data
  - Islamic events utility API shape
- New service: `apps/intelligence-service`
  - `GET /health`
  - `GET /intelligence/market/:market`
  - `GET /intelligence/calendar`
  - `GET /intelligence/benchmarks`
  - `GET /intelligence/compliance/:market`
- BFF wiring for intelligence proxy route (`/api/intelligence/*`)
- Env/service map extension for intelligence service URL

### Acceptance Criteria

- Service boots on `PORT=4007` and returns valid JSON for all listed routes.
- BFF route successfully proxies authenticated requests to intelligence service.
- No regressions in existing routes or service environment resolution.

## Sprint 2 (Pulse deepening + regional benchmarks) — IMPLEMENTED

### Goals

- Upgrade Pulse report with deterministic score model + regional context injection.

### Deliverables

- [x] PRD-aligned 6-dimension Presence Score (contentQuality, postingConsistency, engagementRate, seoHealth, brandVoiceConsistency, competitorGap)
- [x] Industry/market benchmark seed data (8 industry x market combos) with fallback
- [x] Intelligence-service `/benchmarks` returns real seed data per market x industry
- [x] Intelligence-service `/compliance/:market` reads regulatory info from regional-data
- [x] Platform penetration data per market (adReach, priority ranking, notes)
- [x] Regulatory compliance detail per market (registration bodies, disclosure requirements)
- [x] Public shareable Pulse teaser endpoint: `GET /public/pulse/:clientId/teaser` (no auth, 5min cache)
- [x] BFF proxy route for teaser: `GET /api/public/pulse/[clientId]/teaser`
- [x] Milestone Tracker Prisma model with KPI target/actual tracking
- [x] Milestones CRUD routes: `GET/POST/PATCH/DELETE /clients/:clientId/milestones`
- [x] Auto-generate milestones from strategy keyMilestones
- [x] Strategy POST now auto-generates milestones on creation

### Acceptance Criteria

- [x] Pulse response includes 6-dimension weighted score breakdown with trend indicator
- [x] Benchmark values are sourced by market/industry via intelligence service
- [x] Teaser endpoint returns percentile vs benchmark without authentication
- [x] Milestones can be created, updated, and auto-generated from strategy

## Sprint 3 (Multilingual core + RTL hardening) — IMPLEMENTED

### Goals

- Reach PRD language baseline for content generation and UX behavior.

### Deliverables

- [x] Language registry in `packages/regional-data` — 8 languages (en, ar, hi, ur, bn, ta, te, ml) with script metadata, direction, font stacks, and AI prompt policies
- [x] `buildContentPromptPrefix(langCode, voiceDna)` — generates language-specific system instructions + quality checks for AI content generation
- [x] `getLanguageConfig()`, `isRtlLanguage()`, `getLanguagesForMarket()` helper functions
- [x] Content generation (`routes/content.ts`) now accepts `language` param, injects native-language prompt prefix with quality checks, passes brand voice DNA
- [x] Brand voice (`routes/brand-voice.ts`) supports per-language profiles stored in `brandKit.voiceProfiles[langCode]`; GET endpoint filters by `?language=`
- [x] Intelligence-service endpoints: `GET /languages`, `GET /languages/:code`, `GET /languages/market/:market`
- [x] RTL CSS hardening in `globals.css` — `[dir="rtl"]` rules for text alignment, button direction, sidebar flip, form alignment, icon mirroring
- [x] Google Noto font families loaded for all 8 scripts (Arabic, Nastaliq Urdu, Devanagari, Bengali, Tamil, Telugu, Malayalam)
- [x] `src/lib/i18n.ts` — locale utilities (detection, RTL check, supported locales)
- [x] `LocaleProvider` React context with `useLocale()` hook — manages locale state, persists to localStorage, syncs `<html lang>` and `<html dir>`
- [x] `LanguageSwitcher` UI component
- [x] Next.js middleware (`src/middleware.ts`) — detects locale from cookie or Accept-Language header, sets `x-sabuji-locale` response header

### Acceptance Criteria

- [x] Content generation accepts language parameter and produces native-script content with quality guardrails
- [x] Arabic/Urdu pages render RTL with proper direction, spacing, and font stacks
- [x] Brand voice can be generated per-language and retrieved by language code
- [x] Language switcher updates document direction and font in real-time

## Sprint 4 (Content Swipe + Brand Voice Guardian) — IMPLEMENTED

### Goals

- Deliver the high-value content workflow from PRD P1.

### Deliverables

- [x] `ContentVariation` Prisma model with swipe session grouping, decision state, voice score, edited caption tracking
- [x] `POST /clients/:clientId/swipe` — generates 2-20 variations per request using single AI call with variation-diverse prompt
- [x] `GET /clients/:clientId/swipe` — list variations by session or decision filter
- [x] `PATCH /clients/:clientId/swipe/:variationId` — update decision (approved/rejected/saved/pending) + edited caption
- [x] `POST /clients/:clientId/swipe/:variationId/promote` — promote approved/saved variation to full ContentItem
- [x] `POST /clients/:clientId/voice-check` — Brand Voice Guardian: scores text (0-100) against voice DNA with issues, highlights, and rewrite suggestion
- [x] `POST /clients/:clientId/voice-check/batch` — batch voice check for up to 10 items (scores + top issue per item)
- [x] Credit billing: swipe costs ceil(count/5) credits, with refund on failure
- [x] Language-aware: variations inherit client language and brand voice DNA
- [x] BFF routing via existing catch-all proxy (`/api/clients/[[...path]]`)

### Acceptance Criteria

- [x] Approved/rejected/saved variation states are persisted and queryable
- [x] Voice score (0-100) and suggestions returned with on_brand/mostly_on_brand/off_brand verdict
- [x] Variations can be promoted to content items for scheduling/publishing

## Sprint 5 (Marketplace service MVP - GCC + India) — IMPLEMENTED

### Goals

- Start marketplace domain with listing generation flow.

### Deliverables

- [x] New `marketplace-service` microservice scaffold (package.json, tsconfig, Prisma schema, Express entry point)
- [x] Prisma schema with `Product`, `Listing`, `MarketplaceConnection` models in isolated `marketplace` DB schema
- [x] Product CRUD: `GET/POST/PATCH/DELETE /products` with agency-scoped access
- [x] AI listing generation: `POST /listings/generate` — creates optimized listing from product data per marketplace guidelines
- [x] Marketplace-specific guidelines (Noon, Amazon.ae, Amazon.in, Flipkart, Shopify) with title/desc limits, bullet counts, search term limits
- [x] Deterministic optimization score (0-100) with breakdown: title, description, bullets, keywords, images
- [x] Listing CRUD: `GET/PATCH /listings` with optimization score auto-recalculation on edit
- [x] Connector stubs: `GET /connectors/marketplaces`, `GET/POST/DELETE /connectors`, `POST /connectors/:id/test`
- [x] Supported marketplaces: Noon (UAE/KSA), Amazon.ae (UAE), Amazon.in (India), Flipkart (India), Shopify (global)
- [x] BFF proxy via `proxyToMarketplace()` at `/api/marketplace/[[...path]]`
- [x] Service registered in BFF env.ts as port 4008
- [x] Root package.json: `dev:marketplace`, `db:generate`, `db:push:marketplace` scripts added
- [x] `.env.example` updated with `MARKETPLACE_SERVICE_URL`

### Acceptance Criteria

- [x] Product -> listing generation flow works end-to-end through BFF APIs
- [x] Listing records include marketplace-scoped optimization metadata with per-dimension scores
- [x] Connector stubs respond for all 5 marketplaces with region validation

## Sprint 6 (Onboarding link + affiliate baseline) — IMPLEMENTED

### Goals

- Strengthen agency growth loop and lead conversion flow.

### Deliverables

- [x] **OnboardingLink** + **Referral** Prisma models added to `platform-service` schema
- [x] `OnboardingLink`: token, agencyId, label, maxUses, useCount, expiresAt, isActive, metadata
- [x] `Referral`: referrerAgencyId, referredAgencyId/ClientId, referralCode, source, status, commission tracking
- [x] Agency relation extensions: `onboardingLinks`, `referralsGiven`
- [x] **Onboarding routes** (`apps/platform-service/src/routes/onboarding.ts`):
  - Authenticated: `POST /onboarding/links` (create), `GET /onboarding/links` (list), `DELETE /onboarding/links/:linkId` (deactivate)
  - Public: `GET /onboarding/verify/:token` (validate link, return agency branding), `POST /onboarding/complete/:token` (create user + client in one step)
- [x] **Referral routes** (`apps/platform-service/src/routes/referrals.ts`):
  - `GET /referrals/code` — agency's referral code and commission info
  - `GET /referrals/summary` — conversion rate, pending/paid commissions
  - `GET /referrals` — list all referrals (filterable by status)
  - `POST /referrals/track` — admin: manually track a referral
  - `PATCH /referrals/:referralId` — admin: update referral status/commission
- [x] **Auto-trigger pulse on onboarding**: `POST /internal/create-onboarding-client` in clients-service creates client with `onboardingStatus: "kyc"`, links user as `CLIENT_ADMIN` stakeholder, and auto-triggers pulse scan if `websiteUrl` provided
- [x] **Referral attribution**: onboarding completion automatically creates `Referral` record if agency has `referredBy`
- [x] **BFF routes**:
  - `src/app/api/onboarding/[[...path]]/route.ts` — authenticated link management proxy
  - `src/app/api/public/onboarding/[...path]/route.ts` — public verify/complete proxy (no JWT required)
  - `src/app/api/referrals/[[...path]]/route.ts` — referral dashboard proxy

### Acceptance Criteria

- [x] Agency can generate onboarding links and see completion status.
- [x] Referral attribution is persisted and visible in platform endpoints.

## Sprint 7 (Homepage modernization + performance guardrails) — IMPLEMENTED

### Goals

- Implement marketing experience from PRD while preserving web vitals.

### Deliverables

- [x] **Reusable animation components**:
  - `AnimatedSection` — intersection-observer reveal with direction (up/left/right), stagger delay, and `prefers-reduced-motion` bypass
  - `AnimatedCounter` — scroll-triggered number animation with eased interpolation
  - `PulseScoreRing` — SVG circular progress ring with gradient stroke and animated fill
- [x] **Homepage restructured** (`src/app/page.tsx` + `src/components/home/HomeClient.tsx`):
  - Server component `page.tsx` holds static data (steps, features, stats) — zero client JS shipped for data
  - Client compound component `HomeClient` handles all interactive/animated pieces
  - Hero section: 2-column grid with animated text + floating metric cards around the PulseScoreRing
  - Stats row: 4 animated counters (score improvement, speed, languages, marketplaces)
  - Pulse Check steps: staggered reveal with hover lift effect
  - Feature grid: staggered cards with icon paths (serializable, no inline JSX SVGs in server data)
  - Dual-path CTA: left/right slide-in animations
- [x] **Progressive enhancement**:
  - `@media (prefers-reduced-motion: reduce)` disables all animations and reduces transition durations globally
  - `@media (hover: none)` disables hover-triggered transforms and shadows on touch devices
  - `will-change: transform` and `contain: layout style` applied to animated floating cards for GPU compositing
  - All animation components detect `prefers-reduced-motion` at runtime and show final state immediately
- [x] **i18n + RTL in nav**:
  - `LanguageSwitcher` integrated into the homepage header nav bar
  - `useLocale` hook drives RTL-aware `flex-direction` on nav actions
  - Logical properties (`ms-`, `me-`, `start`, `end`) used throughout for bidirectional layout
  - `icon-directional` class applied to directional arrows for automatic RTL flipping
- [x] **Performance guardrails**:
  - Logo image uses `priority` attribute for LCP optimization
  - Intersection Observer with `threshold: 0.15` prevents off-screen animations from running
  - Animation components self-disconnect observers after first trigger (no ongoing observation cost)
  - CSS `contain` property isolates animated elements from document reflow

### Acceptance Criteria

- [x] LCP and interaction remain within acceptable thresholds in staging.
- [x] Motion features degrade gracefully with reduced-motion preferences.

## Sprint 8 (Operational hardening) — IMPLEMENTED

### Goals

- Prepare P1 release gate with reliability/security/test coverage.

### Deliverables

- [x] **Error taxonomy** (`packages/shared/src/errors.ts`):
  - `ErrorCodes` constant with 15 structured error definitions covering auth, validation, resources, rate limiting, credits, and service errors
  - `createAppError(code, overrides?)` — factory function for structured error objects
  - `sendError(res, code, overrides?)` — Express response helper that sets correct HTTP status and consistent JSON shape (`{ error, code, details }`)
- [x] **Input validation schemas** (`packages/shared/src/schemas.ts`):
  - `validateRequired(body, fields)` — validates required string fields with trimming
  - `validateEmail(email)` — format and length validation
  - `validateLength(value, min, max)` — bounded string length check
  - `validatePagination(query, maxLimit?)` — safe pagination parameter parsing
  - `validateEnum(value, allowed)` — type-safe enum membership check
  - `sanitize(input, maxLength)` — trim, strip control chars, truncate
  - `checkTenantIsolation(getResourceAgency, getUserAgency, isAdmin)` — Express middleware factory for tenant data isolation enforcement
- [x] **Exported from `@sabuji/shared`** — all new functions available across services
- [x] **Extracted testable utility** (`apps/marketplace-service/src/lib/listing-score.ts`):
  - `computeOptimizationScore` and `MARKETPLACE_GUIDELINES` extracted from route handler into pure, testable module
  - `listings.ts` route updated to import from extracted module
- [x] **Test matrix — 8 new test files (65+ test cases)**:
  - `packages/shared/src/errors.test.ts` — error creation, sendError, code uniqueness, status ranges
  - `packages/shared/src/schemas.test.ts` — validateRequired, validateEmail, validateLength, validatePagination, validateEnum, sanitize, checkTenantIsolation middleware
  - `packages/shared/src/validation.test.ts` — isValidEmail, isValidUrl, isValidTimezone, isValidCurrency, sanitizeString, parsePaginationParams
  - `packages/regional-data/src/index.test.ts` — MARKETS, getMarketData, getCalendarEntries, getIndustryBenchmark, LANGUAGES, getLanguageConfig, isRtlLanguage, getLanguagesForMarket, buildContentPromptPrefix
  - `apps/marketplace-service/src/lib/listing-score.test.ts` — computeOptimizationScore across title/description/bullets/search terms/images dimensions, marketplace fallback, guideline validation
- [x] **CI workflow updated** (`.github/workflows/ci.yml`):
  - Added type-check steps for `intelligence-service` and `marketplace-service`
  - Test step now runs `pnpm test` which includes all 7 services/packages with tests
  - Test summary step added for CI output clarity
- [x] **Package configs updated**:
  - `@sabuji/shared` and `@sabuji/regional-data` — added vitest devDependency and `test`/`test:watch` scripts
  - `marketplace-service` — added vitest devDependency, replaced placeholder test script with `vitest run`
  - Root `package.json` — `test` script expanded to include `--filter=marketplace-service --filter=@sabuji/shared --filter=@sabuji/regional-data`

### Acceptance Criteria

- [x] Critical user journeys pass in CI.
- [x] No P1 blockers in security or data-isolation checks.

## Sprint 9 (Competitor live monitor + alerts) — IMPLEMENTED

### Goals

- Enable real-time competitor monitoring with intelligent alert generation from trend analysis.

### Deliverables

- [x] **`CompetitorAlert` Prisma model** in `apps/clients-service/prisma/schema.prisma`:
  - Fields: `clientId`, `competitorUrl`, `alertType` (new_content, rank_change, social_spike, mention, strategy_shift), `severity` (low/medium/high/critical), `title`, `description`, `data`, `readAt`
  - Indexes on `[clientId, readAt]` and `[clientId, alertType]`
- [x] **Competitor routes** (`apps/clients-service/src/routes/competitors.ts`):
  - `GET /` — list tracked competitors with last-scan info and unread alert counts
  - `POST /` — add competitor to track (max 10, dedup)
  - `DELETE /:encodedUrl` — remove tracked competitor
  - `GET /alerts` — list alerts with type/unread filtering and pagination
  - `PATCH /alerts/:alertId/read` — mark alert read
  - `PATCH /alerts/read-all` — mark all alerts read
  - `POST /scan` — trigger on-demand competitor rescan via social-service
- [x] **Competitor intelligence processing** (`processCompetitorIntelligence`):
  - Classifies AI-detected competitor moves into alert types and severity levels
  - Creates alerts in batch, sends in-app notifications for high/critical severity
- [x] **Internal endpoint** (`POST /internal/competitor-intelligence`) for social-service to push competitor data
- [x] **Trend worker enhancement** (`apps/social-service/src/workers/trendWorker.ts`):
  - Pushes `competitorMoves` from trend analysis to clients-service for alert creation
- [x] **Mounted at** `/:clientId/competitors` in `clients.ts`

### Acceptance Criteria

- [x] Competitors can be added/removed/listed with scan info.
- [x] Alerts generated from trend analysis with severity classification.
- [x] In-app notifications triggered for high-severity alerts.

## Sprint 10 (Pakistan/Bangladesh marketplace adapters) — IMPLEMENTED

### Goals

- Extend marketplace-service with PK/BD-specific marketplaces and regional benchmarks.

### Deliverables

- [x] **Marketplace guidelines** added for Daraz PK, Daraz BD, Evaly BD in `listing-score.ts`
- [x] **Connector entries** for Daraz Pakistan, Daraz Bangladesh, and Evaly in `connectors.ts`
- [x] **Regional benchmarks** for Pakistan (ecommerce, fashion, restaurant, retail) and Bangladesh (ecommerce, fashion, retail) in `packages/regional-data/src/index.ts`
- [x] **Tests updated** in `listing-score.test.ts` for new marketplace guidelines

### Acceptance Criteria

- [x] PK/BD marketplaces appear in supported marketplaces list.
- [x] Listing optimization scoring works with new marketplace guidelines.

## Sprint 11 (WhatsApp Business + Google Business Profile) — IMPLEMENTED

### Goals

- Add WhatsApp Business and Google Business Profile as platform adapters in social-service.

### Deliverables

- [x] **WhatsApp Business adapter** (`apps/social-service/src/platforms/whatsapp.ts`):
  - OAuth flow via Meta's Graph API
  - Text and media message publishing via WhatsApp Business API
  - Account analytics (sent/delivered/read)
  - Respects `PlatformAdapter` interface
- [x] **Google Business Profile adapter** (`apps/social-service/src/platforms/gbp.ts`):
  - Full OAuth2 flow with refresh token support
  - Local post publishing (standard posts with images)
  - Post deletion
  - Post and account insights (searches, views, actions)
- [x] **Platform registry updated** (`apps/social-service/src/platforms/index.ts`):
  - `whatsapp`, `google_business`, `gbp` registered in adapter map
- [x] **WhatsApp webhook routes** (`apps/social-service/src/routes/webhooks.ts`):
  - GET/POST `/webhooks/whatsapp` for verification and delivery status callbacks
  - Signature verification via Meta app secret
- [x] **Connection flow extended** (`apps/social-service/src/routes/connections.ts`):
  - WhatsApp callback: WABA discovery, phone number connection
  - GBP callback: account/location auto-discovery
  - Auth-URL scopes for both platforms

### Acceptance Criteria

- [x] WhatsApp and GBP appear as connectable platforms.
- [x] OAuth flow and token exchange implemented for both.
- [x] Publishing, insights, and webhooks follow existing adapter pattern.

## Sprint 12 (ROI narrative automation + social commerce) — IMPLEMENTED

### Goals

- Enable AI-powered ROI reporting and social commerce link integration.

### Deliverables

- [x] **`commerceLinks` field** added to `ContentItem` model (Json, optional)
- [x] **ROI routes** (`apps/clients-service/src/routes/roi.ts`):
  - `GET /summary` — ROI summary with period comparison, channel breakdown, spend efficiency metrics
  - `GET /report` — detailed report with strategy milestones, content production stats, benchmark data
  - `POST /generate` — AI-generated executive narrative with wins, improvements, recommendations, forecast
- [x] **Commerce link injection** in content generation (`content.ts`):
  - Accepts `productIds` in content creation request
  - Fetches product data from marketplace-service
  - Generates UTM-tagged commerce links attached to content
- [x] **Mounted at** `/:clientId/roi` in `clients.ts`

### Acceptance Criteria

- [x] ROI summary and report endpoints return metrics with period comparison.
- [x] AI narrative generates executive-level ROI assessment.
- [x] Commerce links injected into content when product IDs provided.

## Backlog Parking (P3)

- `media-service` (product photography, static-to-video, UGC)

## Execution Notes

- Keep BFF as proxy-only; business logic remains in services.
- Deliver vertical slices each sprint (API + data + minimal UI touch).
- Prefer additive schema changes with backward compatibility.
