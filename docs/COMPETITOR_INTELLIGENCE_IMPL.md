# Competitor Intelligence: Implementation Instructions

> **For Composer 2** — Implement Auto-Discover Geographic Competitors + Competitor Analysis UX Improvements.
> Read this entire document before writing any code. Follow the order specified.

---

## CONTEXT: Current Architecture

### How competitors work today

1. Discovery chat (`src/components/discovery/DiscoveryChat.tsx` line 91) asks: "Who are your main competitors? List 3-5 (comma-separated)" — a bare text input
2. Answer is stored as `competitorWebsites: string[]` on `Client` model (`apps/clients-service/prisma/schema.prisma` line 41)
3. Pulse engine (`apps/clients-service/src/lib/pulse-engine.ts` lines 662-900) crawls up to 5 valid `http://` URLs using `scanCompetitorWebsite` from `apps/clients-service/src/lib/competitor-scanner.ts`
4. Extracts: SEO score, page title, tech indicators, social profile URLs, follower counts
5. Stores snapshots in `ClientSiteAnalysis` model (type: "competitor")
6. Competitor CRUD routes: `apps/clients-service/src/routes/competitors.ts` (GET/POST/DELETE + scan + alerts)
7. Frontend displays flat text cards in `src/app/dashboard/[clientId]/page.tsx` lines 1524-1587

### Key data already available on Client but NOT used for competitor discovery

```
Client.industry          → e.g. "Restaurant"
Client.businessLocation  → e.g. "Dubai, UAE"
Client.targetGeographies → e.g. ["UAE", "KSA"]
Client.targetAudience    → e.g. "Young professionals 25-40 in Dubai"
Client.businessName      → e.g. "Salt Bae Dubai"
Client.businessDescription → full text
```

### Existing patterns to follow

- AI calls: use `runWithAiFallback(agencyId, purpose, callback)` from `apps/clients-service/src/lib/ai.ts` (same pattern as `discovery.ts` follow-ups and `pulse-engine.ts` narrative)
- Google CSE: use `resolveSetting("GOOGLE_CSE_API_KEY")` and `resolveSetting("GOOGLE_CSE_CX")` from `apps/clients-service/src/lib/platform-settings.ts` (same pattern as `online-footprint.ts`)
- Market inference: use `getClientMarket()` from `apps/clients-service/src/lib/pulse-engine.ts` (already exported)
- Auth: competitor routes use `ensureAgencyWrite` middleware (see existing `competitors.ts`)
- Frontend fetch: use `useDashboardFetch()` hook (same as all dashboard pages)
- Charts: use `recharts` (already imported in brand hub page — `RadarChart`, `Radar`, `PolarGrid`, `PolarAngleAxis`, `BarChart`, `Bar`, etc.)
- Score visualization: reuse `ScoreRing` component defined in `src/app/dashboard/[clientId]/page.tsx`
- Toasts: use `toast` from `sonner`

---

## PART 1: Backend — Auto-Discover Geographic Competitors

### Task 1.1: Add `POST /clients/:clientId/competitors/suggest` endpoint

**File:** `apps/clients-service/src/routes/competitors.ts`

Add a new route AFTER the existing `POST /scan` route. This endpoint:

1. Loads the client's profile (businessName, industry, businessLocation, targetGeographies, targetAudience, businessDescription, competitorWebsites)
2. Infers market using `getClientMarket()`
3. Calls the LLM with a geography-aware prompt that:
   - Takes the brand's industry + location + target markets + audience
   - Asks for 5-8 real, active competitors in the SAME geographic market(s)
   - Prioritizes: (a) direct competitors in same city/region, (b) same target audience in same market, (c) regional players across target geographies
   - Explicitly says: "Do NOT suggest global brands unless they have a strong local presence in [location]"
   - Returns JSON: `{ "competitors": [{ "name": string, "websiteUrl": string, "reasoning": string, "market": string }] }`
4. Optionally verifies each suggested URL via Google CSE (if API keys configured):
   - Query: `"${name}" ${industry} ${location}`
   - If CSE returns results with matching domain, mark as `verified: true`
   - If no CSE keys, skip verification and return suggestions as `verified: false`
5. Filters out any competitors already in `client.competitorWebsites`
6. Returns: `{ suggestions: Array<{ name, websiteUrl, reasoning, market, verified }> }`

Use `runWithAiFallback(agencyId, "competitor_suggest", ...)` for the LLM call. Use `aiRateLimit("competitor_suggest")` middleware on the route.

Handle graceful fallback: if AI is not configured (`AiConfigError`), return `{ suggestions: [], error: "AI not configured" }`.

### Task 1.2: Extend `CompetitorPulseRow` with geographic context

**File:** `apps/clients-service/src/lib/pulse-engine.ts`

Add `market?: string` field to the `CompetitorPulseRow` type (around line 675). When building each competitor entry, set `market` by calling `getClientMarket()` on the competitor's location if available, or default to the client's own market.

Update the `competitorDigest` string builder (around line 895) to include market context:

```typescript
// Change from:
`${c.host}: SEO ${c.seoScore}/100 ...`
// To:
`${c.host} (market: ${c.market ?? clientMarket}): SEO ${c.seoScore}/100 ...`
```

---

## PART 2: Backend — Richer Competitor Data Mining

### Task 2.1: Enhance `competitor-scanner.ts` with new signals

**File:** `apps/clients-service/src/lib/competitor-scanner.ts`

**A. Add to `PageSnapshot` interface:**

```typescript
estimatedContentCount: number;
conversionSignals: string[];
```

**B. Add to `CompetitorScanResult` interface:**

```typescript
responseTimeMs: number;
pageSizeKb: number;
```

**C. In `parsePageSnapshot()`, add content count extraction:**

Count elements that suggest blog/article content: `<article>` tags, elements with class containing "post" or "blog" or "article", JSON-LD `BlogPosting` or `Article` schema. Set `estimatedContentCount` to the count.

**D. In `parsePageSnapshot()`, add conversion signal detection:**

Detect these patterns in the HTML and add matching strings to `conversionSignals`:
- `calendly.com` or `calendly` → "calendly"
- `typeform.com` → "typeform"  
- `hubspot` or `hs-script` → "hubspot"
- `intercom` or `intercomSettings` → "intercom"
- `drift` or `drift.com` → "drift"
- `crisp.chat` or `$crisp` → "crisp"
- `tawk.to` → "tawk"
- Links containing "pricing" or "demo" or "free-trial" → "pricing-page" / "demo-cta" / "free-trial"
- `<form` with email-like inputs → "newsletter-form"

**E. In `scanCompetitorWebsite()`, measure response time and page size:**

Wrap the `fetch` call to record `Date.now()` before and after. Calculate `responseTimeMs`. Get page size from response body length / 1024 for `pageSizeKb`.

Return these new fields in the `CompetitorScanResult`.

### Task 2.2: Extend `CompetitorPulseRow` with new fields

**File:** `apps/clients-service/src/lib/pulse-engine.ts`

Add to `CompetitorPulseRow` type:

```typescript
estimatedContentCount?: number;
conversionSignals?: string[];
responseTimeMs?: number;
pageSizeKb?: number;
headingKeywords?: string[];
keywordGaps?: string[];  // keywords they target that you don't
```

In the scan task builder (around line 751), populate the new fields from the scanner result.

**Heading keyword diff logic:** After all competitor scans complete, extract the top keywords from each competitor's `headings[]` (split on spaces, filter stop words, lowercase). Compare against the client's own site headings (from `ClientSiteAnalysis` where `type: "client"`). Populate `keywordGaps` with keywords that appear in competitor headings but not yours.

### Task 2.3: Pass enriched data to pulse report

**File:** `apps/clients-service/src/lib/pulse-engine.ts`

The `competitorAnalysis` array stored in `pulseReport` (around line 1307) already includes the full `CompetitorPulseRow[]`. The new fields will flow through automatically since they're on the same type. Ensure the TypeScript interface in `src/app/dashboard/[clientId]/page.tsx` (lines 133-144) is updated to include the new optional fields.

---

## PART 3: Frontend — Discovery Chat Competitor Suggestions

### Task 3.1: Add suggestion fetching to DiscoveryChat

**File:** `src/components/discovery/DiscoveryChat.tsx`

Add state: `competitorSuggestions`, `suggestionsLoading`, `selectedSuggestions`.

After the user answers the `industry` question AND either `businessLocation` or `targetGeographies` is in the profile, fire a background fetch to `POST /api/clients/${clientId}/competitors/suggest` (only if `clientId` exists — the brand has already been created or is being resumed).

Store the response in `competitorSuggestions`.

### Task 3.2: Replace competitors input with selection UI

**File:** `src/components/discovery/DiscoveryChat.tsx`

When the current question is `competitors` (id === 'competitors'), instead of the standard text input, render a custom competitor selection panel:

**If suggestions are loading:** Show a subtle shimmer/skeleton with "Finding competitors in your market..."

**If suggestions are available:** Show a card for each suggestion:
- Checkbox (checked by default for top 3-5)
- Business name (bold)
- Website URL (small, truncated)
- 1-line reasoning in slate text
- Market badge pill (e.g., "UAE", "KSA")
- Verified checkmark if CSE verified

Below the suggestions, show an "Add manually" input where the user can type additional competitor URLs.

A "Confirm" button at the bottom collects all selected suggestions + manual entries and calls `applyAnswerToProfile` with the comma-joined result.

**If no suggestions** (AI not configured or error): Fall back to the existing text input with a note: "Enter competitor websites (comma-separated)"

---

## PART 4: Frontend — Competitive Landscape UX Redesign

### Task 4.1: Update `competitorAnalysis` TypeScript interface

**File:** `src/app/dashboard/[clientId]/page.tsx`

Update the `competitorAnalysis` type definition (around lines 133-144) to include the new fields:

```typescript
competitorAnalysis?: Array<{
  url: string;
  host: string;
  seoScore: number | null;
  title: string | null;
  techStack: string[];
  crawlOk: boolean;
  error?: string;
  socialProfiles: Array<{ platform: string; handle: string; profileUrl: string; followers: number | null }>;
  vsYourWebsite?: { yourSeoScore: number; competitorSeoScore: number; delta: number };
  followerComparison?: Array<{ platform: string; yours: number; theirs: number; delta: number }>;
  // New fields
  market?: string;
  estimatedContentCount?: number;
  conversionSignals?: string[];
  responseTimeMs?: number;
  pageSizeKb?: number;
  headingKeywords?: string[];
  keywordGaps?: string[];
}>;
```

### Task 4.2: Add Competitive Scorecard Summary

At the TOP of the competitive landscape section (before the individual cards), add 3 summary stat cards in a grid:

1. **Competitors Analyzed** — count of `competitorAnalysis` entries where `crawlOk === true` / total entries
2. **You're Winning** — count how many competitors have a LOWER seoScore than yours, plus platforms where your followers > theirs. Show the count with a green trophy icon.
3. **Attention Needed** — count where competitors outperform you (higher SEO, more followers on any platform). Show with an amber alert icon.

Style: Use the same card pattern from the listening overview stat cards (gradient icon badges, hover effects, bold numbers).

### Task 4.3: Add Competitive Radar Chart

Below the scorecard, add a `RadarChart` from recharts showing your brand overlaid against competitors across 5 normalized dimensions:

- **SEO**: your `seoHealth` score vs competitor `seoScore` (normalize both to 0-100)
- **Social Reach**: your total followers vs competitor total followers (normalize: best = 100)
- **Content**: your `contentQuality` score vs competitor `estimatedContentCount` (normalize)
- **Tech Readiness**: count of your tech indicators vs theirs (normalize)
- **Brand**: your `brandVoiceConsistency` score vs 50 (neutral for competitors since we can't measure their brand voice)

Use indigo fill for "You" and slate fill for each competitor. Show in a `ResponsiveContainer` with height 320px.

If `competitorAnalysis` has fewer than 2 crawled entries, hide the radar chart.

### Task 4.4: Add SEO Head-to-Head Bar Chart

Below the radar chart, add a horizontal `BarChart` comparing SEO scores:

- One bar per entity (Your brand + each competitor)
- Your bar: indigo color
- Competitor bars: color-coded — green if your score is higher (you're winning), rose if their score is higher (attention needed)
- Show score labels on each bar
- Height: 200px + 40px per competitor

### Task 4.5: Add Social Audience Comparison Grid

If any competitor has `followerComparison` data, show a visual comparison grid:

- Columns: one per social platform (Instagram, X, LinkedIn, TikTok, YouTube, Facebook)
- Rows: "You" row at top (indigo background), then one row per competitor
- Each cell: proportional bar width relative to the max follower count in that column + the number formatted (1.2K, 45K, etc.)
- Color the bars: indigo for you, slate for competitors. Add a green/red arrow icon showing if you're ahead or behind.

### Task 4.6: Add Tech Stack Comparison Matrix

Show a matrix/table grid:

- Rows: all unique tech indicators across you + all competitors (schema.org, google-analytics, facebook-pixel, hotjar, microsoft-clarity, etc.)
- Columns: "You" + each competitor hostname
- Cells: green checkmark if present, gray dash if absent
- Header: each column shows the hostname or "You" with a mini avatar/badge

Your tech stack comes from `client.pulseReport.onlineFootprint` or the client's own `ClientSiteAnalysis` tech indicators. Competitors come from `competitorAnalysis[].techStack`.

### Task 4.7: Redesign Individual Competitor Cards

Replace the current flat text cards with richer cards:

**Card header:**
- Left: competitor's og:image as a small thumbnail (32x32, rounded, with fallback to first letter avatar). The `ogImage` is stored in `ClientSiteAnalysis` but is NOT currently in `CompetitorPulseRow` — you'll need to add it to the pulse engine output.
- Center: hostname (bold), full URL below (small, truncated), market badge pill
- Right: mini `ScoreRing` showing their SEO score (size=48)

**Card body (expandable — collapsed by default):**
- Win/loss badges: for each dimension where data exists, show a pill: "SEO: You +12" (green) or "SEO: Them +8" (rose)
- Performance: "Page loads in ~1.2s · 245 KB" (if `responseTimeMs` and `pageSizeKb` available)
- Content signals: "~15 blog posts detected" (if `estimatedContentCount > 0`)
- Conversion tools: pills for each `conversionSignals` entry (e.g., "HubSpot", "Calendly", "Newsletter form")
- Keyword gaps: if `keywordGaps` has entries, show "Keywords they target that you don't: [list]"
- Social profiles: grid of platform pills with handles and follower counts
- Tech stack: inline pills

Use a chevron toggle to expand/collapse each card.

### Task 4.8: Add "Find Competitors" CTA

When `competitorAnalysis` is empty or has < 3 entries, show a CTA card at the top of the competitive landscape section:

```
[Icon: magnifying glass + map pin]
"Find competitors in your market"
"Let Sabuji discover competitors operating in your industry and geography."
[Button: "Discover competitors"]
```

On click, call `POST /api/clients/${clientId}/competitors/suggest`. Show a loading state with "Searching for competitors in [market]..."

Display results as selectable cards (same UI as the discovery chat suggestion panel). When the user confirms selections, `POST` each to `/api/clients/${clientId}/competitors` to add them, then trigger a Pulse refresh.

---

## PART 5: Edit Page Enhancement

### Task 5.1: Add "Suggest from my market" button

**File:** `src/app/dashboard/[clientId]/edit/page.tsx`

Find the competitor URL list section. Add a button next to the "Add competitor" input:

```
[Button: sparkle icon + "Suggest from my market"]
```

On click, call the suggest endpoint, show results in a dropdown/popover with checkboxes, and add selected ones to the list.

---

## IMPLEMENTATION ORDER

Execute in this exact order to avoid dependency issues:

1. **Task 2.1** — Backend scanner enhancements (no breaking changes)
2. **Task 2.2 + 2.3** — Pulse engine type extensions
3. **Task 1.1** — Suggest endpoint
4. **Task 1.2** — Geographic context in pulse engine
5. **Task 4.1** — Frontend type updates
6. **Task 4.2** — Scorecard summary cards
7. **Task 4.3** — Radar chart
8. **Task 4.4** — SEO bar chart
9. **Task 4.5** — Social audience grid
10. **Task 4.6** — Tech matrix
11. **Task 4.7** — Card redesign
12. **Task 4.8** — Find competitors CTA
13. **Task 3.1 + 3.2** — Discovery chat suggestions
14. **Task 5.1** — Edit page suggest button

After all tasks, run `npx tsc --noEmit` to verify zero TypeScript errors.

---

## DESIGN GUIDELINES

- Use the existing indigo/violet/slate color scheme
- Gradient accents: `from-indigo-500 via-violet-500 to-fuchsia-500` for section headers
- Cards: `rounded-2xl border border-slate-200 bg-white shadow-sm`
- Stat cards: include icon badges with gradient backgrounds + hover scale effects
- Charts: use `#4f46e5` (indigo-600) for "You", `#64748b` (slate-500) for competitors, `#10b981` (emerald-500) for wins, `#f43f5e` (rose-500) for losses
- Radar chart: `fillOpacity={0.15}` for area fills, `strokeWidth={2}`
- All new sections should have smooth `transition-all` on hover states
- Expandable cards: use a `useState<Set<number>>` for expanded card indices
- Responsive: 1 column on mobile, 2-3 on desktop for grids
