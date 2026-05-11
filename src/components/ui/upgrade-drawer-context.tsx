"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";

export type UpgradeFeatureConfig = {
  title: string;
  description: string;
  plansHint?: string;
  ctaHref?: string;
  ctaLabel?: string;
};

type CtxValue = {
  open: (config: UpgradeFeatureConfig) => void;
  close: () => void;
  isOpen: boolean;
};

const UpgradeDrawerContext = createContext<CtxValue | null>(null);

export function UpgradeDrawerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<UpgradeFeatureConfig | null>(null);
  const close = useCallback(() => setState(null), []);
  const open = useCallback((config: UpgradeFeatureConfig) => setState(config), []);
  const value = useMemo(
    (): CtxValue => ({
      open,
      close,
      isOpen: state != null,
    }),
    [open, close, state != null],
  );

  const ctaHref = state?.ctaHref ?? "/dashboard/usage";

  return (
    <UpgradeDrawerContext.Provider value={value}>
      {children}
      {state && (
        <div className="fixed inset-0 z-[100]" role="presentation">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/50 dark:bg-black/60"
            aria-label="Close"
            onClick={close}
          />
          <aside
            className="absolute right-0 top-0 h-full w-full max-w-md bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-700 shadow-lg flex flex-col"
            role="dialog"
            aria-modal="true"
            aria-labelledby="upgrade-drawer-title"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
              <span id="upgrade-drawer-title" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Unlock this feature
              </span>
              <button
                type="button"
                onClick={close}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close drawer"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 p-8 text-center">
                <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">Upgrade</p>
                <p className="text-lg font-semibold text-slate-900 dark:text-white">{state.title}</p>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{state.description}</p>
              </div>
              <ul className="text-sm text-slate-600 dark:text-slate-300 space-y-2">
                {(state.plansHint ?? "Higher plans unlock advanced tools, more brands, credits, and team seats.")
                  .split("\n")
                  .filter(Boolean)
                  .map((line) => (
                    <li key={line.slice(0, 40)} className="flex gap-2">
                      <span className="text-indigo-600">•</span>
                      <span>{line.trim()}</span>
                    </li>
                  ))}
              </ul>
            </div>
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-2">
              <Link
                href={ctaHref}
                onClick={close}
                className="flex justify-center px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
              >
                {state.ctaLabel ?? "View plans & billing"}
              </Link>
              <button
                type="button"
                onClick={close}
                className="text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 py-2"
              >
                Not now
              </button>
            </div>
          </aside>
        </div>
      )}
    </UpgradeDrawerContext.Provider>
  );
}

export function useUpgradeDrawer(): CtxValue {
  const ctx = useContext(UpgradeDrawerContext);
  if (!ctx) throw new Error("useUpgradeDrawer must be used within UpgradeDrawerProvider");
  return ctx;
}
