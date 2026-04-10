# Sabuji UX Enhancement -- Implementation Guide

> **Purpose**: This document is a task-by-task implementation spec for all 18 UX recommendations. Each task includes the exact files to modify, what to change, and code patterns to follow. Designed for a fast model to execute sequentially while Opus reviews.

---

## Architecture Context

- **Frontend**: Next.js 14 App Router at `src/app/`
- **Backend**: Three Express micro-services under `apps/` (auth-service, clients-service, platform-service)
- **Styling**: Tailwind CSS (no component library -- all hand-rolled)
- **State**: Per-page `useState` + `useDashboardFetch()` for API calls
- **Toasts**: `sonner` via `toast.success()` / `toast.error()`
- **Icons**: Inline SVG paths (no icon library)
- **Shared UI**: `src/components/ui/` (Skeleton, CollapsibleSection, SafeImg, PasswordInput, IndustryMultiSelect, Breadcrumb)

---

## TASK 1: Auto-Login After Signup (P0)

**Goal**: After successful signup, automatically log the user in and redirect to the welcome page instead of dumping them at `/auth/login`.

### Files to modify

1. **`src/app/auth/signup/page.tsx`** (lines 44-57)

**Current behavior** (line 57):
```typescript
router.push('/auth/login');
```

**Change**: After the successful signup POST, immediately call `/api/auth/login` with the same email/password, store the token via `/api/login` (which sets the session cookie), then redirect to `/dashboard/welcome`.

```typescript
// After successful signup response:
const loginRes = await fetch('/api/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password }),
});
if (loginRes.ok) {
  router.push('/dashboard/welcome');
} else {
  // Fallback: send to login page if auto-login fails
  router.push('/auth/login');
}
```

2. **`src/app/dashboard/welcome/page.tsx`** -- Replace the redirect with a proper welcome page

**Current** (entire file is 5 lines -- just redirects to `/dashboard`):
```typescript
import { redirect } from "next/navigation";
export default function WelcomePage() { redirect("/dashboard"); }
```

**Replace with**: A `'use client'` welcome page containing:
- A greeting header: "Welcome to {brandLabel}!"
- A 3-step setup checklist card:
  1. "Add your first brand" -- link to `/dashboard/clients/new` -- check if user has clients via `GET /api/clients`
  2. "Run your first Pulse scan" -- shown after brand exists
  3. "Review your strategy" -- shown after Pulse exists
- A "Skip to dashboard" link at the bottom
- Use the same styling patterns as `src/app/dashboard/page.tsx` (rounded-3xl cards, indigo gradients, slate text)
- Fetch session via `useDashboardFetch('/api/auth/session')` for the user name
- Fetch clients via `useDashboardFetch('/api/clients')` to determine checklist state
- If all 3 steps complete, auto-redirect to `/dashboard`

**Layout**: The welcome page lives inside `src/app/dashboard/` so it inherits the dashboard layout with sidebar. This is intentional -- the user should see the full dashboard shell.

### Verification
- Sign up with a new account. You should land on `/dashboard/welcome` with the checklist visible. Clicking "Add your first brand" should navigate to `/dashboard/clients/new`.

---

## TASK 2: Make Discovery Deferrable (P0)

**Goal**: Let users reach Pulse results in under 2 minutes by making the Discovery chat optional during brand creation.

### Files to modify

1. **`src/app/dashboard/clients/new/page.tsx`**

This is the multi-step brand onboarding wizard. Currently the flow is:
Basic Info -> Discovery Chat -> Pulse Preview -> Done

**Change**: Add a "Skip Discovery" button visible during the Discovery step. When clicked:
- Skip directly to the Pulse Preview step (or trigger Pulse scan immediately)
- Store a flag `discoverySkipped: true` on the client so we can prompt later

Look for the step rendering logic. Add a secondary button next to "Continue" in the discovery step:

```tsx
<button
  type="button"
  onClick={() => {
    // Skip to next step (pulse preview or completion)
    setStep(nextStepAfterDiscovery);
  }}
  className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-800 transition-colors"
>
  Skip for now -- I'll do this later
</button>
```

Also add a dismissible banner on the client detail page (in `src/app/dashboard/[clientId]/page.tsx`) when `client.onboardingStatus` indicates discovery was skipped:

```tsx
{client.onboardingStatus === 'discovery_skipped' && !discoveryBannerDismissed && (
  <div className="mb-4 p-4 bg-indigo-50 border border-indigo-200 rounded-2xl flex items-center justify-between">
    <div>
      <p className="text-sm font-medium text-indigo-800">Complete brand discovery for better results</p>
      <p className="text-xs text-indigo-600 mt-0.5">Answer a few questions so AI can build a tailored strategy.</p>
    </div>
    <div className="flex items-center gap-2">
      <Link href={`/dashboard/clients/new?clientId=${clientId}`} className="px-3 py-1.5 bg-indigo-600 text-white text-xs font-medium rounded-lg hover:bg-indigo-700">
        Start discovery
      </Link>
      <button onClick={() => setDiscoveryBannerDismissed(true)} className="text-indigo-400 hover:text-indigo-600">
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
      </button>
    </div>
  </div>
)}
```

---

## TASK 3: Pulse Summary Default View (P0)

**Goal**: Show a simplified "Pulse Summary" by default with only: Score ring, Executive Summary narrative, and Top 3 Actions. Add a toggle to expand the full report.

### Files to modify

1. **`src/app/dashboard/[clientId]/page.tsx`** -- the Pulse section (starts around line 930+)

**Changes**:

a) Add a state variable near the other state declarations (around line 740):
```typescript
const [showFullReport, setShowFullReport] = useState(false);
```

b) Find the `#pulse-report-content` section. Wrap the detailed sections (everything after narrative + scan coverage) in a conditional:

```tsx
{/* Always visible: Score hero + Executive Summary + Top 3 Actions */}
<div className="...">
  {/* Score ring + dimension chips -- KEEP AS IS */}
  {/* Executive Summary narrative -- KEEP AS IS */}
  
  {/* NEW: Top 3 Actions card */}
  {client.pulseReport.improvements && (
    <div className="mt-6 p-5 bg-gradient-to-br from-amber-50 to-orange-50 rounded-2xl border border-amber-200">
      <h3 className="text-sm font-semibold text-amber-900 mb-3">Top Actions to Improve Your Score</h3>
      <ol className="space-y-2">
        {(() => {
          const imp = client.pulseReport.improvements;
          const allItems = [
            ...(Array.isArray(imp.website) ? imp.website : []),
            ...(Array.isArray(imp.social) ? imp.social : []),
            ...(Array.isArray(imp.brand) ? imp.brand : []),
          ].slice(0, 3);
          return allItems.map((item, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="flex-shrink-0 w-5 h-5 bg-amber-200 text-amber-800 rounded-full flex items-center justify-center text-xs font-bold mt-0.5">{i + 1}</span>
              <div>
                <p className="text-sm font-medium text-slate-800">{typeof item === 'string' ? item : item.area}</p>
                {typeof item !== 'string' && item.recommendation && (
                  <p className="text-xs text-slate-600 mt-0.5">{item.recommendation}</p>
                )}
              </div>
            </li>
          ));
        })()}
      </ol>
    </div>
  )}
</div>

{/* Toggle button */}
<button
  onClick={() => setShowFullReport(!showFullReport)}
  className="mt-4 w-full py-2.5 text-sm font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors flex items-center justify-center gap-2"
>
  {showFullReport ? 'Hide Full Report' : 'Explore Full Report'}
  <svg className={`w-4 h-4 transition-transform ${showFullReport ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
  </svg>
</button>

{/* Detailed sections -- only shown when expanded */}
{showFullReport && (
  <>
    {/* Scan coverage */}
    {/* Online footprint */}
    {/* Competitive landscape */}
    {/* Social reach */}
    {/* Content flaws */}
    {/* Areas to strengthen */}
    {/* Strengths/Weaknesses/Improvements grid */}
    {/* Brand assets crawled */}
  </>
)}
```

The sections to wrap inside `showFullReport` are:
- Scan Coverage checklist
- Online Footprint & Mentions (the grouped cards)
- `<CompetitiveLandscapeSection />`
- Social reach grid
- Content flaws list
- Areas to strengthen
- 3-column strengths/weaknesses/improvements
- Brand assets crawled

The sections that stay always visible:
- Score ring + dimension bars (Website/Social/Brand chips)
- Pulse Trend chart
- Executive Summary (`narrative`)
- NEW Top 3 Actions card

---

## TASK 4: Getting Started Progress Card (P1)

**Goal**: Add a persistent "Getting Started" checklist card to the main dashboard (`/dashboard`).

### Files to modify

1. **`src/app/dashboard/page.tsx`** -- Add after the Stats Grid (line ~170), before Quick Actions

**Implementation**: Create an inline checklist component. Each step has a label, description, completion check, and action link.

```tsx
{/* Getting Started -- show only if fewer than all 5 steps complete */}
{(() => {
  const steps = [
    {
      id: 'brand',
      label: 'Add your first brand',
      description: 'Create a brand profile to get started',
      done: clients.length > 0,
      href: '/dashboard/clients/new',
      action: 'Add brand',
    },
    {
      id: 'pulse',
      label: 'Run a Pulse scan',
      description: 'Get a health score for your brand',
      done: clients.some(c => c.presenceScore != null && c.presenceScore > 0),
      href: clients[0] ? `/dashboard/${clients[0].id}` : '#',
      action: 'Run Pulse',
    },
    {
      id: 'strategy',
      label: 'Generate a strategy',
      description: 'AI builds a 90-day marketing plan',
      done: clients.some(c => c.marketingStrategy != null),
      href: clients[0] ? `/dashboard/${clients[0].id}?tab=strategy` : '#',
      action: 'Generate',
    },
    {
      id: 'content',
      label: 'Create first content',
      description: 'Schedule a post from your calendar',
      done: totalContent > 0,
      href: clients[0] ? `/dashboard/${clients[0].id}?tab=studio` : '#',
      action: 'Create',
    },
  ];
  const allDone = steps.every(s => s.done);
  const progress = steps.filter(s => s.done).length;
  if (allDone) return null;
  return (
    <div className="mb-8 rounded-2xl border border-indigo-100 bg-white/90 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Getting Started</h2>
          <p className="text-sm text-slate-500 mt-0.5">{progress} of {steps.length} complete</p>
        </div>
        <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full bg-indigo-500 rounded-full transition-all" style={{ width: `${(progress / steps.length) * 100}%` }} />
        </div>
      </div>
      <div className="divide-y divide-slate-100">
        {steps.map((step) => (
          <div key={step.id} className="px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center ${step.done ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-400'}`}>
                {step.done ? (
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                ) : (
                  <span className="text-xs font-bold">{steps.indexOf(step) + 1}</span>
                )}
              </div>
              <div>
                <p className={`text-sm font-medium ${step.done ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{step.label}</p>
                <p className="text-xs text-slate-400">{step.description}</p>
              </div>
            </div>
            {!step.done && (
              <Link href={step.href} className="px-3 py-1.5 text-xs font-medium bg-indigo-50 text-indigo-600 rounded-lg hover:bg-indigo-100 transition-colors">
                {step.action}
              </Link>
            )}
          </div>
        ))}
      </div>
    </div>
  );
})()}
```

Place this between the Stats Grid section (ends ~line 169) and Quick Actions section (starts ~line 172).

---

## TASK 5: Simplify Sidebar (P1)

**Goal**: Reduce from 6 nav groups to 4. Rename workspace "Channels" to "Connected Accounts".

### Files to modify

1. **`src/components/navigation/DashboardSidebar.tsx`**

**Current groups** (lines 33-97):
- Admin (conditional)
- Core: Dashboard, Channels, Brands
- Content: Media Library
- Intelligence: Market Intelligence, Pulse Leaderboard, Social Listening
- Manage: Ad Manager, Team Hub, Webhooks
- Account: Credits & Plans, API Interface, Referrals, Support, Settings

**New structure** (4 groups):

```typescript
const groups: NavGroup[] = [
  ...(isPlatformAdmin ? [{ label: 'Admin', items: [/* Platform admin -- unchanged */] }] : []),
  {
    label: 'Home',
    items: [
      { href: '/dashboard', label: isBusinessMode ? 'My Brand' : 'Pulse Dashboard', iconPath: '...', matchPrefix: false },
      ...(!isBusinessMode
        ? [{ href: '/dashboard/clients', label: 'Brands', iconPath: '...', dataTour: 'nav-clients', matchPrefix: true }]
        : []),
    ],
  },
  {
    label: 'Tools',
    collapsible: true,
    items: [
      { href: '/dashboard/channels', label: 'Connected Accounts', iconPath: '...', matchPrefix: true },
      { href: '/dashboard/library', label: 'Media Library', iconPath: '...', matchPrefix: true },
      { href: '/dashboard/intelligence', label: 'Market Intelligence', iconPath: '...', matchPrefix: false, locked: intelLocked },
      { href: '/dashboard/intelligence/leaderboard', label: 'Pulse Leaderboard', iconPath: '...', matchPrefix: true, locked: intelLocked },
      { href: '/dashboard/listening', label: 'Social Listening', iconPath: '...', matchPrefix: true, locked: listeningLocked },
      ...(isPlatformAdmin || agencyRole != null
        ? [{ href: '/dashboard/ads', label: 'Ad Manager', iconPath: '...', matchPrefix: true, locked: adsLocked }]
        : []),
    ],
  },
  {
    label: 'Settings',
    collapsible: true,
    items: [
      ...(canTeam ? [{ href: '/dashboard/team', label: 'Team Hub', iconPath: '...', dataTour: 'nav-team' }] : []),
      ...(canBilling ? [{ href: '/dashboard/usage', label: 'Credits & Plans', iconPath: '...' }] : []),
      ...(canApiInterface && !isBusinessMode
        ? [{ href: isPlatformAdmin ? '/admin/api-settings' : '/dashboard/api-settings', label: 'API Interface', iconPath: '...' }]
        : []),
      ...(agencyRole != null && !isBusinessMode
        ? [{ href: '/dashboard/webhooks', label: 'Webhooks', iconPath: '...', locked: webhooksLocked }]
        : []),
      ...(!isPlatformAdmin && !isBusinessMode
        ? [{ href: '/dashboard/referrals', label: 'Referrals', iconPath: '...' }]
        : []),
      { href: '/dashboard/support', label: 'Support', iconPath: '...', matchPrefix: true },
      { href: '/dashboard/settings', label: 'Settings', iconPath: '...', dataTour: 'nav-settings' },
    ],
  },
].filter(g => g.items.length > 0);
```

Key changes:
- "Core" renamed to "Home" (Dashboard + Brands only)
- "Content" merged into "Tools" (Library, Intelligence, Listening, Ads, Connected Accounts)
- "Manage" merged into "Settings" (Team, Webhooks, plus old Account items)
- "Account" merged into "Settings"
- "Channels" label changed to "Connected Accounts"

---

## TASK 6: Quick Wins Section in Pulse (P1)

**Goal**: Add a "Quick Wins" card at the top of the Pulse section showing the 3 most impactful actions with one-click CTAs.

### Files to modify

1. **`src/app/dashboard/[clientId]/page.tsx`** -- Inside the Pulse section, above the score ring

**Implementation**: Render a card that analyzes the client data and surfaces actionable items:

```tsx
{/* Quick Wins -- shown when pulse report exists */}
{client.pulseReport && (
  <div className="mb-6 p-5 bg-gradient-to-r from-violet-50 to-indigo-50 rounded-2xl border border-indigo-100">
    <h3 className="text-sm font-semibold text-indigo-900 mb-3 flex items-center gap-2">
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
      Quick Wins
    </h3>
    <div className="space-y-2">
      {/* Dynamically build quick wins based on client state */}
      {(!client.socialHandles || client.socialHandles.length === 0) && (
        <Link href={`/dashboard/${clientId}/edit`}
          className="flex items-center justify-between p-3 bg-white rounded-xl border border-slate-200 hover:border-indigo-300 transition-colors group">
          <div>
            <p className="text-sm font-medium text-slate-800">Connect social accounts</p>
            <p className="text-xs text-slate-500">Add Instagram, YouTube, etc. for better scoring</p>
          </div>
          <span className="text-indigo-500 group-hover:translate-x-0.5 transition-transform">&rarr;</span>
        </Link>
      )}
      {(!client.competitorWebsites || client.competitorWebsites.length === 0) && (
        <Link href={`/dashboard/${clientId}/edit`}
          className="flex items-center justify-between p-3 bg-white rounded-xl border border-slate-200 hover:border-indigo-300 transition-colors group">
          <div>
            <p className="text-sm font-medium text-slate-800">Add competitors</p>
            <p className="text-xs text-slate-500">See how you compare in your market</p>
          </div>
          <span className="text-indigo-500 group-hover:translate-x-0.5 transition-transform">&rarr;</span>
        </Link>
      )}
      {!client.marketingStrategy && (
        <Link href={`/dashboard/${clientId}?tab=strategy`}
          className="flex items-center justify-between p-3 bg-white rounded-xl border border-slate-200 hover:border-indigo-300 transition-colors group">
          <div>
            <p className="text-sm font-medium text-slate-800">Generate a strategy</p>
            <p className="text-xs text-slate-500">AI creates a 90-day plan from your Pulse data</p>
          </div>
          <span className="text-indigo-500 group-hover:translate-x-0.5 transition-transform">&rarr;</span>
        </Link>
      )}
      {!client.websiteUrl && (
        <Link href={`/dashboard/${clientId}/edit`}
          className="flex items-center justify-between p-3 bg-white rounded-xl border border-slate-200 hover:border-indigo-300 transition-colors group">
          <div>
            <p className="text-sm font-medium text-slate-800">Add your website URL</p>
            <p className="text-xs text-slate-500">Enables SEO analysis and online footprint scanning</p>
          </div>
          <span className="text-indigo-500 group-hover:translate-x-0.5 transition-transform">&rarr;</span>
        </Link>
      )}
    </div>
  </div>
)}
```

---

## TASK 7: Floating Help Button with Command Palette (P1)

**Goal**: Add a floating "?" help button (bottom-right) that opens a command palette with quick links.

### Files to create / modify

1. **Create `src/components/ui/HelpButton.tsx`**

```tsx
'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';

const HELP_ITEMS = [
  { label: 'Support & Tickets', href: '/dashboard/support', icon: '...' },
  { label: 'Keyboard Shortcuts', action: 'shortcuts', icon: '...' },
  { label: 'Start Tour', action: 'tour', icon: '...' },
  { label: 'Settings', href: '/dashboard/settings', icon: '...' },
];

export function HelpButton() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  // Keyboard shortcut: Ctrl+/ or Cmd+/ to toggle
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === '/') {
        e.preventDefault();
        setOpen(o => !o);
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  return (
    <div ref={ref} className="fixed bottom-6 right-6 z-50">
      {open && (
        <div className="absolute bottom-14 right-0 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden mb-2">
          <div className="px-4 py-3 border-b border-slate-100">
            <p className="text-sm font-semibold text-slate-900">Help & Resources</p>
            <p className="text-xs text-slate-400 mt-0.5">Cmd+/ to toggle</p>
          </div>
          <div className="py-1">
            {HELP_ITEMS.map((item) =>
              item.href ? (
                <Link key={item.label} href={item.href} onClick={() => setOpen(false)}
                  className="block px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors">
                  {item.label}
                </Link>
              ) : (
                <button key={item.label} onClick={() => { /* handle action */ setOpen(false); }}
                  className="block w-full text-left px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors">
                  {item.label}
                </button>
              )
            )}
          </div>
        </div>
      )}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-12 h-12 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full shadow-lg flex items-center justify-center transition-all hover:scale-105"
        aria-label="Help"
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </button>
    </div>
  );
}
```

2. **`src/app/dashboard/layout.tsx`** -- Import and render `<HelpButton />` inside the dashboard shell, after the main content area (so it floats above everything).

```tsx
import { HelpButton } from '@/components/ui/HelpButton';
// ... in the JSX, after the main scrollable area:
<HelpButton />
```

---

## TASK 8: Strategy as Expandable Cards (P2)

**Goal**: Break the strategy monolith in `StrategyDisplay.tsx` into collapsible card sections.

### Files to modify

1. **`src/components/strategy/StrategyDisplay.tsx`** (lines 180+, where the strategy content renders)

**Current**: The strategy renders as one long scrollable document with sections for Executive Summary, Audience, Competitor Analysis, Themes, Pillars, Key Messages, Platform Strategies, Budget, Expected Results, Timeline, Milestones, Predictions.

**Change**: Wrap each section in a `<CollapsibleSection>` component (already exists at `src/components/ui/CollapsibleSection.tsx`). Keep Executive Summary always expanded.

```tsx
import { CollapsibleSection } from '@/components/ui/CollapsibleSection';

// In the strategy render block:
<div className="space-y-3">
  {/* Executive Summary -- always visible */}
  <div className="bg-white rounded-2xl border border-slate-200 p-5">
    <h3 className="text-base font-semibold text-slate-900 mb-2">Executive Summary</h3>
    <p className="text-sm text-slate-600 leading-relaxed">{strategy.executiveSummary}</p>
  </div>

  {strategy.targetAudienceProfile && (
    <CollapsibleSection title="Target Audience" defaultOpen={false}>
      <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{strategy.targetAudienceProfile}</p>
    </CollapsibleSection>
  )}

  {strategy.competitorAnalysis && (
    <CollapsibleSection title="Competitor Analysis" defaultOpen={false}>
      <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{strategy.competitorAnalysis}</p>
    </CollapsibleSection>
  )}

  {/* Content Themes */}
  {strategy.contentThemes?.length > 0 && (
    <CollapsibleSection title="Content Themes" defaultOpen={false}>
      <div className="flex flex-wrap gap-2">
        {strategy.contentThemes.map((theme, i) => (
          <span key={i} className="px-3 py-1 bg-indigo-50 text-indigo-700 text-sm rounded-full">{theme}</span>
        ))}
      </div>
    </CollapsibleSection>
  )}

  {/* Content Pillars */}
  {strategy.contentPillars?.length > 0 && (
    <CollapsibleSection title="Content Pillars" defaultOpen={false}>
      {/* ... pillar cards with name, allocation, description ... */}
    </CollapsibleSection>
  )}

  {/* Platform Strategies */}
  {Object.keys(strategy.platformStrategies ?? {}).length > 0 && (
    <CollapsibleSection title="Platform Strategies" defaultOpen={false}>
      {/* ... per-platform strategy cards ... */}
    </CollapsibleSection>
  )}

  {/* Budget, Expected Results, Timeline, Milestones, Predictions -- each in CollapsibleSection */}
</div>
```

---

## TASK 9: Client Edit Page -- Accordion with Autosave (P2)

**Goal**: Convert the long edit form into collapsible accordion sections with autosave.

### Files to modify

1. **`src/app/dashboard/[clientId]/edit/page.tsx`**

**Changes**:

a) Import `CollapsibleSection` from `@/components/ui/CollapsibleSection`

b) Wrap each form section in a `<CollapsibleSection>`. The sections are:
- Basic Information (always open by default)
- Social Media Profiles
- Contact & Location
- Brand & Strategy
- Marketing Vision & Notes

c) Add autosave with debounce:

```typescript
import { useRef } from 'react';

// Inside the component:
const saveTimerRef = useRef<NodeJS.Timeout | null>(null);
const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

// Debounced autosave function
const debouncedSave = useCallback((formData: Record<string, unknown>) => {
  if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
  setAutoSaveStatus('idle');
  saveTimerRef.current = setTimeout(async () => {
    setAutoSaveStatus('saving');
    try {
      const res = await apiFetch(`/api/clients/${clientId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      if (res.ok) {
        setAutoSaveStatus('saved');
        setTimeout(() => setAutoSaveStatus('idle'), 2000);
      }
    } catch {
      setAutoSaveStatus('idle');
    }
  }, 2000);
}, [apiFetch, clientId]);

// Call debouncedSave whenever form changes:
const updateField = (field: string, value: unknown) => {
  const updated = { ...form, [field]: value };
  setForm(updated);
  debouncedSave(updated);
};
```

d) Show autosave indicator at the top:

```tsx
<div className="flex items-center gap-2 text-xs text-slate-400">
  {autoSaveStatus === 'saving' && (
    <><div className="w-3 h-3 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" /> Saving...</>
  )}
  {autoSaveStatus === 'saved' && (
    <><svg className="w-3 h-3 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg> Saved</>
  )}
</div>
```

---

## TASK 10: Create Shared EmptyState, Dialog Components (P2)

**Goal**: Create reusable `<EmptyState>` and `<Dialog>` components.

### Files to create

1. **`src/components/ui/EmptyState.tsx`**

```tsx
interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: {
    label: string;
    href?: string;
    onClick?: () => void;
  };
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-12 text-center">
      {icon && (
        <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-indigo-400">
          {icon}
        </div>
      )}
      <h3 className="text-lg font-semibold text-slate-900 mb-2">{title}</h3>
      {description && <p className="text-sm text-slate-500 mb-6 max-w-md mx-auto">{description}</p>}
      {action && (
        action.href ? (
          <a href={action.href} className="inline-flex px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 shadow-sm transition-colors">
            {action.label}
          </a>
        ) : (
          <button onClick={action.onClick} className="inline-flex px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 shadow-sm transition-colors">
            {action.label}
          </button>
        )
      )}
    </div>
  );
}
```

2. **`src/components/ui/Dialog.tsx`**

```tsx
'use client';

import { useEffect, useRef } from 'react';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
  maxWidth?: string;
}

export function Dialog({ open, onClose, title, children, actions, maxWidth = 'max-w-lg' }: DialogProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        className={`bg-white rounded-2xl shadow-xl w-full ${maxWidth} max-h-[90vh] overflow-y-auto mx-4`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-6 border-b border-slate-100">
          <h2 id="dialog-title" className="text-lg font-semibold text-slate-900">{title}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="p-6">{children}</div>
        {actions && (
          <div className="flex justify-end gap-3 p-6 border-t border-slate-100">{actions}</div>
        )}
      </div>
    </div>
  );
}
```

3. After creating these, migrate the existing inline modals in `src/app/dashboard/[clientId]/page.tsx` (`EditClientModal`, `DeleteClientModal`) to use `<Dialog>`.

---

## TASK 11: Portal Improvements (P3)

**Goal**: Improve portal UX for end-clients.

### Files to modify

1. **`src/app/portal/page.tsx`** -- Fix the redirect loop when no brands exist

**Current** (line 27): `if (clients.length === 0) redirect("/portal/login");`

**Change to**: Show a "Waiting for access" page instead of redirecting to login:

```tsx
if (clients.length === 0) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="text-center max-w-md p-8 bg-white rounded-2xl border border-slate-200 shadow-sm">
        <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h1 className="text-xl font-semibold text-slate-900 mb-2">Waiting for access</h1>
        <p className="text-slate-600 text-sm">
          Your growth partner hasn&apos;t added any brands to your portal yet. You&apos;ll receive an email notification when your brand is ready for review.
        </p>
      </div>
    </div>
  );
}
```

2. **`src/components/tours/PortalTourTrigger.tsx`** -- Auto-trigger on first visit

Follow the same pattern as `DashboardTourTrigger.tsx` -- check localStorage for a `sabuji_portal_tour_done` key. If not set, auto-run the tour after 800ms.

3. **`src/lib/tours/portalTour.ts`** -- Add missing tab steps

Add steps for "Strategy & Shared" tab and "Approvals" tab to the portal tour steps array.

---

## TASK 12: Contextual Tooltips (P3)

**Goal**: Replace the broken `driver.js` tour with contextual first-visit tooltips.

### Files to modify

1. **`src/lib/tours/agencyTour.ts`** -- Fix the broken `[data-tour='create-client']` selector

**Current** (line 16): `element: "[data-tour='create-client']"` -- this selector doesn't match any DOM element.

**Change**: The "Add brand" button in `DashboardSidebar.tsx` doesn't have a `data-tour` attribute. Either:
- Add `data-tour="create-client"` to the "Add brand" `<a>` tag in `DashboardSidebar.tsx` (line 114)
- Or remove this step from the tour since the sidebar already has `data-tour="nav-clients"`

**Recommended fix**: Add the data attribute to the sidebar:

In `DashboardSidebar.tsx`, line 114, change:
```tsx
<a href="/dashboard/clients/new" className="flex items-center gap-2 ...">
```
to:
```tsx
<a href="/dashboard/clients/new" data-tour="create-client" className="flex items-center gap-2 ...">
```

---

## TASK 13: Eliminate Duplicate Routes (P3)

**Goal**: Analytics, Trends, Campaigns should live only as sub-tabs within the brand hub.

### Analysis

The client detail page already handles these as sub-tabs via `parseTabQuery`:
- `?tab=campaigns` -> channels section, campaigns sub-tab
- `?tab=analytics` -> channels section, analytics sub-tab
- `?tab=trends` -> channels section, trends sub-tab

Check if there are standalone route pages at:
- `src/app/dashboard/analytics/`
- `src/app/dashboard/trends/`
- `src/app/dashboard/campaigns/`

If these exist as separate pages, they should redirect to the brand-context version. If they don't exist as separate pages (only as sub-tabs), this task is already addressed.

---

## TASK 14: Progressive Studio Tabs (P3)

**Goal**: Show only Calendar and Brand Vault initially. Unlock Creatives, AI Swipe, A/B Tests progressively.

### Files to modify

1. **`src/app/dashboard/[clientId]/page.tsx`** -- In the Studio section tab rendering

Find where the Studio sub-tabs are rendered (Calendar, Creatives, Brand Vault, AI Swipe, A/B Tests). Wrap the advanced tabs in a conditional:

```tsx
const studioSubTabs = [
  { id: 'content', label: 'Calendar' },
  { id: 'brand-vault', label: 'Brand Vault' },
];

const hasContent = (client.contentCalendar?.length ?? 0) > 0 || (client._count?.contentCalendar ?? 0) > 0;
const advancedTabs = [
  { id: 'creatives', label: 'Creatives' },
  { id: 'swipe', label: 'AI Swipe' },
  { id: 'ab-tests', label: 'A/B Tests' },
];

// Show advanced tabs if user has created content, OR always show with a lock indicator
const showAdvanced = hasContent;

// Render tabs:
{[...studioSubTabs, ...(showAdvanced ? advancedTabs : [])].map(tab => (
  <button key={tab.id} onClick={() => setSubTab(tab.id)} className={...}>
    {tab.label}
  </button>
))}

{!showAdvanced && (
  <button
    onClick={() => /* show all tabs */ }
    className="text-xs text-slate-400 hover:text-slate-600 ml-2"
  >
    More tools...
  </button>
)}
```

---

## TASK 15: NPS Prompt (P3)

**Goal**: Show a "How's Sabuji working for you?" prompt after the 3rd Pulse run.

### Files to create / modify

1. **Create `src/components/ui/NpsPrompt.tsx`**

```tsx
'use client';

import { useState, useEffect } from 'react';

export function NpsPrompt() {
  const [show, setShow] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    try {
      const lastShown = localStorage.getItem('sabuji_nps_last');
      const pulseCount = parseInt(localStorage.getItem('sabuji_pulse_count') ?? '0', 10);
      if (pulseCount >= 3) {
        const monthAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
        if (!lastShown || parseInt(lastShown, 10) < monthAgo) {
          setShow(true);
        }
      }
    } catch {}
  }, []);

  const dismiss = () => {
    setShow(false);
    try { localStorage.setItem('sabuji_nps_last', Date.now().toString()); } catch {}
  };

  if (!show || submitted) return null;

  return (
    <div className="fixed bottom-20 right-6 z-40 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 p-5">
      <button onClick={dismiss} className="absolute top-3 right-3 text-slate-400 hover:text-slate-600">
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
      </button>
      <p className="text-sm font-semibold text-slate-900 mb-2">How's Sabuji working for you?</p>
      <div className="flex gap-1 mb-3">
        {[1,2,3,4,5,6,7,8,9,10].map(n => (
          <button key={n} onClick={() => { setSubmitted(true); dismiss(); }}
            className="w-6 h-6 text-xs font-medium rounded bg-slate-100 hover:bg-indigo-100 hover:text-indigo-700 transition-colors">
            {n}
          </button>
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-slate-400">
        <span>Not likely</span>
        <span>Very likely</span>
      </div>
    </div>
  );
}
```

2. **`src/app/dashboard/layout.tsx`** -- Add `<NpsPrompt />` alongside `<HelpButton />`

3. **`src/app/dashboard/[clientId]/page.tsx`** -- After a successful Pulse run, increment the pulse counter:
```typescript
// In handleRunPulse success path:
try {
  const count = parseInt(localStorage.getItem('sabuji_pulse_count') ?? '0', 10);
  localStorage.setItem('sabuji_pulse_count', (count + 1).toString());
} catch {}
```

---

## Execution Order

For the fast model, execute tasks in this order to minimize conflicts:

1. **Task 10** -- Create shared components first (EmptyState, Dialog) -- new files, no conflicts
2. **Task 7** -- Create HelpButton -- new file, then add to layout
3. **Task 15** -- Create NpsPrompt -- new file, then add to layout
4. **Task 1** -- Auto-login after signup -- modify signup page + welcome page
5. **Task 4** -- Getting Started card -- modify dashboard page
6. **Task 5** -- Simplify sidebar -- modify DashboardSidebar
7. **Task 12** -- Fix tour selectors -- small change in agencyTour.ts + DashboardSidebar
8. **Task 2** -- Deferrable discovery -- modify clients/new + client detail page
9. **Task 6** -- Quick Wins in Pulse -- modify client detail page (Pulse section)
10. **Task 3** -- Pulse Summary view -- modify client detail page (wrap sections)
11. **Task 8** -- Strategy cards -- modify StrategyDisplay
12. **Task 9** -- Edit accordion + autosave -- modify edit page
13. **Task 11** -- Portal improvements -- modify portal page + tour
14. **Task 14** -- Progressive Studio tabs -- modify client detail page
15. **Task 13** -- Eliminate duplicate routes -- check and redirect if needed

---

## Review Checklist for Opus

After the fast model executes, verify:

- [ ] Signup flow auto-logs in and reaches welcome page
- [ ] Welcome page shows checklist and links work
- [ ] Discovery can be skipped in brand creation wizard
- [ ] Pulse Summary view is the default; Full Report toggle works
- [ ] Getting Started card appears on dashboard and tracks progress
- [ ] Sidebar has 4 groups; "Channels" renamed to "Connected Accounts"
- [ ] Quick Wins card appears in Pulse when actions are available
- [ ] Help button floats at bottom-right, Cmd+/ shortcut works
- [ ] Strategy renders as collapsible cards, not monolith
- [ ] Edit page has accordion sections and autosave indicator
- [ ] EmptyState and Dialog components created and functional
- [ ] Portal shows "Waiting for access" instead of redirect loop
- [ ] Tour selectors fixed (`data-tour="create-client"` exists in DOM)
- [ ] No TypeScript errors introduced
- [ ] No duplicate imports or missing imports
- [ ] Existing functionality not broken (Pulse scan, Strategy gen, etc.)
