"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type GtmMetrics = {
  pulseChecks: { allTime: number; thisMonth: number };
  registrations: { allTime: number; thisMonth: number };
  paidCustomers: { total: number; byPlan: Record<string, number> };
  mrrUsd: number;
  referrals: {
    converted: number;
    topReferrers: Array<{ agencyId: string; name: string; slug: string; count: number }>;
  };
  launchCustomers?: { total: number; active: number; expiringSoon: number };
  generatedAt: string;
};

export default function GtmMetricsPage() {
  const [data, setData] = useState<GtmMetrics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    setError(null);
    fetch("/api/admin/gtm-metrics", { credentials: "include" })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(typeof json.error === "string" ? json.error : "Failed to load metrics");
        setData(json as GtmMetrics);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Failed to load metrics"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">GTM Performance</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Pulse checks, registrations, paid customers, MRR, and referrals.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={load}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Refresh
          </button>
          <Link href="/admin" className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800">
            Back to admin
          </Link>
        </div>
      </div>

      {loading && <p className="text-slate-500">Loading metrics…</p>}
      {error && <p className="text-rose-600 text-sm">{error}</p>}

      {data && (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <MetricCard label="Pulse checks (month)" value={data.pulseChecks.thisMonth} sub={`${data.pulseChecks.allTime} all time`} />
            <MetricCard label="Registrations (month)" value={data.registrations.thisMonth} sub={`${data.registrations.allTime} all time`} />
            <MetricCard label="Paid customers" value={data.paidCustomers.total} sub="Active subscriptions" />
            <MetricCard label="Est. MRR" value={`$${data.mrrUsd}`} sub="From plan list prices" />
          </div>

          {data.launchCustomers && (
            <div className="grid sm:grid-cols-3 gap-4 mb-8">
              <MetricCard label="Launch customers" value={data.launchCustomers.total} sub="All time (retired LAUNCH19/REFERRAL19 offer)" />
              <MetricCard label="Active Launch" value={data.launchCustomers.active} sub="Within 90-day offer window" />
              <MetricCard label="Expiring soon" value={data.launchCustomers.expiringSoon} sub="Day 60–90 — price change pending" />
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-6 mb-8">
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
              <h2 className="font-semibold text-slate-900 dark:text-slate-100 mb-3">Customers by plan</h2>
              {Object.keys(data.paidCustomers.byPlan).length === 0 ? (
                <p className="text-sm text-slate-500">No paid subscriptions yet.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {Object.entries(data.paidCustomers.byPlan).map(([plan, count]) => (
                    <li key={plan} className="flex justify-between">
                      <span className="capitalize text-slate-700 dark:text-slate-300">{plan}</span>
                      <span className="font-semibold tabular-nums">{count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
              <h2 className="font-semibold text-slate-900 dark:text-slate-100 mb-3">Referrals</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mb-3">
                <strong>{data.referrals.converted}</strong> converted referrals total
              </p>
              {data.referrals.topReferrers.length === 0 ? (
                <p className="text-sm text-slate-500">No referrers yet.</p>
              ) : (
                <ol className="space-y-2 text-sm">
                  {data.referrals.topReferrers.map((r) => (
                    <li key={r.agencyId} className="flex justify-between gap-2">
                      <span className="truncate text-slate-700 dark:text-slate-300">{r.name}</span>
                      <span className="font-semibold tabular-nums shrink-0">{r.count}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>

          <p className="text-xs text-slate-400">Updated {new Date(data.generatedAt).toLocaleString()}</p>
        </>
      )}
    </div>
  );
}

function MetricCard({ label, value, sub }: { label: string; value: string | number; sub: string }) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
      <p className="text-3xl font-bold text-slate-900 dark:text-slate-100 mt-2 tabular-nums">{value}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{sub}</p>
    </div>
  );
}
