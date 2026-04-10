# 20 Enhancement Recommendations

> **Workflow**: Each enhancement is scoped for **Composer (fast model)** to implement, then **Opus** reviews for correctness, edge cases, and integration quality.
>
> Each item includes: rationale, scope, affected files, implementation spec, acceptance criteria, and review checklist.

---

## Table of Contents

| # | Enhancement | Priority | Effort | Category |
|---|-------------|----------|--------|----------|
| 1 | [TanStack Query migration for data fetching](#1-tanstack-query-migration) | High | Large | Architecture |
| 2 | [Global command palette (⌘K)](#2-global-command-palette-k) | High | Medium | UX |
| 3 | [Server-Sent Events for real-time notifications](#3-server-sent-events-for-real-time-notifications) | High | Medium | Infrastructure |
| 4 | [Shared UI component library](#4-shared-ui-component-library) | High | Medium | DX / Consistency |
| 5 | [Dark mode support](#5-dark-mode-support) | Medium | Medium | UX |
| 6 | [Error boundaries per route segment](#6-error-boundaries-per-route-segment) | High | Small | Reliability |
| 7 | [Content draft auto-save](#7-content-draft-auto-save) | High | Medium | UX / Data Safety |
| 8 | [Bulk actions on brand list and content calendar](#8-bulk-actions-on-brand-list-and-content-calendar) | Medium | Medium | UX |
| 9 | [Web Vitals performance monitoring](#9-web-vitals-performance-monitoring) | Medium | Small | Observability |
| 10 | [Keyboard shortcuts system](#10-keyboard-shortcuts-system) | Medium | Medium | UX |
| 11 | [PDF/CSV export for Pulse reports and analytics](#11-pdfcsv-export-for-pulse-reports-and-analytics) | High | Medium | Feature |
| 12 | [Image upload optimization pipeline](#12-image-upload-optimization-pipeline) | Medium | Medium | Performance |
| 13 | [Retry with exponential backoff for BFF proxies](#13-retry-with-exponential-backoff-for-bff-proxies) | High | Small | Reliability |
| 14 | [Activity feed / audit trail in dashboard](#14-activity-feed--audit-trail-in-dashboard) | Medium | Medium | Feature |
| 15 | [Collaborative presence indicators](#15-collaborative-presence-indicators) | Low | Large | Feature |
| 16 | [Content approval workflow email notifications](#16-content-approval-workflow-email-notifications) | High | Medium | Feature |
| 17 | [API rate limit visibility for users](#17-api-rate-limit-visibility-for-users) | Medium | Small | UX |
| 18 | [Automated recurring Pulse scheduling](#18-automated-recurring-pulse-scheduling) | High | Medium | Feature |
| 19 | [Unified toast & notification UX](#19-unified-toast--notification-ux) | Medium | Small | UX |
| 20 | [Service health aggregation dashboard](#20-service-health-aggregation-dashboard) | Medium | Small | Observability |

---

## 1. TanStack Query migration

### Rationale
The app uses raw `useState` + `useEffect` + `fetch` for all data loading. This leads to:
- No request deduplication (multiple components fetching the same data)
- No background refetch or stale-while-revalidate
- Manual loading/error states everywhere
- No cache invalidation strategy
- Refetch-on-focus and refetch-on-reconnect not implemented

### Scope
Phase 1: Install TanStack Query, create a `QueryClientProvider`, and migrate the **5 highest-traffic data-fetching patterns**:
1. Client detail fetch (`/api/clients/:id`) in `[clientId]/page.tsx`
2. Client list fetch in `dashboard/clients/page.tsx`
3. Session/auth fetch in `DashboardTokenProvider.tsx`
4. Pulse history + delta + benchmark fetches in `PulseReportSection.tsx`
5. Notification count polling in `NotificationBell.tsx`

### Files to modify
- `package.json` — add `@tanstack/react-query`
- `src/app/dashboard/layout.tsx` — wrap with `QueryClientProvider`
- `src/app/dashboard/[clientId]/page.tsx` — replace fetch effect with `useQuery`
- `src/app/dashboard/clients/page.tsx` — replace fetch effect
- `src/app/dashboard/DashboardTokenProvider.tsx` — replace session fetch
- `src/components/dashboard/PulseReportSection.tsx` — replace 3 parallel fetches
- `src/components/notifications/NotificationBell.tsx` — replace polling with `useQuery` + `refetchInterval`

### Files to create
- `src/lib/query-client.ts` — shared `QueryClient` instance with default options
- `src/hooks/use-client-detail.ts` — `useClientDetail(clientId)` query hook
- `src/hooks/use-clients-list.ts` — `useClientsList()` query hook

### Implementation spec

```typescript
// src/lib/query-client.ts
import { QueryClient } from '@tanstack/react-query';

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,          // 30s before considered stale
        gcTime: 5 * 60_000,         // 5min garbage collection
        retry: 2,
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
      },
    },
  });
}
```

```typescript
// src/hooks/use-client-detail.ts
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import type { Client } from '@/types/client-detail';

export function useClientDetail(clientId: string) {
  const apiFetch = useDashboardFetch();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['client', clientId],
    queryFn: async () => {
      const res = await apiFetch(`/api/clients/${clientId}`);
      if (!res.ok) throw new Error(`Failed to load brand (${res.status})`);
      return res.json() as Promise<Client>;
    },
    enabled: !!clientId,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['client', clientId] });

  return { ...query, invalidate };
}
```

**Migration pattern** — replace this:
```tsx
const [client, setClient] = useState<Client | null>(null);
const [loading, setLoading] = useState(true);
useEffect(() => {
  apiFetch(`/api/clients/${clientId}`)
    .then(r => r.json())
    .then(setClient)
    .finally(() => setLoading(false));
}, [clientId]);
```
with:
```tsx
const { data: client, isLoading: loading, error } = useClientDetail(clientId);
```

### Acceptance criteria
- [ ] `@tanstack/react-query` installed and `QueryClientProvider` wraps dashboard layout
- [ ] All 5 listed fetch patterns migrated to `useQuery` / `useMutation`
- [ ] Stale data shows instantly while refetching in background
- [ ] `NotificationBell` uses `refetchInterval: 30_000` instead of manual `setInterval`
- [ ] No regressions in loading states, error states, or data display
- [ ] `refetchClient()` calls replaced with `queryClient.invalidateQueries`

### Review checklist (Opus)
- [ ] Verify `QueryClient` is created once (not per render) — check for `useState(() => new QueryClient())` pattern
- [ ] Confirm `enabled` flag prevents queries from firing with undefined params
- [ ] Check that mutations properly invalidate affected query keys
- [ ] Ensure error boundaries or `useQuery` `onError` handle 401 → redirect to login
- [ ] Verify SSR compatibility (no hydration mismatches from cached data)
- [ ] Confirm no circular dependency between providers

---

## 2. Global command palette (⌘K)

### Rationale
Power users need fast navigation across 68+ pages. No global search exists. Users currently rely on sidebar clicks and manual URL entry.

### Scope
Build a `⌘K` / `Ctrl+K` command palette overlay that provides:
- Fuzzy search across brands (client names)
- Navigation to any dashboard page
- Quick actions: "Run Pulse", "Create content", "New brand"

### Files to create
- `src/components/ui/CommandPalette.tsx` — main component (modal, search input, results list, keyboard nav)
- `src/hooks/use-command-palette.ts` — keyboard listener, open/close state

### Files to modify
- `src/app/dashboard/layout.tsx` — mount `<CommandPalette />`
- `package.json` — add `cmdk` (or implement from scratch with `Dialog`)

### Implementation spec

```tsx
// src/components/ui/CommandPalette.tsx
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Dialog } from '@/components/ui/Dialog';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';

interface CommandItem {
  id: string;
  label: string;
  description?: string;
  action: () => void;
  category: 'brand' | 'page' | 'action';
  keywords?: string[];
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [brands, setBrands] = useState<Array<{ id: string; businessName: string; industry: string }>>([]);
  const router = useRouter();
  const apiFetch = useDashboardFetch();

  // ⌘K / Ctrl+K listener
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen(prev => !prev);
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  // Fetch brands on open
  useEffect(() => {
    if (!open) return;
    apiFetch('/api/clients')
      .then(r => r.ok ? r.json() : [])
      .then(data => setBrands(Array.isArray(data) ? data : data?.clients ?? []));
  }, [open, apiFetch]);

  const items = useMemo<CommandItem[]>(() => {
    const navItems: CommandItem[] = [
      { id: 'nav-dashboard', label: 'Dashboard', action: () => router.push('/dashboard'), category: 'page' },
      { id: 'nav-brands', label: 'All Brands', action: () => router.push('/dashboard/clients'), category: 'page' },
      { id: 'nav-channels', label: 'Channels', action: () => router.push('/dashboard/channels'), category: 'page' },
      { id: 'nav-listening', label: 'Listening', action: () => router.push('/dashboard/listening'), category: 'page' },
      { id: 'nav-ads', label: 'Ads Manager', action: () => router.push('/dashboard/ads'), category: 'page' },
      { id: 'nav-intelligence', label: 'Intelligence', action: () => router.push('/dashboard/intelligence'), category: 'page' },
      { id: 'nav-team', label: 'Team', action: () => router.push('/dashboard/team'), category: 'page' },
      { id: 'nav-settings', label: 'Settings', action: () => router.push('/dashboard/settings'), category: 'page' },
    ];
    const actionItems: CommandItem[] = [
      { id: 'act-new-brand', label: 'Create new brand', action: () => router.push('/dashboard/clients/new'), category: 'action' },
    ];
    const brandItems: CommandItem[] = brands.map(b => ({
      id: `brand-${b.id}`,
      label: b.businessName,
      description: b.industry,
      action: () => router.push(`/dashboard/${b.id}`),
      category: 'brand',
      keywords: [b.businessName.toLowerCase(), b.industry.toLowerCase()],
    }));
    return [...actionItems, ...brandItems, ...navItems];
  }, [brands, router]);

  const filtered = useMemo(() => {
    if (!query) return items;
    const q = query.toLowerCase();
    return items.filter(item =>
      item.label.toLowerCase().includes(q) ||
      item.description?.toLowerCase().includes(q) ||
      item.keywords?.some(kw => kw.includes(q))
    );
  }, [items, query]);

  // keyboard nav (up/down/enter/escape)
  const onKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelectedIndex(i => Math.min(i + 1, filtered.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setSelectedIndex(i => Math.max(i - 1, 0)); }
    if (e.key === 'Enter' && filtered[selectedIndex]) { filtered[selectedIndex].action(); setOpen(false); setQuery(''); }
    if (e.key === 'Escape') { setOpen(false); setQuery(''); }
  }, [filtered, selectedIndex]);

  if (!open) return null;

  // ... render Dialog with search input, grouped results, highlight selected
}
```

### Acceptance criteria
- [ ] `⌘K` / `Ctrl+K` toggles the palette from any dashboard page
- [ ] Brands are searchable by name and industry
- [ ] Keyboard navigation (arrows, Enter, Escape) works
- [ ] Selecting a result navigates and closes the palette
- [ ] Categories are visually grouped (Brands, Pages, Actions)
- [ ] Palette closes on backdrop click and on `Escape`
- [ ] Works on mobile (via a search icon in the header)

### Review checklist (Opus)
- [ ] No memory leaks from event listeners (cleanup on unmount)
- [ ] Brands fetch is debounced or cached (not re-fetched on every keystroke)
- [ ] Focus management: input auto-focused on open, focus returns to trigger on close
- [ ] Accessible: proper `role="dialog"`, `aria-modal`, `aria-label` on the search input
- [ ] No z-index conflicts with existing modals/dialogs
- [ ] Query state resets when palette closes

---

## 3. Server-Sent Events for real-time notifications

### Rationale
`NotificationBell` currently polls `/api/notifications/unread-count` on a timer. This wastes bandwidth and causes notification delays (up to 30s). SSE provides instant push at lower cost than WebSockets.

### Scope
- Add an SSE endpoint on the **platform-service** that streams notification events
- Add a BFF SSE proxy route
- Replace polling in `NotificationBell` with an `EventSource` connection

### Files to create
- `apps/platform-service/src/routes/notification-stream.ts` — SSE endpoint
- `src/app/api/notifications/stream/route.ts` — BFF SSE proxy (Edge-compatible)
- `src/hooks/use-notification-stream.ts` — client hook wrapping `EventSource`

### Files to modify
- `apps/platform-service/src/index.ts` — mount notification stream route
- `src/components/notifications/NotificationBell.tsx` — replace polling with SSE hook

### Implementation spec

**Platform service SSE endpoint:**
```typescript
// apps/platform-service/src/routes/notification-stream.ts
import { Router } from 'express';
import { requireAuth } from '../middleware/tenant';

const router = Router();

const clients = new Map<string, Set<import('express').Response>>();

router.get('/stream', requireAuth, (req: any, res) => {
  const userId = req.user.sub;
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('data: {"type":"connected"}\n\n');

  if (!clients.has(userId)) clients.set(userId, new Set());
  clients.get(userId)!.add(res);

  const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), 30_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    clients.get(userId)?.delete(res);
    if (clients.get(userId)?.size === 0) clients.delete(userId);
  });
});

export function pushNotification(userId: string, payload: object) {
  const userClients = clients.get(userId);
  if (!userClients) return;
  const data = JSON.stringify(payload);
  for (const res of userClients) {
    res.write(`data: ${data}\n\n`);
  }
}

export default router;
```

**Client hook:**
```typescript
// src/hooks/use-notification-stream.ts
'use client';
import { useEffect, useRef, useState } from 'react';

export function useNotificationStream(enabled: boolean) {
  const [unreadCount, setUnreadCount] = useState(0);
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const es = new EventSource('/api/notifications/stream');
    esRef.current = es;

    es.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'notification') {
        setUnreadCount(prev => prev + 1);
      }
      if (data.type === 'count') {
        setUnreadCount(data.count);
      }
    };

    es.onerror = () => {
      // EventSource auto-reconnects; optionally add backoff
    };

    return () => { es.close(); esRef.current = null; };
  }, [enabled]);

  const resetCount = () => setUnreadCount(0);
  return { unreadCount, resetCount };
}
```

### Acceptance criteria
- [ ] SSE connection established on dashboard load
- [ ] Notification count updates instantly when a new notification is created
- [ ] Heartbeat keeps connection alive through proxies (every 30s)
- [ ] Graceful reconnection on network interruption
- [ ] Falls back to polling if SSE fails (e.g. Safari quirks)
- [ ] Connection properly closed on component unmount / page navigation

### Review checklist (Opus)
- [ ] SSE endpoint requires authentication (JWT validated)
- [ ] BFF proxy correctly forwards `text/event-stream` content type
- [ ] No memory leak from accumulating disconnected response objects
- [ ] Heartbeat interval is cleared on disconnect
- [ ] Edge runtime compatibility for the BFF proxy route
- [ ] Consider maximum concurrent connections per user (cap at 3-5)

---

## 4. Shared UI component library

### Rationale
No shared `Button`, `Input`, `Badge`, or `Card` component exists. Every page re-implements these with inline Tailwind classes, leading to:
- Inconsistent styling (different border-radius, padding, focus rings across pages)
- Large duplication (~50+ raw `<button>` elements with 3+ Tailwind classes each)
- Hard to update global styles

### Scope
Create 5 foundational components with consistent variants:
1. `Button` — primary, secondary, ghost, danger; sizes sm/md/lg; loading state
2. `Input` — text input with label, error state, helper text
3. `Badge` — status indicators (success, warning, error, info, neutral)
4. `Card` — container with optional header, border, shadow variants
5. `Select` — styled select with label and error state

### Files to create
- `src/components/ui/Button.tsx`
- `src/components/ui/Input.tsx`
- `src/components/ui/Badge.tsx`
- `src/components/ui/Card.tsx`
- `src/components/ui/Select.tsx`

### Implementation spec

```tsx
// src/components/ui/Button.tsx
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm ring-1 ring-white/10',
  secondary: 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-800',
  danger: 'bg-rose-600 text-white hover:bg-rose-700',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-6 py-2.5 text-base',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading, icon, children, disabled, className = '', ...props }, ref) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-colors
        disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2
        ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {loading ? (
        <span className="h-4 w-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
      ) : icon}
      {children}
    </button>
  ),
);
Button.displayName = 'Button';
```

```tsx
// src/components/ui/Badge.tsx
type BadgeVariant = 'success' | 'warning' | 'error' | 'info' | 'neutral';

const badgeClasses: Record<BadgeVariant, string> = {
  success: 'bg-emerald-100 text-emerald-800',
  warning: 'bg-amber-100 text-amber-800',
  error: 'bg-rose-100 text-rose-800',
  info: 'bg-sky-100 text-sky-800',
  neutral: 'bg-slate-100 text-slate-700',
};

export function Badge({ variant = 'neutral', children }: { variant?: BadgeVariant; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${badgeClasses[variant]}`}>
      {children}
    </span>
  );
}
```

### Acceptance criteria
- [ ] All 5 components created with TypeScript props and JSDoc
- [ ] Consistent `rounded-xl` border radius, `focus:ring-2 focus:ring-indigo-500` focus style
- [ ] `Button` supports `loading` spinner that replaces the icon
- [ ] `Input` renders label + optional error message below
- [ ] Components are used in at least 3 existing pages to validate (replace raw `<button>` usages)
- [ ] All components forward `ref` where applicable

### Review checklist (Opus)
- [ ] `forwardRef` used on interactive elements (Button, Input, Select)
- [ ] No conflicting `className` merging issues (check if `className` prop overwrites or appends)
- [ ] Focus styles meet WCAG 2.1 contrast requirements
- [ ] `disabled` prop properly prevents click events
- [ ] Components don't import heavy dependencies (keep bundle small)
- [ ] TypeScript types are exported for consumer use

---

## 5. Dark mode support

### Rationale
No dark mode exists. Many users prefer dark mode for reduced eye strain, especially when managing social media content at night.

### Scope
- Add a CSS-variable-based theming system using Tailwind's `dark:` variant
- Create a theme toggle component
- Persist preference in `localStorage` with system preference fallback
- Apply to dashboard, admin, and portal layouts

### Files to create
- `src/hooks/use-theme.ts` — theme state hook with localStorage + system preference
- `src/components/ui/ThemeToggle.tsx` — sun/moon toggle button

### Files to modify
- `tailwind.config.ts` — set `darkMode: 'class'`
- `src/app/layout.tsx` — apply `dark` class to `<html>` based on theme preference
- `src/components/navigation/DashboardSidebar.tsx` — add `ThemeToggle` to sidebar footer
- Key pages — add `dark:` variants to critical UI surfaces (can be incremental)

### Implementation spec

```typescript
// src/hooks/use-theme.ts
'use client';
import { useCallback, useEffect, useState } from 'react';

type Theme = 'light' | 'dark' | 'system';

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>('system');

  useEffect(() => {
    const stored = localStorage.getItem('sabuji_theme') as Theme | null;
    if (stored) setThemeState(stored);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.classList.toggle('dark', prefersDark);
    } else {
      root.classList.toggle('dark', theme === 'dark');
    }
  }, [theme]);

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t);
    localStorage.setItem('sabuji_theme', t);
  }, []);

  return { theme, setTheme };
}
```

**CSS variables approach** — define in `globals.css`:
```css
:root {
  --bg-primary: theme('colors.white');
  --bg-secondary: theme('colors.slate.50');
  --text-primary: theme('colors.slate.900');
  --text-secondary: theme('colors.slate.500');
  --border-primary: theme('colors.slate.200');
}

.dark {
  --bg-primary: theme('colors.slate.900');
  --bg-secondary: theme('colors.slate.800');
  --text-primary: theme('colors.slate.50');
  --text-secondary: theme('colors.slate.400');
  --border-primary: theme('colors.slate.700');
}
```

### Acceptance criteria
- [ ] Toggle in sidebar switches between light/dark/system
- [ ] Preference persists across page reloads
- [ ] No FOUC (flash of unstyled content) on load
- [ ] Dashboard sidebar, header, and main content area styled for dark mode
- [ ] Cards, modals, and form inputs readable in dark mode
- [ ] Charts (Recharts) colors adapted for dark backgrounds

### Review checklist (Opus)
- [ ] `tailwind.config.ts` has `darkMode: 'class'` (not `'media'`)
- [ ] `<html>` class is set before hydration (use inline script in `layout.tsx` to prevent FOUC)
- [ ] System preference change listener (`matchMedia` `change` event) updates in real-time
- [ ] White-label `--brand-primary` color still works in dark mode
- [ ] Print styles are not affected by dark mode
- [ ] Contrast ratios meet WCAG AA for all text/background combinations

---

## 6. Error boundaries per route segment

### Rationale
No `error.tsx` files exist in the app router. If any page component throws, the entire app crashes to a white screen. Next.js App Router supports `error.tsx` files that catch errors per route segment.

### Scope
Add `error.tsx` files to the 5 most critical route segments:
1. `src/app/dashboard/error.tsx`
2. `src/app/dashboard/[clientId]/error.tsx`
3. `src/app/admin/error.tsx`
4. `src/app/portal/error.tsx`
5. `src/app/portal/[clientId]/error.tsx`

Also add a root `src/app/global-error.tsx` for root layout failures.

### Files to create
- `src/app/global-error.tsx`
- `src/app/dashboard/error.tsx`
- `src/app/dashboard/[clientId]/error.tsx`
- `src/app/admin/error.tsx`
- `src/app/portal/error.tsx`
- `src/app/portal/[clientId]/error.tsx`

### Implementation spec

```tsx
// src/app/dashboard/error.tsx
'use client';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="text-center max-w-md px-6">
        <div className="w-14 h-14 bg-rose-100 rounded-2xl flex items-center justify-center mx-auto mb-5">
          <svg className="w-7 h-7 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
        </div>
        <h2 className="text-lg font-semibold text-slate-900 mb-2">Something went wrong</h2>
        <p className="text-sm text-slate-500 mb-6">
          {error.message || 'An unexpected error occurred. Please try again.'}
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={reset}
            className="px-5 py-2.5 bg-indigo-600 text-white text-sm font-medium rounded-xl hover:bg-indigo-700 transition-colors"
          >
            Try again
          </button>
          <a href="/dashboard" className="px-5 py-2.5 text-indigo-600 text-sm font-medium hover:underline">
            Go to dashboard
          </a>
        </div>
        {error.digest && (
          <p className="mt-4 text-xs text-slate-400">Error ID: {error.digest}</p>
        )}
      </div>
    </div>
  );
}
```

### Acceptance criteria
- [ ] All 6 error files created with consistent UI
- [ ] "Try again" button calls `reset()` to re-render the segment
- [ ] Error digest ID displayed for support reference
- [ ] `global-error.tsx` includes its own `<html>` and `<body>` tags (required by Next.js)
- [ ] Errors in `[clientId]` page don't crash the entire dashboard

### Review checklist (Opus)
- [ ] `'use client'` directive present on all error files (required)
- [ ] `global-error.tsx` wraps content in `<html><body>` (since root layout may have failed)
- [ ] Error message is sanitized — no raw stack traces shown to users
- [ ] Error reporting to external service (Sentry) considered but not blocking
- [ ] Navigation links work even when the error boundary is active

---

## 7. Content draft auto-save

### Rationale
Users creating content in the calendar, creatives, or A/B tests lose work if they accidentally navigate away or their browser crashes. No auto-save mechanism exists.

### Scope
- Add a generic `useAutoSave` hook that persists form state to `localStorage`
- Integrate with `ContentCalendar` (new/edit modal) and `CreativesTab`
- Show "Draft saved" indicator with timestamp
- Clear saved draft on successful submit

### Files to create
- `src/hooks/use-auto-save.ts` — generic debounced localStorage auto-save hook

### Files to modify
- `src/components/content/ContentCalendar.tsx` — integrate auto-save in content creation modal
- `src/components/dashboard/CreativesTab.tsx` — integrate auto-save

### Implementation spec

```typescript
// src/hooks/use-auto-save.ts
'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

interface UseAutoSaveOptions<T> {
  key: string;
  data: T;
  debounceMs?: number;
  enabled?: boolean;
}

export function useAutoSave<T>({ key, data, debounceMs = 2000, enabled = true }: UseAutoSaveOptions<T>) {
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    if (!enabled) return;
    clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      try {
        localStorage.setItem(key, JSON.stringify({ data, savedAt: new Date().toISOString() }));
        setLastSaved(new Date());
      } catch { /* quota exceeded — silently fail */ }
    }, debounceMs);
    return () => clearTimeout(timeoutRef.current);
  }, [key, data, debounceMs, enabled]);

  const loadDraft = useCallback((): T | null => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed.data as T;
    } catch {
      return null;
    }
  }, [key]);

  const clearDraft = useCallback(() => {
    localStorage.removeItem(key);
    setLastSaved(null);
  }, [key]);

  return { lastSaved, loadDraft, clearDraft };
}
```

### Acceptance criteria
- [ ] Content creation form auto-saves to localStorage after 2s of inactivity
- [ ] On re-opening the form, user sees "Resume draft?" prompt if a draft exists
- [ ] Draft is cleared after successful submission
- [ ] "Draft saved" timestamp shown near the form
- [ ] Stale drafts (>7 days) are ignored and cleaned up

### Review checklist (Opus)
- [ ] `localStorage` quota handling (try/catch around setItem)
- [ ] Debounce timer properly cleaned up on unmount
- [ ] Draft key includes `clientId` to avoid cross-client contamination
- [ ] Sensitive data (API keys, tokens) is never auto-saved
- [ ] Draft prompt doesn't block the user — dismissable with "discard" option
- [ ] JSON serialization handles `Date` objects and `undefined` values correctly

---

## 8. Bulk actions on brand list and content calendar

### Rationale
Managing many brands or content items one-by-one is slow. Users need multi-select for archive, delete, export, and bulk Pulse runs.

### Scope
- Add checkbox selection to brand list (`dashboard/clients/page.tsx`)
- Add bulk action toolbar: "Archive selected", "Run Pulse on selected", "Export selected"
- Add multi-select to content calendar items for bulk schedule/delete

### Files to modify
- `src/app/dashboard/clients/page.tsx` — add selection state, checkboxes, bulk toolbar
- `src/components/content/ContentCalendar.tsx` — add selection state, bulk schedule/delete

### Implementation spec

**Selection state pattern:**
```typescript
const [selected, setSelected] = useState<Set<string>>(new Set());

const toggleSelect = (id: string) => {
  setSelected(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });
};

const selectAll = (ids: string[]) => setSelected(new Set(ids));
const clearSelection = () => setSelected(new Set());
```

**Bulk toolbar:**
```tsx
{selected.size > 0 && (
  <div className="sticky top-0 z-10 bg-indigo-600 text-white px-6 py-3 rounded-xl flex items-center justify-between">
    <span className="text-sm font-medium">{selected.size} selected</span>
    <div className="flex items-center gap-2">
      <button onClick={handleBulkArchive} className="px-3 py-1.5 text-sm bg-white/20 rounded-lg hover:bg-white/30">
        Archive
      </button>
      <button onClick={handleBulkPulse} className="px-3 py-1.5 text-sm bg-white/20 rounded-lg hover:bg-white/30">
        Run Pulse
      </button>
      <button onClick={clearSelection} className="px-3 py-1.5 text-sm text-white/80 hover:text-white">
        Clear
      </button>
    </div>
  </div>
)}
```

### Acceptance criteria
- [ ] Checkboxes appear on brand cards, select/deselect toggles correctly
- [ ] "Select all" / "Clear selection" work
- [ ] Bulk archive sends PATCH to each selected brand (with progress indicator)
- [ ] Bulk Pulse runs sequentially (to avoid rate limits) with a progress bar
- [ ] Content calendar multi-select allows bulk delete and bulk schedule
- [ ] Keyboard: Shift+click selects range

### Review checklist (Opus)
- [ ] Bulk operations handle partial failures gracefully (show which failed)
- [ ] Rate limit compliance — bulk Pulse doesn't exceed per-brand daily limits
- [ ] Selection state clears on page navigation
- [ ] Accessibility: checkboxes have proper labels, toolbar announced by screen readers
- [ ] Confirm dialog before destructive bulk operations (archive, delete)
- [ ] Loading states prevent double-submission

---

## 9. Web Vitals performance monitoring

### Rationale
No client-side performance monitoring exists. Unknown which pages are slow or have layout shifts.

### Scope
- Report Core Web Vitals (LCP, FID, CLS, TTFB, INP) using Next.js built-in `reportWebVitals`
- Send metrics to an analytics endpoint (or console in dev)
- Add a performance debug panel (dev only)

### Files to create
- `src/lib/web-vitals.ts` — vitals reporting function
- `src/app/dashboard/layout.tsx` — integrate vitals reporting

### Files to modify
- `src/app/layout.tsx` — add `reportWebVitals` export (if using pages dir) or use `web-vitals` package in root layout

### Implementation spec

```typescript
// src/lib/web-vitals.ts
import { onCLS, onFID, onLCP, onTTFB, onINP, type Metric } from 'web-vitals';

function sendMetric(metric: Metric) {
  const body = {
    name: metric.name,
    value: metric.value,
    rating: metric.rating,
    delta: metric.delta,
    id: metric.id,
    navigationType: metric.navigationType,
    url: window.location.pathname,
  };

  if (process.env.NODE_ENV === 'development') {
    console.log('[WebVitals]', body);
    return;
  }

  // Beacon API for reliable delivery
  if (navigator.sendBeacon) {
    navigator.sendBeacon('/api/analytics/vitals', JSON.stringify(body));
  }
}

export function reportWebVitals() {
  onCLS(sendMetric);
  onFID(sendMetric);
  onLCP(sendMetric);
  onTTFB(sendMetric);
  onINP(sendMetric);
}
```

### Acceptance criteria
- [ ] `web-vitals` package installed
- [ ] Vitals reported on every page load in the dashboard
- [ ] Dev mode logs vitals to console with colored ratings (good/needs-improvement/poor)
- [ ] Production sends via `sendBeacon` to an analytics endpoint
- [ ] No impact on page load performance (script is deferred)

### Review checklist (Opus)
- [ ] `web-vitals` is dynamically imported to avoid blocking the main bundle
- [ ] `sendBeacon` fallback to `fetch` with `keepalive: true`
- [ ] PII is not included in metrics payloads
- [ ] Sampling rate considered for high-traffic production (e.g. report 10% of loads)
- [ ] Metrics endpoint handles graceful failure (no user-visible errors)

---

## 10. Keyboard shortcuts system

### Rationale
Power users want keyboard-driven workflows. No keyboard shortcuts exist beyond the proposed ⌘K command palette.

### Scope
- Create a centralized keyboard shortcut registry
- Implement shortcuts for common actions:
  - `g d` — go to dashboard
  - `g b` — go to brands
  - `g s` — go to settings
  - `n b` — new brand
  - `?` — show shortcuts help dialog

### Files to create
- `src/hooks/use-keyboard-shortcuts.ts` — shortcut registry and listener
- `src/components/ui/ShortcutsHelp.tsx` — help dialog listing all shortcuts

### Files to modify
- `src/app/dashboard/layout.tsx` — mount shortcuts provider

### Implementation spec

```typescript
// src/hooks/use-keyboard-shortcuts.ts
'use client';
import { useEffect, useRef, useCallback } from 'react';

interface Shortcut {
  keys: string;          // e.g. "g d", "? "
  description: string;
  action: () => void;
  scope?: string;        // e.g. 'dashboard', 'global'
}

export function useKeyboardShortcuts(shortcuts: Shortcut[]) {
  const bufferRef = useRef('');
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Skip if user is typing in an input/textarea
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.target as HTMLElement).isContentEditable) return;

      clearTimeout(timerRef.current);
      bufferRef.current += e.key;

      const match = shortcuts.find(s => s.keys === bufferRef.current);
      if (match) {
        e.preventDefault();
        match.action();
        bufferRef.current = '';
        return;
      }

      // Check if any shortcut starts with the buffer (partial match)
      const hasPartial = shortcuts.some(s => s.keys.startsWith(bufferRef.current));
      if (!hasPartial) {
        bufferRef.current = '';
        return;
      }

      // Reset buffer after 1s of inactivity
      timerRef.current = setTimeout(() => { bufferRef.current = ''; }, 1000);
    };

    document.addEventListener('keydown', handler);
    return () => {
      document.removeEventListener('keydown', handler);
      clearTimeout(timerRef.current);
    };
  }, [shortcuts]);
}
```

### Acceptance criteria
- [ ] `g d`, `g b`, `g s` navigate to respective pages
- [ ] `n b` opens new brand creation
- [ ] `?` opens a shortcuts help dialog
- [ ] Shortcuts are disabled when typing in form fields
- [ ] Multi-key sequences (e.g. `g d`) work within a 1s window
- [ ] No conflicts with browser shortcuts

### Review checklist (Opus)
- [ ] `e.preventDefault()` only called on matched shortcuts (not browser defaults)
- [ ] Shortcut buffer properly reset on timeout and match
- [ ] `isContentEditable` check handles rich text editors
- [ ] Shortcuts are documented and discoverable (help dialog)
- [ ] No conflicts with ⌘K command palette shortcut
- [ ] Cleanup on unmount prevents memory leaks

---

## 11. PDF/CSV export for Pulse reports and analytics

### Rationale
The current "Download report (PDF)" button opens a print window — this is fragile and doesn't produce a clean PDF. Analytics page has no export at all.

### Scope
- Generate proper PDFs server-side using a lightweight library
- Add CSV export for analytics data tables
- Replace the print-window approach in `PulseReportSection`

### Files to create
- `src/app/api/clients/[clientId]/pulse-report/pdf/route.ts` — server-side PDF generation
- `src/lib/export-csv.ts` — client-side CSV generation utility

### Files to modify
- `src/components/dashboard/PulseReportSection.tsx` — replace print window with PDF download
- `src/app/dashboard/[clientId]/analytics/page.tsx` — add CSV export button

### Implementation spec

```typescript
// src/lib/export-csv.ts
export function exportToCsv(filename: string, headers: string[], rows: string[][]) {
  const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const csv = [
    headers.map(escape).join(','),
    ...rows.map(row => row.map(escape).join(',')),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
```

### Acceptance criteria
- [ ] Pulse report downloads as a clean PDF with branding watermark
- [ ] Analytics page has "Export CSV" button for metrics table
- [ ] CSV includes proper headers and escaped values
- [ ] PDF includes score ring, breakdown, strengths/weaknesses sections
- [ ] Download works on all browsers (Chrome, Safari, Firefox)

### Review checklist (Opus)
- [ ] PDF generation doesn't use headless Chrome (too heavy for serverless) — use `@react-pdf/renderer` or `jspdf`
- [ ] CSV handles commas, quotes, and newlines in cell values
- [ ] File names include brand name and date for identification
- [ ] Large datasets don't crash the browser (stream if needed)
- [ ] PDF route requires authentication (JWT check)

---

## 12. Image upload optimization pipeline

### Rationale
Uploaded images are stored as-is, regardless of size. Large images slow down page loads and consume storage. No client-side resizing or format conversion exists.

### Scope
- Resize images client-side before upload (max 2048px, preserve aspect ratio)
- Convert to WebP where supported
- Show upload progress indicator
- Generate thumbnails server-side

### Files to create
- `src/lib/image-optimize.ts` — client-side image resizing/conversion

### Files to modify
- `src/components/content/ContentCalendar.tsx` — use optimized upload
- `src/components/dashboard/CreativesTab.tsx` — use optimized upload
- `src/app/api/clients/[clientId]/upload/route.ts` — add server-side thumbnail generation

### Implementation spec

```typescript
// src/lib/image-optimize.ts
interface OptimizeOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  format?: 'webp' | 'jpeg';
}

export async function optimizeImage(
  file: File,
  options: OptimizeOptions = {},
): Promise<File> {
  const { maxWidth = 2048, maxHeight = 2048, quality = 0.85, format = 'webp' } = options;

  if (!file.type.startsWith('image/')) return file;
  if (file.size < 100_000) return file; // skip tiny images

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width <= maxWidth && height <= maxHeight) {
        resolve(file);
        return;
      }
      const ratio = Math.min(maxWidth / width, maxHeight / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob) { resolve(file); return; }
          const optimized = new File([blob], file.name.replace(/\.\w+$/, `.${format}`), {
            type: `image/${format}`,
          });
          resolve(optimized.size < file.size ? optimized : file);
        },
        `image/${format}`,
        quality,
      );
    };
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = URL.createObjectURL(file);
  });
}
```

### Acceptance criteria
- [ ] Images >100KB are automatically resized before upload
- [ ] Original aspect ratio is preserved
- [ ] WebP format used when browser supports it (fallback to JPEG)
- [ ] Upload progress bar shown during upload
- [ ] Optimized file is only used if smaller than original

### Review checklist (Opus)
- [ ] Canvas memory freed after use (`URL.revokeObjectURL`)
- [ ] WebP support detection before attempting conversion
- [ ] EXIF orientation handled (images not rotated incorrectly)
- [ ] SVG and GIF files are passed through without optimization
- [ ] Maximum canvas size checked (browsers have limits ~16k pixels)

---

## 13. Retry with exponential backoff for BFF proxies

### Rationale
BFF proxy routes return 502/503 when services are temporarily unavailable (e.g. during Railway deployment). No retry logic exists — users see immediate errors.

### Scope
Add a `fetchWithRetry` wrapper used by all BFF proxy functions.

### Files to create
- `src/lib/fetch-with-retry.ts` — retry utility with exponential backoff

### Files to modify
- `src/lib/bff-proxy.ts` — use `fetchWithRetry` for service calls
- `src/lib/proxy-to-clients.ts` — use `fetchWithRetry`
- `src/lib/proxy-to-platform.ts` — use `fetchWithRetry`
- `src/lib/proxy-to-auth.ts` — use `fetchWithRetry`
- `src/lib/proxy-to-social.ts` — use `fetchWithRetry`

### Implementation spec

```typescript
// src/lib/fetch-with-retry.ts
interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  retryableStatuses?: number[];
}

export async function fetchWithRetry(
  url: string,
  init?: RequestInit,
  options: RetryOptions = {},
): Promise<Response> {
  const { maxRetries = 2, baseDelayMs = 500, retryableStatuses = [502, 503, 504] } = options;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, init);
      if (attempt < maxRetries && retryableStatuses.includes(res.status)) {
        await sleep(baseDelayMs * 2 ** attempt);
        continue;
      }
      return res;
    } catch (err) {
      if (attempt === maxRetries) throw err;
      await sleep(baseDelayMs * 2 ** attempt);
    }
  }
  throw new Error('fetchWithRetry: unreachable');
}

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
```

### Acceptance criteria
- [ ] 502/503/504 responses trigger up to 2 retries
- [ ] Backoff: 500ms → 1000ms → 2000ms
- [ ] Non-retryable status codes (400, 401, 404, 422) pass through immediately
- [ ] POST/PATCH/DELETE are only retried if idempotent (configurable)
- [ ] Network errors (fetch throws) are retried

### Review checklist (Opus)
- [ ] POST requests are NOT retried by default (only safe on idempotent endpoints)
- [ ] Request body streams are not consumed on first attempt (can they be re-read?)
- [ ] `AbortController` signals are respected (don't retry cancelled requests)
- [ ] Total retry time doesn't exceed reasonable user wait (cap at ~5s)
- [ ] Logging: retries are logged with attempt number for debugging

---

## 14. Activity feed / audit trail in dashboard

### Rationale
Users have no visibility into team activity. `AdminAuditLog` exists in the DB but is only exposed to platform admins, not agency users.

### Scope
- Add an agency-scoped activity feed showing recent actions (content created, strategy generated, Pulse run, team changes)
- Display as a collapsible panel on the dashboard home page

### Files to create
- `src/components/dashboard/ActivityFeed.tsx` — feed component
- `apps/clients-service/src/routes/activity.ts` — activity log query endpoint (read from existing audit data + content/strategy timestamps)

### Files to modify
- `apps/clients-service/src/routes/clients.ts` — mount activity route
- `src/app/dashboard/page.tsx` — add `ActivityFeed` to the dashboard home

### Acceptance criteria
- [ ] Activity feed shows last 20 actions across all agency brands
- [ ] Each entry shows: action type icon, description, actor name, timestamp
- [ ] Feed is filterable by brand and action type
- [ ] Lazy-loaded (not fetched until section is visible)
- [ ] Respects agency RBAC — only shows actions the user has permission to see

### Review checklist (Opus)
- [ ] Query is performant — uses indexed columns, limits results
- [ ] No sensitive data exposed (e.g. API keys changed, show "API key updated" not the key)
- [ ] Timestamps use user's timezone (from `LocaleProvider`)
- [ ] Empty state when no activity exists
- [ ] Pagination or infinite scroll for older entries

---

## 15. Collaborative presence indicators

### Rationale
When multiple team members view or edit the same brand, they have no awareness of each other. This can lead to conflicting edits.

### Scope
- Show avatar bubbles of users currently viewing the same brand page
- Use a lightweight polling approach (no WebSocket needed for MVP)

### Files to create
- `src/components/dashboard/PresenceIndicator.tsx` — avatar stack of active users
- `apps/clients-service/src/routes/presence.ts` — heartbeat endpoint

### Files to modify
- `src/app/dashboard/[clientId]/page.tsx` — mount `PresenceIndicator` in header

### Acceptance criteria
- [ ] User avatars (initials) shown in brand page header when >1 user is viewing
- [ ] Presence expires after 60s of no heartbeat
- [ ] Current user is excluded from the indicator
- [ ] Tooltip shows user names on hover
- [ ] Works across browser tabs

### Review checklist (Opus)
- [ ] Heartbeat interval is reasonable (every 30s, not every 1s)
- [ ] Server cleans up stale presence records
- [ ] No PII leak — only shows users who have access to the brand
- [ ] Graceful degradation if presence endpoint is unavailable
- [ ] Consider Redis/in-memory store vs DB for presence (DB might be too heavy)

---

## 16. Content approval workflow email notifications

### Rationale
When content needs approval, the approver only sees it in-app. No email notification is sent. This delays the approval cycle.

### Scope
- Send email when content is submitted for approval
- Send email when content is approved or rejected
- Use existing notification infrastructure (platform-service `notifications` + a mailer)

### Files to create
- `apps/clients-service/src/lib/approval-mailer.ts` — email template + send function

### Files to modify
- `apps/clients-service/src/routes/approvals.ts` — trigger email on submit/approve/reject
- `apps/platform-service/src/routes/internal.ts` — add email sending capability if not present

### Acceptance criteria
- [ ] Approver receives email with content preview when new content is submitted
- [ ] Submitter receives email when content is approved or rejected (with reason)
- [ ] Email includes direct link to the approval in the portal/dashboard
- [ ] Email sending is non-blocking (fire-and-forget or queued)
- [ ] Unsubscribe mechanism or notification preferences respected

### Review checklist (Opus)
- [ ] Email templates are HTML-safe (no XSS via user content in email body)
- [ ] SMTP/transactional email service configured (SendGrid, Resend, etc.)
- [ ] Rate limiting on email sends (prevent spam on bulk approvals)
- [ ] Fallback to in-app notification if email fails
- [ ] Email sender address and reply-to are configurable per agency (white-label)

---

## 17. API rate limit visibility for users

### Rationale
Users hit rate limits (especially Pulse, AI features) without understanding why. No UI indicates remaining quota.

### Scope
- Expose rate limit headers (`X-RateLimit-Remaining`, `X-RateLimit-Reset`) from services
- Show a small quota indicator on AI-heavy features (Pulse, Strategy, Content generation)

### Files to create
- `src/components/ui/RateLimitIndicator.tsx` — small badge/tooltip showing remaining calls

### Files to modify
- `src/components/dashboard/PulseReportSection.tsx` — show Pulse rate limit
- `apps/clients-service/src/middleware/ai-rate-limit.ts` — add rate limit response headers

### Acceptance criteria
- [ ] Rate limit headers returned on AI endpoints
- [ ] UI shows "X of Y remaining today" near the Run Pulse button
- [ ] Warning state when <20% remaining
- [ ] Tooltip explains the limit and when it resets
- [ ] Works for both per-brand and per-agency limits

### Review checklist (Opus)
- [ ] Headers follow RFC 6585 / draft standard naming
- [ ] Reset time displayed in user's timezone
- [ ] Rate limit info doesn't leak information about other users' usage
- [ ] Graceful handling when headers are missing (don't show indicator)

---

## 18. Automated recurring Pulse scheduling

### Rationale
Users must manually run Pulse checks. Many forget or don't check regularly enough. Automated weekly/monthly Pulse scans would keep scores current.

### Scope
- Allow users to configure auto-Pulse frequency per brand (weekly, biweekly, monthly, off)
- Add a cron-triggered internal endpoint that runs scheduled Pulse checks
- Show schedule status on the brand page

### Files to create
- `src/components/dashboard/PulseScheduleConfig.tsx` — schedule picker UI

### Files to modify
- `apps/clients-service/prisma/schema.prisma` — add `pulseSchedule` field to `Client` model
- `apps/clients-service/src/routes/pulse.ts` — add GET/PATCH for schedule config
- `apps/clients-service/src/routes/internal.ts` — add cron endpoint for scheduled runs

### Acceptance criteria
- [ ] User can set Pulse schedule to weekly/biweekly/monthly/off per brand
- [ ] Cron job runs at the configured frequency (e.g. every Monday for weekly)
- [ ] Schedule status shown on brand page ("Next scan: Mon Apr 13")
- [ ] Archived brands are skipped
- [ ] Rate limits respected — scheduled runs count against daily limit

### Review checklist (Opus)
- [ ] Cron job handles timezone awareness (run during agency's business hours)
- [ ] Concurrent scheduled runs are rate-limited (don't overwhelm the system)
- [ ] Failed scheduled runs are retried once, then marked as failed
- [ ] Users are notified when a scheduled scan completes (via notification)
- [ ] Migration is reversible (new DB field has a default value)

---

## 19. Unified toast & notification UX

### Rationale
The app uses Sonner toasts for transient messages and `NotificationBell` for persistent notifications. These are disconnected — important events may only appear in one channel.

### Scope
- Create a unified notification dispatcher that routes events to both toast and bell
- Add toast categories: success, error, warning, info (currently inconsistent)
- Group duplicate toasts (e.g. multiple "Content saved" within 2s)

### Files to create
- `src/lib/notify.ts` — unified notification dispatcher

### Files to modify
- `src/app/layout.tsx` — configure Sonner with consistent styling
- Key pages — replace `toast.success()` / `toast.error()` with `notify()`

### Implementation spec

```typescript
// src/lib/notify.ts
import { toast } from 'sonner';

type NotifyLevel = 'success' | 'error' | 'warning' | 'info';

interface NotifyOptions {
  title: string;
  description?: string;
  level?: NotifyLevel;
  persistent?: boolean;  // also create a bell notification
  action?: { label: string; onClick: () => void };
}

export function notify(options: NotifyOptions) {
  const { title, description, level = 'info', persistent, action } = options;

  const toastFn = level === 'error' ? toast.error
    : level === 'success' ? toast.success
    : level === 'warning' ? toast.warning
    : toast.info;

  toastFn(title, {
    description,
    action: action ? { label: action.label, onClick: action.onClick } : undefined,
  });

  if (persistent) {
    // Fire-and-forget POST to /api/notifications
    fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, body: description, level }),
    }).catch(() => {});
  }
}
```

### Acceptance criteria
- [ ] `notify()` function replaces direct `toast.*()` calls in key pages
- [ ] `persistent: true` also creates a bell notification
- [ ] Toast styling is consistent (same colors, icons, position)
- [ ] Duplicate toasts within 2s are merged (Sonner's `id` prop)
- [ ] Error toasts auto-dismiss after 8s, success after 4s

### Review checklist (Opus)
- [ ] `notify()` doesn't break if notification API is unavailable
- [ ] `persistent` notifications require authentication (bearer token in POST)
- [ ] Toast position doesn't overlap with command palette or modals
- [ ] Sonner's `richColors` enabled for consistent coloring
- [ ] Action buttons in toasts are accessible (keyboard focusable)

---

## 20. Service health aggregation dashboard

### Rationale
All services have `/health` endpoints, but there's no unified view. When something breaks, diagnosing which service is down requires checking each individually.

### Scope
- Create a dashboard page that polls all service health endpoints
- Show status indicators (green/yellow/red) for each service
- Display response times and last-checked timestamps
- Available to platform admins only

### Files to create
- `src/app/admin/health/page.tsx` — health dashboard page
- `src/app/api/admin/health/route.ts` — BFF endpoint that aggregates health checks

### Files to modify
- `src/components/navigation/AdminSidebar.tsx` — add "Health" link

### Implementation spec

```typescript
// src/app/api/admin/health/route.ts
import { NextResponse } from 'next/server';
import { getServiceBaseUrl } from '@/lib/env';

const SERVICES = [
  { name: 'Auth', key: 'AUTH_SERVICE_URL' as const },
  { name: 'Platform', key: 'PLATFORM_SERVICE_URL' as const },
  { name: 'Clients', key: 'CLIENTS_SERVICE_URL' as const },
  { name: 'Social', key: 'SOCIAL_SERVICE_URL' as const },
  { name: 'Intelligence', key: 'INTELLIGENCE_SERVICE_URL' as const },
];

export async function GET() {
  const results = await Promise.allSettled(
    SERVICES.map(async (svc) => {
      const url = getServiceBaseUrl(svc.key);
      const start = Date.now();
      try {
        const res = await fetch(`${url}/health`, {
          signal: AbortSignal.timeout(5000),
          cache: 'no-store',
        });
        return {
          name: svc.name,
          status: res.ok ? 'healthy' : 'degraded',
          statusCode: res.status,
          responseMs: Date.now() - start,
          checkedAt: new Date().toISOString(),
        };
      } catch {
        return {
          name: svc.name,
          status: 'down',
          statusCode: null,
          responseMs: Date.now() - start,
          checkedAt: new Date().toISOString(),
        };
      }
    }),
  );

  const services = results.map((r) =>
    r.status === 'fulfilled' ? r.value : { name: 'Unknown', status: 'error', responseMs: 0, checkedAt: new Date().toISOString() },
  );

  return NextResponse.json({ services, overall: services.every(s => s.status === 'healthy') ? 'healthy' : 'degraded' });
}
```

### Acceptance criteria
- [ ] Health page shows all 5 services with color-coded status
- [ ] Response time displayed for each service
- [ ] Auto-refreshes every 30s
- [ ] "Overall" status badge at the top (all green = healthy)
- [ ] Only accessible to platform admins (redirects others)

### Review checklist (Opus)
- [ ] Health check timeout (5s) prevents page hang if a service is completely down
- [ ] `Promise.allSettled` used (not `Promise.all`) so one failure doesn't block others
- [ ] Admin auth check on the API route (not just the page)
- [ ] No credentials leak in health responses
- [ ] Consider adding DB connection health to each service's `/health` response

---

## Implementation workflow

### For Composer (fast model)

1. Read this document and the referenced source files
2. Implement one enhancement at a time, following the spec exactly
3. Run `npx tsc --noEmit` after each change to verify no type errors
4. Check lints on modified files
5. Mark each enhancement as complete

### For Opus (review)

1. Verify each implementation against the **acceptance criteria**
2. Walk through the **review checklist** item by item
3. Check for:
   - Type safety (no `any` casts, proper generics)
   - Error handling (try/catch, edge cases)
   - Memory management (cleanup, event listener removal)
   - Security (auth checks, input validation, XSS prevention)
   - Performance (no unnecessary re-renders, bundle size impact)
   - Accessibility (ARIA attributes, keyboard navigation, focus management)
4. Flag issues as `MUST FIX` (blocking) or `SHOULD FIX` (non-blocking)
5. Approve or request changes
