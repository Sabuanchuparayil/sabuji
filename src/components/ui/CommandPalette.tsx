"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { Command } from "cmdk";
import { useClientsList } from "@/hooks/use-clients-list";

type PaletteCtx = { setOpen: (open: boolean) => void };

const CommandPaletteContext = createContext<PaletteCtx | null>(null);

export function useCommandPalette() {
  const ctx = useContext(CommandPaletteContext);
  if (!ctx) {
    throw new Error("useCommandPalette must be used within CommandPaletteProvider");
  }
  return ctx;
}

/**
 * Opens the command palette (e.g. mobile search button). Prefer ⌘K / Ctrl+K when available.
 * Renders nothing if the provider is not mounted.
 */
export function CommandPaletteTrigger() {
  const ctx = useContext(CommandPaletteContext);
  if (!ctx) return null;
  const { setOpen } = ctx;
  return (
    <button
      type="button"
      data-tour="command-palette"
      onClick={() => setOpen(true)}
      className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors md:hidden"
      aria-label="Open command palette"
    >
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
        />
      </svg>
    </button>
  );
}

export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const setOpenStable = useCallback((v: boolean) => setOpen(v), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const ctx = useMemo(() => ({ setOpen: setOpenStable }), [setOpenStable]);

  return (
    <CommandPaletteContext.Provider value={ctx}>
      {children}
      <CommandPaletteDialog open={open} onOpenChange={setOpen} />
    </CommandPaletteContext.Provider>
  );
}

function CommandPaletteDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");
  const { data: brands = [], isFetching } = useClientsList(false, { enabled: open });

  const run = useCallback(
    (fn: () => void) => {
      fn();
      onOpenChange(false);
    },
    [onOpenChange],
  );

  const partnerNav = useMemo(
    () =>
      [
        { id: "p-dash", label: "Home", href: "/dashboard" },
        { id: "p-brands", label: "All brands", href: "/dashboard/clients" },
        { id: "p-channels", label: "Connected accounts", href: "/dashboard/channels" },
        { id: "p-lib", label: "Media library", href: "/dashboard/library" },
        { id: "p-intel", label: "Market intelligence", href: "/dashboard/intelligence" },
        { id: "p-listen", label: "Social listening", href: "/dashboard/listening" },
        { id: "p-ads", label: "Ad manager", href: "/dashboard/ads" },
        { id: "p-team", label: "Team hub", href: "/dashboard/team" },
        { id: "p-billing", label: "Billing & plans", href: "/dashboard/usage" },
        { id: "p-leaderboard", label: "Pulse leaderboard", href: "/dashboard/intelligence/leaderboard" },
        { id: "p-referrals", label: "Referrals", href: "/dashboard/referrals" },
        { id: "p-webhooks", label: "Webhooks", href: "/dashboard/webhooks" },
        { id: "p-notifications", label: "Notifications", href: "/dashboard/notifications" },
        { id: "p-settings", label: "Settings", href: "/dashboard/settings" },
        { id: "p-support", label: "Support", href: "/dashboard/support" },
      ] as const,
    [],
  );

  const adminNav = useMemo(
    () =>
      [
        { id: "a-home", label: "Partners", href: "/admin" },
        { id: "a-pulse-leads", label: "Pulse Leads", href: "/admin/pulse-leads" },
        { id: "a-plans", label: "Plans", href: "/admin/plans" },
        { id: "a-api", label: "API & Platform", href: "/admin/api-settings" },
        { id: "a-roles", label: "Roles & permissions", href: "/admin/roles" },
        { id: "a-webhooks", label: "Webhooks", href: "/admin/webhooks" },
        { id: "a-storage", label: "File storage", href: "/admin/storage" },
        { id: "a-health", label: "Service health", href: "/admin/health" },
        { id: "a-dash", label: "Partner dashboard", href: "/dashboard" },
      ] as const,
    [],
  );

  const pageNav = isAdmin ? adminNav : partnerNav;

  const firstBrandId = brands[0]?.id;

  return (
    <Command.Dialog
      open={open}
      onOpenChange={onOpenChange}
      label="Command menu"
      overlayClassName="fixed inset-0 z-[80] bg-black/40 dark:bg-black/60 backdrop-blur-sm"
      contentClassName="fixed left-1/2 top-[15%] z-[81] w-[min(100vw-2rem,520px)] -translate-x-1/2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
    >
      <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-700 px-3">
        <svg
          className="h-5 w-5 shrink-0 text-slate-400 dark:text-slate-500"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        <Command.Input
          placeholder={isAdmin ? "Search brands, admin pages…" : "Search brands, pages, actions…"}
          className="flex-1 py-3 text-sm outline-none bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
          aria-label="Command palette search"
        />
      </div>
      <Command.List className="max-h-[min(60vh,420px)] overflow-y-auto p-2">
        {isFetching && open && (
          <div className="px-3 py-2 text-xs text-slate-500 dark:text-slate-400">Loading brands…</div>
        )}
        <Command.Empty className="px-3 py-6 text-center text-sm text-slate-500 dark:text-slate-400">No matches.</Command.Empty>

        <Command.Group
          heading="Actions"
          className="px-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-slate-500 dark:[&_[cmdk-group-heading]]:text-slate-400"
        >
          {isAdmin ? (
            <>
              <Command.Item
                value="admin partners home"
                onSelect={() => run(() => router.push("/admin"))}
                className="flex cursor-pointer flex-col rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-slate-100 aria-selected:bg-indigo-50 dark:aria-selected:bg-indigo-950/50"
              >
                <span className="font-medium">Partners (admin)</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">Platform partner list</span>
              </Command.Item>
              <Command.Item
                value="partner pulse dashboard"
                onSelect={() => run(() => router.push("/dashboard"))}
                className="flex cursor-pointer flex-col rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-slate-100 aria-selected:bg-indigo-50 dark:aria-selected:bg-indigo-950/50"
              >
                <span className="font-medium">Partner Pulse dashboard</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">Agency workspace home</span>
              </Command.Item>
              <Command.Item
                value="run pulse presence first brand"
                onSelect={() =>
                  run(() =>
                    router.push(firstBrandId ? `/dashboard/${encodeURIComponent(firstBrandId)}/pulse` : "/dashboard/clients"),
                  )
                }
                className="flex cursor-pointer flex-col rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-slate-100 aria-selected:bg-indigo-50 dark:aria-selected:bg-indigo-950/50"
              >
                <span className="font-medium">Open first brand</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">Jump to Pulse for your first brand</span>
              </Command.Item>
            </>
          ) : (
            <>
              <Command.Item
                value="new brand create"
                onSelect={() => run(() => router.push("/dashboard/clients/new"))}
                className="flex cursor-pointer flex-col rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-slate-100 aria-selected:bg-indigo-50 dark:aria-selected:bg-indigo-950/50"
              >
                <span className="font-medium">New brand</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">Create a brand workspace</span>
              </Command.Item>
              <Command.Item
                value="run pulse presence first brand"
                onSelect={() =>
                  run(() =>
                    router.push(firstBrandId ? `/dashboard/${encodeURIComponent(firstBrandId)}/pulse` : "/dashboard/clients"),
                  )
                }
                className="flex cursor-pointer flex-col rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-slate-100 aria-selected:bg-indigo-50 dark:aria-selected:bg-indigo-950/50"
              >
                <span className="font-medium">Open first brand</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">Jump to Pulse for your first brand</span>
              </Command.Item>
              <Command.Item
                value="create content library media"
                onSelect={() => run(() => router.push("/dashboard/library"))}
                className="flex cursor-pointer flex-col rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-slate-100 aria-selected:bg-indigo-50 dark:aria-selected:bg-indigo-950/50"
              >
                <span className="font-medium">Media library</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">Upload and manage creatives</span>
              </Command.Item>
              {firstBrandId ? (
                <>
                  <Command.Item
                    value="content studio calendar"
                    onSelect={() => run(() => router.push(`/dashboard/${encodeURIComponent(firstBrandId)}/studio`))}
                    className="flex cursor-pointer flex-col rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-slate-100 aria-selected:bg-indigo-50 dark:aria-selected:bg-indigo-950/50"
                  >
                    <span className="font-medium">Content studio</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">Calendar and publish outbox</span>
                  </Command.Item>
                  <Command.Item
                    value="connect channel oauth"
                    onSelect={() => run(() => router.push(`/dashboard/${encodeURIComponent(firstBrandId)}/channels`))}
                    className="flex cursor-pointer flex-col rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-slate-100 aria-selected:bg-indigo-50 dark:aria-selected:bg-indigo-950/50"
                  >
                    <span className="font-medium">Connect channel</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">Link social accounts for publishing</span>
                  </Command.Item>
                  <Command.Item
                    value="campaign planner"
                    onSelect={() =>
                      run(() => router.push(`/dashboard/${encodeURIComponent(firstBrandId)}/channels/campaign-planner`))
                    }
                    className="flex cursor-pointer flex-col rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-slate-100 aria-selected:bg-indigo-50 dark:aria-selected:bg-indigo-950/50"
                  >
                    <span className="font-medium">Campaign planner</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">AI campaign content plans</span>
                  </Command.Item>
                </>
              ) : null}
            </>
          )}
        </Command.Group>

        <Command.Group
          heading="Brands"
          className="px-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-slate-500 dark:[&_[cmdk-group-heading]]:text-slate-400"
        >
          {brands.map((b) => (
            <Command.Item
              key={b.id}
              value={`${b.businessName} ${b.industry} studio competitors`}
              keywords={[b.businessName, b.industry, "studio", "pulse", "competitors"].filter(Boolean)}
              onSelect={() => run(() => router.push(`/dashboard/${encodeURIComponent(b.id)}/pulse`))}
              className="flex cursor-pointer flex-col rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-slate-100 aria-selected:bg-indigo-50 dark:aria-selected:bg-indigo-950/50"
            >
              <span className="font-medium">{b.businessName}</span>
              {b.industry ? <span className="text-xs text-slate-500 dark:text-slate-400">{b.industry}</span> : null}
            </Command.Item>
          ))}
          {brands.map((b) => (
            <Command.Item
              key={`${b.id}-studio`}
              value={`${b.businessName} content studio`}
              keywords={[b.businessName, "studio", "calendar"]}
              onSelect={() => run(() => router.push(`/dashboard/${encodeURIComponent(b.id)}/studio`))}
              className="cursor-pointer rounded-lg px-3 py-2 text-sm text-slate-600 dark:text-slate-400 aria-selected:bg-indigo-50 dark:aria-selected:bg-indigo-950/50"
            >
              {b.businessName} → Studio
            </Command.Item>
          ))}
        </Command.Group>

        <Command.Group
          heading="Pages"
          className="px-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-slate-500 dark:[&_[cmdk-group-heading]]:text-slate-400"
        >
          {pageNav.map((item) => (
            <Command.Item
              key={item.id}
              value={item.label}
              onSelect={() => run(() => router.push(item.href))}
              className="cursor-pointer rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-slate-100 aria-selected:bg-indigo-50 dark:aria-selected:bg-indigo-950/50"
            >
              {item.label}
            </Command.Item>
          ))}
        </Command.Group>
      </Command.List>
      <p className="border-t border-slate-100 dark:border-slate-700 px-3 py-2 text-[10px] text-slate-400 dark:text-slate-500">
        <kbd className="rounded border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 px-1 py-0.5 font-mono">⌘K</kbd> toggle ·{" "}
        <kbd className="rounded border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 px-1 py-0.5 font-mono">Esc</kbd> close
      </p>
    </Command.Dialog>
  );
}
