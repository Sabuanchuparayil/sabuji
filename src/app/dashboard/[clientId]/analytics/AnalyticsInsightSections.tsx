"use client";

import { logBackgroundError } from "@/lib/log-background-error";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import type { MetricRow } from "./types";

type GrowthPoint = { snapshotAt: string; followers: number };

export function AnalyticsInsightSections({
  clientId,
  metrics,
  periodDays,
}: {
  clientId: string;
  metrics: MetricRow[];
  periodDays: number;
}) {
  const apiFetch = useDashboardFetch();
  const [growthSeries, setGrowthSeries] = useState<GrowthPoint[]>([]);

  useEffect(() => {
    let cancel = false;
    void apiFetch(`/api/social/growth/${clientId}/snapshots?days=90`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { timeSeries?: Array<{ dataPoints?: GrowthPoint[] }> } | null) => {
        if (cancel || !data?.timeSeries?.length) return;
        const pts = data.timeSeries.flatMap((t) => t.dataPoints ?? []);
        setGrowthSeries(pts);
      })
      .catch((e) => logBackgroundError("background", e));
    return () => {
      cancel = true;
    };
  }, [apiFetch, clientId]);

  const filtered = useMemo(() => {
    if (periodDays <= 0) return metrics;
    const cutoff = new Date(Date.now() - periodDays * 86_400_000);
    return metrics.filter((m) => m.date && new Date(m.date) >= cutoff);
  }, [metrics, periodDays]);

  const platformTotals = useMemo(() => {
    const m = new Map<string, { impressions: number; engagements: number }>();
    for (const row of filtered) {
      const k = row.platform || "unknown";
      if (!m.has(k)) m.set(k, { impressions: 0, engagements: 0 });
      const e = m.get(k)!;
      e.impressions += row.impressions;
      e.engagements += row.engagements;
    }
    return [...m.entries()].sort((a, b) => b[1].impressions - a[1].impressions);
  }, [filtered]);

  const latestBreakdown = useMemo(() => {
    const sorted = [...metrics].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    for (const row of sorted) {
      if (row.breakdown && (row.breakdown.topPosts?.length || row.breakdown.demographics)) return row.breakdown;
    }
    return null;
  }, [metrics]);

  const growthDelta = useMemo(() => {
    if (growthSeries.length < 2) return null;
    const sorted = [...growthSeries].sort((a, b) => new Date(a.snapshotAt).getTime() - new Date(b.snapshotAt).getTime());
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    if (!first || !last) return null;
    return last.followers - first.followers;
  }, [growthSeries]);

  if (filtered.length === 0) return null;

  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3">Platform breakdown</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {platformTotals.map(([platform, t]) => (
            <div
              key={platform}
              className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 p-4 shadow-sm"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{platform}</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{t.impressions.toLocaleString()}</p>
              <p className="text-xs text-slate-500">Impressions (period)</p>
              <p className="text-sm text-indigo-600 dark:text-indigo-300 mt-2">{t.engagements.toLocaleString()} engagements</p>
            </div>
          ))}
        </div>
      </section>

      {latestBreakdown?.topPosts && latestBreakdown.topPosts.length > 0 ? (
        <section>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3">Top posts</h2>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 text-left text-xs uppercase text-slate-500">
                  <th className="px-4 py-2">Post</th>
                  <th className="px-4 py-2">Impressions</th>
                  <th className="px-4 py-2">Reach</th>
                  <th className="px-4 py-2">Engagement</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody>
                {latestBreakdown.topPosts.map((p) => (
                  <tr key={p.platformPostId} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="px-4 py-2 font-mono text-xs truncate max-w-[180px]">{p.platformPostId}</td>
                    <td className="px-4 py-2">{p.impressions ?? "—"}</td>
                    <td className="px-4 py-2">{p.reach ?? "—"}</td>
                    <td className="px-4 py-2">{p.engagement ?? "—"}</td>
                    <td className="px-4 py-2">
                      {p.contentItemId ? (
                        <Link href={`/dashboard/${clientId}/studio`} className="text-indigo-600 text-xs hover:underline">
                          Studio
                        </Link>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {latestBreakdown?.demographics?.ageGender && Object.keys(latestBreakdown.demographics.ageGender).length > 0 ? (
        <section>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3">Audience (Meta)</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(latestBreakdown.demographics.ageGender)
              .slice(0, 12)
              .map(([k, v]) => (
                <div key={k} className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 flex justify-between">
                  <span className="text-xs text-slate-600 dark:text-slate-400">{k}</span>
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">{typeof v === "number" ? v.toFixed(1) : v}%</span>
                </div>
              ))}
          </div>
          {latestBreakdown.demographics.topCities && latestBreakdown.demographics.topCities.length > 0 ? (
            <div className="mt-4">
              <p className="text-xs font-medium text-slate-500 mb-2">Top cities</p>
              <div className="flex flex-wrap gap-2">
                {latestBreakdown.demographics.topCities.slice(0, 8).map((c) => (
                  <span key={c.name} className="inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-1 text-xs">
                    {c.name} · {c.percent.toFixed(0)}%
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {growthSeries.length > 0 ? (
        <section>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3">Follower growth</h2>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 p-4">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Net change over visible window:{" "}
              <strong className={growthDelta != null && growthDelta >= 0 ? "text-emerald-600" : "text-rose-600"}>
                {growthDelta != null ? (growthDelta >= 0 ? "+" : "") + growthDelta : "—"}
              </strong>
            </p>
            <p className="text-xs text-slate-500 mt-2">{growthSeries.length} snapshots from connected accounts.</p>
          </div>
        </section>
      ) : null}
    </div>
  );
}
