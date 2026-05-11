"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { useWhiteLabel } from "@/components/providers/WhiteLabelProvider";
import { runAgencyTour } from "@/lib/tours/runAgencyTour";
import { AGENCY_TOUR_STORAGE_KEY, LEGACY_AGENCY_TOUR_KEY } from "@/lib/tours/agencyTour";

interface ClientRow {
  id: string;
  businessName: string;
  presenceScore?: number | null;
  marketingStrategy?: { id: string } | null;
}

export default function WelcomePage() {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const apiFetch = useDashboardFetch();
  const scanImportStarted = useRef(false);
  const { brandLabel } = useWhiteLabel();
  const [userName, setUserName] = useState("");
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const c = new AbortController();
    apiFetch("/api/auth/session", { signal: c.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { user?: { name?: string | null } } | null) => {
        if (d?.user?.name) setUserName(d.user.name);
      })
      .catch(() => {});
    apiFetch("/api/clients", { signal: c.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setClients(Array.isArray(data) ? data : data?.items ?? []))
      .catch(() => setClients([]))
      .finally(() => setLoading(false));
    return () => c.abort();
  }, [apiFetch]);

  useEffect(() => {
    if (loading || clients.length === 0 || typeof window === "undefined" || scanImportStarted.current) return;
    let sid: string | null = null;
    try {
      sid = sessionStorage.getItem("sabuji_pending_prospect_scan");
    } catch {
      sid = null;
    }
    if (!sid?.trim()) return;
    scanImportStarted.current = true;
    const target = clients[0]?.id;
    if (!target) {
      scanImportStarted.current = false;
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await apiFetch(`/api/clients/${target}/import-prospect-scan`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prospectScanId: sid!.trim() }),
        });
        if (!cancelled && res.ok) {
          try {
            sessionStorage.removeItem("sabuji_pending_prospect_scan");
          } catch {
            /* ignore */
          }
          const data = await apiFetch("/api/clients", { signal: AbortSignal.timeout(15_000) }).then((r) =>
            r.ok ? r.json() : []
          );
          if (!cancelled)
            setClients(Array.isArray(data) ? data : data?.items ?? []);
        } else if (!cancelled) {
          scanImportStarted.current = false;
        }
      } catch {
        if (!cancelled) scanImportStarted.current = false;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loading, clients, apiFetch]);

  const hasBrand = clients.length > 0;
  const first = clients[0];
  const hasPulse =
    hasBrand &&
    clients.some((c) => (c.presenceScore != null && c.presenceScore > 0) || false);
  const hasStrategy = hasBrand && clients.some((c) => c.marketingStrategy != null);

  useEffect(() => {
    if (loading) return;
    if (hasBrand && hasPulse && hasStrategy) {
      routerRef.current.replace("/dashboard");
    }
  }, [loading, hasBrand, hasPulse, hasStrategy]);

  useEffect(() => {
    if (loading || typeof window === "undefined") return;
    try {
      if (
        window.localStorage.getItem(AGENCY_TOUR_STORAGE_KEY) === "true" ||
        window.localStorage.getItem(LEGACY_AGENCY_TOUR_KEY) === "true"
      ) {
        return;
      }
      const t = window.setTimeout(() => void runAgencyTour(), 1200);
      return () => window.clearTimeout(t);
    } catch {
      /* skip auto tour */
    }
  }, [loading]);

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-400 dark:text-slate-500">
          <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
          <span className="font-medium">Loading…</span>
        </div>
      </div>
    );
  }

  const steps = [
    {
      id: "brand",
      label: "Add your first brand",
      description: "Create a brand profile — takes about a minute.",
      done: hasBrand,
      href: "/dashboard/clients/new",
      action: "Add brand",
    },
    {
      id: "pulse",
      label: "Run your first Pulse scan",
      description: "See digital health across web, social, and brand signals.",
      done: hasPulse,
      href: first ? `/dashboard/${first.id}` : "/dashboard/clients/new",
      action: "Open Pulse",
    },
    {
      id: "strategy",
      label: "Review your strategy",
      description: "Generate a 90-day plan from your brand data.",
      done: hasStrategy,
      href: first ? `/dashboard/${first.id}?tab=strategy` : "/dashboard/clients/new",
      action: "View strategy",
    },
  ];

  const progress = steps.filter((s) => s.done).length;

  return (
    <div className="min-h-screen bg-dashboard-gradient p-6 md:p-8">
      <div className="max-w-2xl mx-auto">
        <div className="mb-8 rounded-3xl border border-indigo-100 dark:border-indigo-900/40 bg-white/80 dark:bg-slate-900/80 p-6 shadow-sm backdrop-blur">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Welcome to {brandLabel}
            {userName ? `, ${userName.split(" ")[0]}` : ""}!
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">Complete these steps to get the most from your workspace.</p>
        </div>

        <div className="rounded-2xl border border-indigo-100 dark:border-indigo-900/40 bg-white/90 dark:bg-slate-900/90 shadow-sm overflow-hidden mb-8">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Setup checklist</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                {progress} of {steps.length} complete
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void runAgencyTour()}
                className="px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 transition-colors shrink-0"
              >
                Take a guided tour
              </button>
              <div className="w-28 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden hidden sm:block">
                <div
                  className="h-full bg-indigo-500 rounded-full transition-all"
                  style={{ width: `${(progress / steps.length) * 100}%` }}
                />
              </div>
            </div>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {steps.map((step, i) => (
              <div key={step.id} className="px-6 py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                      step.done ? "bg-emerald-100 text-emerald-600" : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {step.done ? (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    ) : (
                      <span className="text-xs font-bold">{i + 1}</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium ${step.done ? "text-slate-400 dark:text-slate-500 line-through" : "text-slate-800 dark:text-slate-200"}`}
                    >
                      {step.label}
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-500">{step.description}</p>
                  </div>
                </div>
                {!step.done && (
                  <Link
                    href={step.href}
                    className="px-3 py-1.5 text-xs font-medium bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-colors shrink-0"
                  >
                    {step.action}
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="text-center">
          <Link href="/dashboard" className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
            Skip to dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
