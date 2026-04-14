# UI/UX Enhancement Implementation Plan — 28 Items

**Execution model**: 7 sequential phases, each containing parallel batches of independent work.
**Estimated total**: ~3-4 sessions using Composer with fast model.

---

## Phase 1 — Quick Wins (Small, No Dependencies)
*Items: 5, 10, 11, 17 — All ≤ 30 lines changed per file*

### 1A. Touch-friendly brand actions (#5)
**File**: `src/app/dashboard/clients/page.tsx`
**Task**: Replace `opacity-0 group-hover:opacity-100` pattern on archive/restore/delete buttons (lines ~313-331) with an always-visible overflow menu (⋯) on mobile and hover-reveal on desktop.
**Changes**:
- Add state `const [menuOpenId, setMenuOpenId] = useState<string | null>(null)`
- Replace hidden buttons with: `<button className="md:opacity-0 md:group-hover:opacity-100 opacity-100">` or a `<details>` dropdown for touch
- Ensure tap targets are ≥ 44px

### 1B. Session expired message (#10)
**File**: `src/app/auth/login/page.tsx`
**Task**: Read `reason` from URL search params and show a banner when `reason=expired`.
**Changes**:
- Add `const reason = searchParams.get('reason')` (useSearchParams already likely imported)
- Before the form, render:
  ```tsx
  {reason === 'expired' && (
    <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
      Your session expired. Please sign in again.
    </div>
  )}
  ```

### 1C. Empty search state (#11)
**File**: `src/app/dashboard/clients/page.tsx`
**Task**: Show "No brands match" message when filter produces 0 results but brands exist.
**Changes**:
- After the `filtered` computation (~line 167), in the grid render section, add:
  ```tsx
  {clients.length > 0 && filtered.length === 0 && (
    <div className="col-span-full text-center py-12">
      <p className="text-slate-500">No brands match &ldquo;{search}&rdquo;</p>
      <button onClick={() => setSearch('')} className="mt-2 text-sm text-indigo-600 hover:underline">
        Clear search
      </button>
    </div>
  )}
  ```

### 1D. Sidebar aria-expanded (#17)
**File**: `src/components/navigation/Sidebar.tsx`
**Task**: Add `aria-expanded` and `aria-controls` to collapsible group buttons (~lines 188-203).
**Changes**:
- On the group toggle `<button>`, add:
  ```tsx
  aria-expanded={!collapsed[group.label]}
  aria-controls={`nav-group-${group.label.toLowerCase().replace(/\s/g, '-')}`}
  ```
- On the collapsible panel `<div>`, add matching `id`

---

## Phase 2 — Auth & Navigation Fixes (Medium, Interconnected)
*Items: 1, 2, 10 (extended), 18 — Auth cluster*

### 2A. Login callbackUrl support (#1)
**Files**:
- `src/lib/loginHelper.ts` (174 lines)
- `src/app/auth/login/page.tsx` (251 lines)
- `src/app/auth/callback/google/page.tsx` (65 lines)
- `src/app/auth/callback/github/page.tsx` (65 lines)
- NEW: `src/lib/safe-callback-url.ts`

**Task**: Honor `callbackUrl` query param after successful login/OAuth.

**Step 1** — Create `src/lib/safe-callback-url.ts`:
```typescript
export function getSafeCallbackUrl(raw: string | null): string {
  if (!raw) return '/dashboard';
  try {
    const url = new URL(raw, window.location.origin);
    if (url.origin !== window.location.origin) return '/dashboard';
    if (url.pathname.startsWith('/api/')) return '/dashboard';
    return url.pathname + url.search;
  } catch {
    return '/dashboard';
  }
}
```

**Step 2** — In `loginHelper.ts`, modify `getPostLoginRedirect`:
- Accept optional `callbackUrl?: string` parameter
- Return `getSafeCallbackUrl(callbackUrl)` when provided, before default logic

**Step 3** — In `login/page.tsx`:
- Read `callbackUrl` from `useSearchParams`
- Pass to `getPostLoginRedirect(data, callbackUrl)` after successful login
- Also pass to OAuth redirects (append `?callbackUrl=` to OAuth authorize URL state)

**Step 4** — In `callback/google/page.tsx` and `callback/github/page.tsx`:
- Read `callbackUrl` from URL params or OAuth state
- Use `getSafeCallbackUrl(callbackUrl)` instead of hardcoded `/dashboard`

### 2B. OAuth on signup (#2)
**Files**:
- `src/app/auth/signup/page.tsx` (314 lines)
- Reference: `src/app/auth/login/page.tsx` (OAuth pattern)

**Task**: Add Google/GitHub OAuth buttons to signup page, matching login page pattern.

**Changes**:
- Extract OAuth button section from `login/page.tsx` into understanding of the `startOAuth` pattern
- Add same buttons below the signup form with "Or continue with" divider
- OAuth callback already handles account creation for new users (verify in auth service)
- Carry `callbackUrl` and `couponCode` through OAuth state param

### 2C. Command palette in admin (#18)
**Files**:
- `src/app/admin/layout.tsx` (43 lines)
- Reference: `src/app/dashboard/layout.tsx` (71 lines)
- `src/components/ui/CommandPalette.tsx` (226 lines)

**Task**: Mount `CommandPaletteProvider` and keyboard shortcuts in admin layout.

**Changes**:
- In `admin/layout.tsx`, wrap children with `CommandPaletteProvider`
- Add `DashboardShortcuts` (or a lighter `AdminShortcuts` variant)
- In `CommandPalette.tsx`, add admin-specific entries when route starts with `/admin` (partners, plans, audit logs, settings)
- Add `CommandPaletteTrigger` to `AdminSidebar.tsx` headerRight slot

---

## Phase 3 — Content Calendar Enhancements
*Items: 3, 4, 13, 19 — All in ContentCalendar.tsx (983 lines)*

### 3A. Publishing platform match (#3)
**File**: `src/components/content/ContentCalendar.tsx`
**Task**: Default `selectedConnectionId` to match the post's platform.
**Changes** (in useEffect ~lines 507-523):
```typescript
// Replace: const first = usable[0];
// With:
const platformMatch = usable.find(c => c.platform === previewItem?.platform);
const first = platformMatch ?? usable[0];
```

### 3B. Unscheduled posts backlog (#4)
**File**: `src/components/content/ContentCalendar.tsx`
**Task**: Add an "Unscheduled" panel showing items with no `scheduledFor`.
**Changes**:
- After the calendar grid, add a collapsible section:
  ```tsx
  {(itemsByDay['unscheduled'] ?? []).length > 0 && (
    <div className="mt-4 p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border">
      <h4 className="text-sm font-medium text-slate-700 mb-2">
        Unscheduled ({itemsByDay['unscheduled'].length})
      </h4>
      <div className="flex flex-wrap gap-2">
        {itemsByDay['unscheduled'].map(item => (
          <button key={item.id} draggable
            onDragStart={e => { e.dataTransfer.setData('text/plain', item.id); setDragItemId(item.id); }}
            onClick={() => openPreview(item)}
            className="text-xs px-3 py-1.5 rounded-lg bg-white border truncate max-w-[200px]">
            {item.title || 'Untitled'}
          </button>
        ))}
      </div>
    </div>
  )}
  ```
- Allow drag FROM this section onto day cells

### 3C. New blank post (#13)
**File**: `src/components/content/ContentCalendar.tsx`
**Task**: Add a "+" button on day cells and a "New Draft" action.
**Changes**:
- In each day cell, add a small "+" button:
  ```tsx
  <button onClick={() => createBlankPost(dateStr)} className="opacity-0 group-hover:opacity-100 ...">+</button>
  ```
- Add `createBlankPost` function that POSTs minimal content item:
  ```typescript
  async function createBlankPost(dateStr: string) {
    const res = await apiFetch(`/api/clients/${clientId}/content`, {
      method: 'POST',
      body: JSON.stringify({ title: '', caption: '', platform: 'instagram', scheduledFor: dateStr }),
    });
    if (res.ok) { refetchContent(); toast.success('Draft created'); }
  }
  ```
- Backend may need to accept minimal POST body (verify clients-service content route accepts empty title/caption)

### 3D. Calendar platform filter (#19)
**File**: `src/components/content/ContentCalendar.tsx`
**Task**: Add platform filter chips above the calendar.
**Changes**:
- Add state: `const [platformFilter, setPlatformFilter] = useState<string | null>(null)`
- Extract unique platforms from `calendarItems`
- Render filter chips below the Week/Month toggle:
  ```tsx
  <div className="flex gap-1.5 flex-wrap">
    <button onClick={() => setPlatformFilter(null)} className={platformFilter === null ? 'bg-indigo-100' : 'bg-slate-100'}>All</button>
    {uniquePlatforms.map(p => (
      <button key={p} onClick={() => setPlatformFilter(p)} className={platformFilter === p ? PLATFORM_COLORS[p].bg : 'bg-slate-100'}>
        {p}
      </button>
    ))}
  </div>
  ```
- Filter `itemsByDay` computation: `items.filter(i => !platformFilter || i.platform === platformFilter)`

---

## Phase 4 — Component Library & Shared Patterns
*Items: 8, 12, 16 — Shared UI components*

### 4A. Modal focus trap (#8)
**File**: `src/components/ui/Dialog.tsx` (60 lines)
**Task**: Add focus trap, initial focus, and focus restoration.
**Changes**:
- Add `useRef` for previously focused element
- On open: store `document.activeElement`, focus first focusable inside dialog
- Add `onKeyDown` handler for Tab cycling (tab trap):
  ```typescript
  function trapFocus(e: KeyboardEvent) {
    if (e.key !== 'Tab') return;
    const focusable = dialogRef.current?.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (!focusable?.length) return;
    const first = focusable[0] as HTMLElement;
    const last = focusable[focusable.length - 1] as HTMLElement;
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  ```
- On close: restore focus to previously focused element
- Add `aria-describedby` prop support

### 4B. Branded ConfirmDialog (#12)
**Files**:
- NEW: `src/components/ui/ConfirmDialog.tsx`
- NEW: `src/hooks/use-confirm.ts`
- Then update 18 files that use `window.confirm()`

**Step 1** — Create `src/components/ui/ConfirmDialog.tsx`:
```typescript
interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;      // default "Confirm"
  confirmVariant?: 'primary' | 'destructive';  // default 'destructive'
  loading?: boolean;
}
```
Build using existing `Dialog.tsx` as base, with:
- Title + description + Cancel/Confirm buttons
- Destructive variant: red confirm button
- Loading state on confirm button

**Step 2** — Create `src/hooks/use-confirm.ts`:
```typescript
// Returns [ConfirmDialogElement, confirm(opts)] — imperative API
export function useConfirm(): [React.ReactNode, (opts: ConfirmOpts) => Promise<boolean>]
```

**Step 3** — Replace `window.confirm()` across all 18 files (batch via fast model):
- Each replacement: `if (!confirm('Delete?')) return;` →
  ```tsx
  const ok = await confirm({ title: 'Delete item?', description: '...' });
  if (!ok) return;
  ```

### 4C. Skeleton loaders (#16)
**Files**:
- `src/app/dashboard/loading.tsx` (10 lines) — replace spinner with skeleton
- `src/components/dashboard/ActivityFeed.tsx` — replace "Loading..." with skeleton rows
- `src/components/ui/Skeleton.tsx` — reference for patterns

**Task**: Standardize loading states.

**Changes for `dashboard/loading.tsx`**:
```tsx
export default function DashboardLoading() {
  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => <div key={i} className="h-24 bg-slate-100 rounded-xl animate-pulse" />)}
      </div>
      <div className="h-64 bg-slate-100 rounded-xl animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[...Array(6)].map((_, i) => <div key={i} className="h-40 bg-slate-100 rounded-xl animate-pulse" />)}
      </div>
    </div>
  );
}
```

**Changes for `ActivityFeed.tsx`**:
- Replace `"Loading…"` with 3 skeleton rows:
```tsx
{isLoading && [...Array(3)].map((_, i) => (
  <div key={i} className="flex items-center gap-3 py-3">
    <div className="h-8 w-8 rounded-full bg-slate-100 animate-pulse" />
    <div className="flex-1 space-y-1.5">
      <div className="h-3 w-3/4 bg-slate-100 rounded animate-pulse" />
      <div className="h-2.5 w-1/2 bg-slate-100 rounded animate-pulse" />
    </div>
  </div>
))}
```

---

## Phase 5 — Content & Strategy Polish
*Items: 14, 15, 20, 21, 22, 23, 24*

### 5A. Video aspect ratio presets (#14)
**File**: `src/components/cms/MediaPicker.tsx` (343 lines)
**Task**: Replace hardcoded `16:9` with platform-aware presets.
**Changes**:
- Add state: `const [videoAspect, setVideoAspect] = useState('16:9')`
- Render preset selector near AI video section:
  ```tsx
  <div className="flex gap-2">
    {[
      { label: '16:9 Landscape', value: '16:9' },
      { label: '9:16 Vertical', value: '9:16' },
      { label: '1:1 Square', value: '1:1' },
    ].map(opt => (
      <button key={opt.value} onClick={() => setVideoAspect(opt.value)}
        className={videoAspect === opt.value ? 'ring-2 ring-indigo-500' : ''}>
        {opt.label}
      </button>
    ))}
  </div>
  ```
- Auto-select based on `platform` prop: TikTok/Instagram Reels → `9:16`, YouTube → `16:9`, Feed → `1:1`
- Pass `aspectRatio: videoAspect` in the AI video request body

### 5B. Brand Voice checker UI (#15)
**File**: `src/components/dashboard/BrandVoiceCard.tsx` (143 lines)
**Task**: Add a "Voice Check" section below the DNA display.
**Changes**:
- Add state for checker: `checkText`, `checkResult`, `checking`
- Add UI section (collapsible):
  ```tsx
  <div className="mt-6 border-t pt-4">
    <h4 className="text-sm font-semibold mb-2">Voice Check</h4>
    <textarea value={checkText} onChange={e => setCheckText(e.target.value)}
      placeholder="Paste your content here to check brand voice alignment..."
      className="w-full h-24 text-sm border rounded-lg p-3" />
    <button onClick={runVoiceCheck} disabled={checking || checkText.length < 5}
      className="mt-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm">
      {checking ? 'Checking...' : 'Check Voice'}
    </button>
    {checkResult && (
      <div className="mt-3 p-4 bg-slate-50 rounded-lg">
        <div className="flex items-center gap-2">
          <span className="text-2xl font-bold">{checkResult.score}</span>
          <span className={`text-sm font-medium ${scoreColor(checkResult.verdict)}`}>
            {checkResult.verdict.replace(/_/g, ' ')}
          </span>
        </div>
        {checkResult.issues?.map((issue, i) => (
          <div key={i} className="mt-2 text-sm">
            <span className="font-medium">{issue.area}:</span> {issue.detail}
            <p className="text-indigo-600 text-xs mt-0.5">→ {issue.suggestion}</p>
          </div>
        ))}
        {checkResult.rewriteSuggestion && (
          <div className="mt-3 p-3 bg-indigo-50 rounded-lg text-sm">
            <p className="font-medium text-indigo-700 mb-1">Suggested rewrite:</p>
            <p className="text-indigo-900">{checkResult.rewriteSuggestion}</p>
          </div>
        )}
      </div>
    )}
  </div>
  ```
- `runVoiceCheck` calls `POST /api/clients/${clientId}/voice-check` with `{ text: checkText }`

### 5C. Mobile-friendly content move (#20)
**File**: `src/components/content/ContentCalendar.tsx`
**Task**: Add "Move to date" in preview modal as mobile alternative to DnD.
**Changes**:
- In the preview modal, add a date picker:
  ```tsx
  <div className="mt-3">
    <label className="text-xs text-slate-500 block mb-1">Move to date</label>
    <input type="date" value={moveDate}
      onChange={e => { setMoveDate(e.target.value); handleMoveToDate(previewItem.id, e.target.value); }}
      className="text-sm border rounded-lg px-3 py-1.5" />
  </div>
  ```
- `handleMoveToDate` PATCHes `scheduledFor` (same as drag-drop handler)
- This is simpler than integrating a DnD library and solves the mobile problem

### 5D. Strategy PDF blob download (#21)
**Files**:
- `src/components/strategy/StrategyDisplay.tsx` (534 lines)
- `src/lib/strategy-report-print.ts` (182 lines)

**Task**: Replace `window.open` + `print()` with iframe-based or blob-based PDF.
**Changes**:
- Keep `buildStrategyPrintHtml` as-is
- Replace the download handler to use a hidden iframe approach (more reliable than window.open):
  ```typescript
  const iframe = document.createElement('iframe');
  iframe.style.display = 'none';
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument!;
  doc.open();
  doc.write(fullHtml);
  doc.close();
  iframe.contentWindow!.focus();
  iframe.contentWindow!.print();
  setTimeout(() => document.body.removeChild(iframe), 1000);
  ```
- Alternative: add `html2pdf.js` dependency for true PDF blob download without print dialog
  - `pnpm add html2pdf.js` in root
  - ```typescript
    const html2pdf = (await import('html2pdf.js')).default;
    html2pdf().from(fullHtml).set({ margin: 10, filename: `strategy-${businessName}.pdf` }).save();
    ```

### 5E. Pending approvals deep links (#22)
**File**: `src/components/dashboard/PendingApprovals.tsx` (103 lines)
**Task**: Make each approval item a link to the content in studio.
**Changes**:
- Import `Link` from `next/link`
- Wrap each approval item:
  ```tsx
  <Link href={`/dashboard/${approval.clientId}?tab=studio&highlight=${approval.contentId}`}
    className="text-indigo-600 hover:underline text-sm">
    View in Studio →
  </Link>
  ```
- In `ContentCalendar.tsx`: read `highlight` from searchParams, auto-open preview for that item

### 5F. Platform video previews (#23)
**File**: `src/components/content/SocialPostPreview.tsx` (181 lines)
**Task**: Add video support and platform-specific aspect ratios.
**Changes**:
- Accept `videoUrl` prop
- In TikTok/Reels/Shorts layouts, use 9:16 container:
  ```tsx
  {videoUrl ? (
    <video src={videoUrl} controls className="w-full aspect-[9/16] object-cover rounded" />
  ) : imageUrl ? (
    <img src={imageUrl} ... />
  ) : null}
  ```
- In YouTube layout, use 16:9 container with `<video>` when `videoUrl` present
- In generic layout, detect and use appropriate element

### 5G. Discovery progress indicator (#24)
**File**: `src/components/discovery/DiscoveryChat.tsx` (1132 lines)
**Task**: Surface progress info in chat header.
**Changes**:
- The file already computes progress/phase internally
- Add a progress bar in the chat header area:
  ```tsx
  <div className="flex items-center gap-3 px-4 py-2 border-b bg-slate-50">
    <div className="flex-1">
      <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
        <div className="h-full bg-indigo-500 rounded-full transition-all"
          style={{ width: `${progressPercent}%` }} />
      </div>
    </div>
    <span className="text-xs text-slate-500 whitespace-nowrap">
      {currentPhaseLabel} · {answeredCount}/{totalQuestions}
    </span>
  </div>
  ```

---

## Phase 6 — Dark Mode, Analytics & Billing
*Items: 6, 7, 25 — Larger scope changes*

### 6A. Analytics period alignment (#6)
**Files**:
- `src/app/dashboard/[clientId]/analytics/page.tsx` (104 lines)
- `src/app/dashboard/[clientId]/analytics/StoredMetricsSection.tsx` (163 lines)
- `src/app/dashboard/[clientId]/analytics/useAnalyticsPageData.ts` (300 lines)

**Task**: Filter stored metrics by selected period.
**Changes**:
- Pass `periodDays` to `StoredMetricsSection` as prop
- In `StoredMetricsSection`, filter `metrics` by date:
  ```typescript
  const cutoff = new Date(Date.now() - periodDays * 86_400_000);
  const filtered = metrics.filter(m => new Date(m.date ?? m.createdAt) >= cutoff);
  ```
- Update section title to show period: "Performance Metrics (Last {periodDays} days)"
- Add "All time" option to `AnalyticsPageHeader` period chips

### 6B. Dark mode systematic pass (#7)
**Files** (primary):
- `src/app/dashboard/layout.tsx` — shell bg/border
- `src/app/globals.css` — gradient overrides
- `src/components/navigation/Sidebar.tsx` — nav bg/text
- `src/components/navigation/DashboardSidebar.tsx` — sidebar bg/text

**Files** (secondary — high-traffic surfaces):
- `src/app/dashboard/page.tsx` — dashboard home cards
- `src/app/dashboard/clients/page.tsx` — brand list
- `src/app/dashboard/[clientId]/page.tsx` — brand workspace
- `src/app/dashboard/settings/page.tsx` — settings
- `src/app/dashboard/usage/page.tsx` — billing
- `src/components/ui/Dialog.tsx` — modal overlay
- `src/components/ui/CommandPalette.tsx` — palette
- All dashboard tab components (10+ files)

**Strategy**: Systematic find-and-add approach:
1. `layout.tsx`: `bg-gray-50` → `bg-gray-50 dark:bg-slate-950`
2. Sidebar: `bg-white` → `bg-white dark:bg-slate-900`, borders → `dark:border-slate-800`
3. Cards/panels: `bg-white` → `bg-white dark:bg-slate-800/60`
4. Text: `text-slate-900` → `text-slate-900 dark:text-slate-100`
5. Borders: `border-slate-200` → `border-slate-200 dark:border-slate-700`
6. Gradient: add `.dark .bg-dashboard-gradient` in globals.css
7. Inputs: add `dark:bg-slate-800 dark:border-slate-600 dark:text-white`

**Execution**: Best done as a batch grep-and-replace across dashboard files. Fast model can handle file-by-file with the pattern above.

### 6C. Billing UX polish (#25)
**File**: `src/app/dashboard/usage/page.tsx` (676 lines)
**Task**: Improve messaging, naming, and modal patterns.
**Changes**:
1. Section header: "Credits & Plans" → "Subscription & Billing"
2. `topupMessage` banner — add semantic colors:
   ```tsx
   const bannerClass = topupMessage.includes('success') ? 'bg-green-50 border-green-200 text-green-800'
     : topupMessage.includes('cancel') ? 'bg-amber-50 border-amber-200 text-amber-800'
     : 'bg-red-50 border-red-200 text-red-800';
   ```
3. Plan picker: wrap in shared `Dialog` component instead of inline card
4. Add "Manage Subscription" link to Stripe portal (if not already present)
5. Add Sidebar label update: in `DashboardSidebar.tsx`, rename "Usage" to "Billing"

---

## Phase 7 — Advanced Features
*Items: 9, 20 (advanced), 26, 27, 28 — Larger scope*

### 7A. Public onboarding draft save (#9)
**File**: `src/app/onboard/[token]/page.tsx` (179 lines)
**Task**: Add sessionStorage persistence and step splitting.
**Changes**:
1. Split form into 2-3 steps with a stepper UI:
   - Step 1: Business basics (name, website, industry)
   - Step 2: Social & audience (handles, description, goals)
   - Step 3: Review & submit
2. Auto-save to `sessionStorage` on every field change:
   ```typescript
   useEffect(() => {
     sessionStorage.setItem(`onboard-${token}`, JSON.stringify(formState));
   }, [formState, token]);
   ```
3. On mount, restore from `sessionStorage` if exists
4. Add step indicator (dots or numbered bar)

### 7B. Admin audit log filters (#26)
**Files**:
- `src/app/admin/audit-logs/page.tsx` (127 lines)
- Backend: `apps/platform-service/src/routes/admin.ts` (audit log query endpoint)

**Task**: Add date range, actor, and action type filters.
**Changes** (frontend):
- Add filter state: `actor`, `actionType`, `dateFrom`, `dateTo`
- Add filter bar above the table:
  ```tsx
  <div className="flex flex-wrap gap-3 mb-4">
    <input type="text" placeholder="Filter by actor..." value={actor} onChange={...} />
    <select value={actionType} onChange={...}>
      <option value="">All actions</option>
      {actionTypes.map(t => <option key={t}>{t}</option>)}
    </select>
    <input type="date" value={dateFrom} ... />
    <input type="date" value={dateTo} ... />
  </div>
  ```
- Pass filters as query params: `?page=1&actor=...&action=...&from=...&to=...`
- Pretty-print `details` in expandable row instead of raw JSON:
  ```tsx
  <pre className="text-xs bg-slate-50 p-2 rounded mt-1 max-h-40 overflow-auto">
    {JSON.stringify(log.details, null, 2)}
  </pre>
  ```
- Sync `page` to URL for shareable links

**Changes** (backend):
- In platform-service audit log query, add optional `where` filters for actor, actionType, and date range

### 7C. Notification center enhancement (#27)
**Files**:
- `src/components/notifications/NotificationBell.tsx` (204 lines) — already exists
- `src/components/navigation/DashboardSidebar.tsx` — already mounts bell

**Task**: Enhance existing NotificationBell into a richer notification center.
**Changes**:
- Add notification categories: `system`, `content`, `billing`, `team`
- Add filter tabs in the dropdown panel
- Add "Mark all as read" action
- Add "View all" link to a dedicated `/dashboard/notifications` page (new)
- NEW: `src/app/dashboard/notifications/page.tsx` — full notification history with pagination
- Ensure notifications include: low credit warnings, failed publishes, Pulse completion, team invites, strategy ready

### 7D. Onboarding product tour (#28)
**Files**:
- `src/components/tours/DashboardTourTrigger.tsx` (32 lines) — already exists
- `src/lib/tours/agencyTour.ts` — step definitions already exist
- `src/lib/tours/runAgencyTour.ts` (26 lines) — uses `driver.js`
- `src/app/dashboard/welcome/page.tsx` (167 lines) — checklist

**Task**: Wire tour into welcome flow and expand step definitions.
**Changes**:
1. In `welcome/page.tsx`, add a prominent "Take a guided tour" button that calls `runAgencyTour()`
2. Expand `agencyTour.ts` steps to cover:
   - Sidebar navigation (brands, tools, settings)
   - Brand workspace tabs (Pulse, Strategy, Studio, Channels)
   - Content calendar (generate, schedule, publish)
   - Command palette (⌘K)
3. Auto-trigger tour for first-time users (check `localStorage` flag `sabuji_tour_completed`)
4. Add `data-tour` attributes to any new target elements
5. Ensure tour is skippable at any step
6. On completion, set `sabuji_tour_completed` in localStorage

---

## Execution Summary

| Phase | Items | Est. Files | Parallel Batches | Model |
|-------|-------|-----------|------------------|-------|
| **P1** Quick Wins | #5, #10, #11, #17 | 3 files | 4 parallel | fast |
| **P2** Auth & Nav | #1, #2, #18 | 8 files + 1 new | 3 parallel | fast |
| **P3** Calendar | #3, #4, #13, #19 | 1 file (big) | Sequential in file | fast |
| **P4** Shared UI | #8, #12, #16 | 3 + 18 replacements + 2 new | 3 parallel then batch | fast |
| **P5** Content Polish | #14, #15, #20, #21, #22, #23, #24 | 7 files | 7 parallel | fast |
| **P6** Dark/Analytics | #6, #7, #25 | 15+ files | 3 batches | fast |
| **P7** Advanced | #9, #26, #27, #28 | 8 files + 2 new | 4 parallel | fast |

**Total**: ~60 files modified, ~5 new files created
**Estimated sessions**: 3-4 focused Composer sessions

---

## Dependency Graph

```
Phase 1 (no deps) ──→ can start immediately
Phase 2 (no deps) ──→ can start immediately (parallel with P1)
Phase 3 (no deps) ──→ can start immediately (parallel with P1/P2)
Phase 4A (Dialog.tsx) ──→ Phase 4B (ConfirmDialog depends on Dialog)
Phase 4C (no deps) ──→ can start immediately
Phase 5 (no deps) ──→ can start immediately
Phase 6B (dark mode) ──→ after Phase 4A (Dialog dark mode)
Phase 7 ──→ after Phase 4B (ConfirmDialog available for admin)
```

**Recommended parallel execution**:
- Session 1: P1 (all 4) + P2A + P3A + P3B
- Session 2: P2B + P2C + P3C + P3D + P4A + P4C
- Session 3: P4B (ConfirmDialog + 18 replacements) + P5 (all 7)
- Session 4: P6 (all 3) + P7 (all 4)
