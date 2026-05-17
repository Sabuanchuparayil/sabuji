"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useClientsList, type ClientsListItem } from "@/hooks/use-clients-list";

const RECENTS_KEY = "sabuji_brand_recent";
const MAX_RECENT = 8;
const STATIC_SEGMENTS = new Set([
  "inbox", "settings", "clients", "team", "welcome", "usage", "api-settings", "library",
  "webhooks", "notifications", "referrals", "intelligence", "support", "ads", "channels", "listening",
  "onboarding", "search", "new",
]);

function readRecents(): string[] {
  try {
    const raw = localStorage.getItem(RECENTS_KEY);
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function writeRecents(ids: string[]) {
  try {
    localStorage.setItem(RECENTS_KEY, JSON.stringify(ids.slice(0, MAX_RECENT)));
  } catch {
    /* ignore */
  }
}

/** Only persist hub navigation params — avoid copying client-specific query keys across brands. */
function queryForBrandSwitch(search: string): string {
  if (!search.startsWith("?")) return "";
  const sp = new URLSearchParams(search.slice(1));
  const out = new URLSearchParams();
  for (const key of ["tab", "section", "generate"]) {
    const v = sp.get(key);
    if (v != null && v !== "") out.set(key, v);
  }
  const s = out.toString();
  return s ? `?${s}` : "";
}

export function pushRecentBrand(clientId: string) {
  const list = readRecents().filter((id) => id !== clientId);
  list.unshift(clientId);
  writeRecents(list);
}

export function BrandSwitcher() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: clients = [], isLoading } = useClientsList(false);

  const clientIdFromPath = useMemo(() => {
    const m = pathname?.match(/^\/dashboard\/([^/]+)/);
    const seg = m?.[1];
    return seg && !STATIC_SEGMENTS.has(seg) ? seg : null;
  }, [pathname]);

  /** Preserve path after `/dashboard/:clientId` (tabs, deep links) when switching brands. */
  const pathAfterCurrentClient = useMemo(() => {
    if (!pathname || !clientIdFromPath) return "";
    const prefix = `/dashboard/${clientIdFromPath}`;
    if (!pathname.startsWith(prefix)) return "";
    return pathname.slice(prefix.length) || "";
  }, [pathname, clientIdFromPath]);

  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  useEffect(() => {
    if (clientIdFromPath) pushRecentBrand(clientIdFromPath);
  }, [clientIdFromPath]);

  const current = useMemo(
    () => clients.find((c) => c.id === clientIdFromPath),
    [clients, clientIdFromPath],
  );

  const filtered = useMemo(() => {
    const recents = readRecents();
    const byRecent = recents
      .map((id) => clients.find((c) => c.id === id))
      .filter((c): c is ClientsListItem => !!c);
    const rest = clients.filter((c) => !recents.includes(c.id));
    const merged = [...byRecent, ...rest];
    const qq = q.trim().toLowerCase();
    if (!qq) return merged.slice(0, 12);
    return merged
      .filter((c) => c.businessName.toLowerCase().includes(qq) || c.id.toLowerCase().includes(qq))
      .slice(0, 20);
  }, [clients, q]);

  const navigate = useCallback(
    (id: string) => {
      pushRecentBrand(id);
      setOpen(false);
      setQ("");
      const qs =
        typeof window !== "undefined" ? queryForBrandSwitch(window.location.search) : "";
      router.push(`/dashboard/${id}${pathAfterCurrentClient}${qs}`);
    },
    [router, pathAfterCurrentClient],
  );

  if (clients.length <= 1 && !isLoading) return null;

  const label = current?.businessName ?? "Switch brand";

  return (
    <div className="relative mb-2 px-1">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-left text-sm font-medium bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <svg className="w-4 h-4 shrink-0 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
        </svg>
        <span className="truncate flex-1">{label}</span>
        <svg className={`w-4 h-4 shrink-0 transition ${open ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <>
          <button type="button" className="fixed inset-0 z-40 cursor-default" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div
            className="absolute left-0 right-0 top-full mt-1 z-50 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 shadow-lg p-2 max-h-72 overflow-hidden flex flex-col"
            role="listbox"
          >
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search brands…"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs mb-2"
              aria-label="Search brands"
            />
            <div className="overflow-y-auto space-y-0.5">
              {filtered.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="option"
                  aria-selected={c.id === clientIdFromPath}
                  onClick={() => navigate(c.id)}
                  className={`w-full text-left px-2 py-2 rounded-lg text-xs ${
                    c.id === clientIdFromPath
                      ? "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100"
                  }`}
                >
                  <span className="font-medium truncate block">{c.businessName}</span>
                  <span className="text-[10px] text-slate-400 font-mono truncate block">{c.id.slice(0, 12)}…</span>
                </button>
              ))}
              {filtered.length === 0 ? <p className="text-xs text-slate-500 px-2 py-4 text-center">No matches</p> : null}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
