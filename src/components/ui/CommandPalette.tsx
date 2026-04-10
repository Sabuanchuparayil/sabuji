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
import { useRouter } from "next/navigation";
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
      onClick={() => setOpen(true)}
      className="p-2 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors md:hidden"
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
  const { data: brands = [], isFetching } = useClientsList(false, { enabled: open });

  const run = useCallback(
    (fn: () => void) => {
      fn();
      onOpenChange(false);
    },
    [onOpenChange],
  );

  const nav = useMemo(
    () =>
      [
        { id: "p-dash", label: "Pulse Dashboard", href: "/dashboard" },
        { id: "p-brands", label: "All brands", href: "/dashboard/clients" },
        { id: "p-channels", label: "Connected accounts", href: "/dashboard/channels" },
        { id: "p-lib", label: "Media library", href: "/dashboard/library" },
        { id: "p-intel", label: "Market intelligence", href: "/dashboard/intelligence" },
        { id: "p-listen", label: "Social listening", href: "/dashboard/listening" },
        { id: "p-ads", label: "Ad manager", href: "/dashboard/ads" },
        { id: "p-team", label: "Team hub", href: "/dashboard/team" },
        { id: "p-settings", label: "Settings", href: "/dashboard/settings" },
        { id: "p-support", label: "Support", href: "/dashboard/support" },
      ] as const,
    [],
  );

  const firstBrandId = brands[0]?.id;

  return (
    <Command.Dialog
      open={open}
      onOpenChange={onOpenChange}
      label="Command menu"
      overlayClassName="fixed inset-0 z-[80] bg-black/40 backdrop-blur-sm"
      contentClassName="fixed left-1/2 top-[15%] z-[81] w-[min(100vw-2rem,520px)] -translate-x-1/2 rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
    >
      <div className="flex items-center gap-2 border-b border-slate-100 px-3">
        <svg
          className="h-5 w-5 shrink-0 text-slate-400"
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
          placeholder="Search brands, pages, actions…"
          className="flex-1 py-3 text-sm outline-none bg-transparent placeholder:text-slate-400"
          aria-label="Command palette search"
        />
      </div>
      <Command.List className="max-h-[min(60vh,420px)] overflow-y-auto p-2">
        {isFetching && open && (
          <div className="px-3 py-2 text-xs text-slate-500">Loading brands…</div>
        )}
        <Command.Empty className="px-3 py-6 text-center text-sm text-slate-500">No matches.</Command.Empty>

        <Command.Group
          heading="Actions"
          className="px-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-slate-500"
        >
          <Command.Item
            value="new brand create"
            onSelect={() => run(() => router.push("/dashboard/clients/new"))}
            className="flex cursor-pointer flex-col rounded-lg px-3 py-2 text-sm text-slate-900 aria-selected:bg-indigo-50"
          >
            <span className="font-medium">New brand</span>
            <span className="text-xs text-slate-500">Create a brand workspace</span>
          </Command.Item>
          <Command.Item
            value="run pulse presence first brand"
            onSelect={() =>
              run(() =>
                router.push(firstBrandId ? `/dashboard/${firstBrandId}` : "/dashboard/clients"),
              )
            }
            className="flex cursor-pointer flex-col rounded-lg px-3 py-2 text-sm text-slate-900 aria-selected:bg-indigo-50"
          >
            <span className="font-medium">Open first brand</span>
            <span className="text-xs text-slate-500">Jump to Pulse for your first brand</span>
          </Command.Item>
          <Command.Item
            value="create content library media"
            onSelect={() => run(() => router.push("/dashboard/library"))}
            className="flex cursor-pointer flex-col rounded-lg px-3 py-2 text-sm text-slate-900 aria-selected:bg-indigo-50"
          >
            <span className="font-medium">Media library</span>
            <span className="text-xs text-slate-500">Upload and manage creatives</span>
          </Command.Item>
        </Command.Group>

        <Command.Group
          heading="Brands"
          className="px-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-slate-500"
        >
          {brands.map((b) => (
            <Command.Item
              key={b.id}
              value={`${b.businessName} ${b.industry}`}
              keywords={[b.businessName, b.industry].filter(Boolean)}
              onSelect={() => run(() => router.push(`/dashboard/${b.id}`))}
              className="flex cursor-pointer flex-col rounded-lg px-3 py-2 text-sm text-slate-900 aria-selected:bg-indigo-50"
            >
              <span className="font-medium">{b.businessName}</span>
              {b.industry ? <span className="text-xs text-slate-500">{b.industry}</span> : null}
            </Command.Item>
          ))}
        </Command.Group>

        <Command.Group
          heading="Pages"
          className="px-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-slate-500"
        >
          {nav.map((item) => (
            <Command.Item
              key={item.id}
              value={item.label}
              onSelect={() => run(() => router.push(item.href))}
              className="cursor-pointer rounded-lg px-3 py-2 text-sm text-slate-900 aria-selected:bg-indigo-50"
            >
              {item.label}
            </Command.Item>
          ))}
        </Command.Group>
      </Command.List>
      <p className="border-t border-slate-100 px-3 py-2 text-[10px] text-slate-400">
        <kbd className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5 font-mono">⌘K</kbd> toggle ·{" "}
        <kbd className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5 font-mono">Esc</kbd> close
      </p>
    </Command.Dialog>
  );
}
