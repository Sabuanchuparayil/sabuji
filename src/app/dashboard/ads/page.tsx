"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

interface Campaign {
  id: string;
  name: string;
  status: string;
  platform: string;
  platformData?: Record<string, unknown> | null;
  connection: { clientId: string; platform: string; accountName: string };
}

export default function AdManagerHubPage() {
  const apiFetch = useDashboardFetch();
  const [items, setItems] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [platformFilter, setPlatformFilter] = useState<string>("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiFetch("/api/social/ads/campaigns/workspace");
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setLoadError(typeof data?.error === "string" ? data.error : `Failed to load campaigns (${res.status})`);
        setItems([]);
        return;
      }
      const data = await res.json();
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch {
      setLoadError("Network error loading campaigns. Check your connection and try again.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = items.filter((c) => {
    if (statusFilter && c.status !== statusFilter) return false;
    if (platformFilter && !c.platform.toLowerCase().includes(platformFilter.toLowerCase())) return false;
    return true;
  });

  let sumSpend = 0;
  let sumImp = 0;
  let sumClicks = 0;
  for (const c of filtered) {
    const pd = c.platformData ?? {};
    sumSpend += Number(pd.insightsSpend ?? 0) || 0;
    sumImp += Number(pd.insightsImpressions ?? 0) || 0;
    sumClicks += Number(pd.insightsClicks ?? 0) || 0;
  }

  if (loading) return <div className="p-8 text-slate-500">Loading…</div>;

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-6">
      <Breadcrumb
        items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Brands", href: "/dashboard/clients" },
          { label: "Ad Manager" },
        ]}
      />

      {/* Beta Banner */}
      <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-200 rounded-xl p-4 flex items-start gap-3">
        <div className="flex-shrink-0 w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center">
          <svg className="w-4 h-4 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold bg-indigo-600 text-white px-2 py-0.5 rounded-full">BETA</span>
            <span className="text-sm font-medium text-indigo-900">Meta Ads Only</span>
          </div>
          <p className="text-sm text-indigo-700">
            Paid ad campaigns are currently supported for <strong>Meta (Facebook/Instagram)</strong> only. 
            Google Ads, LinkedIn Ads, TikTok Ads, and X/Twitter Ads are on the roadmap. 
            Your connected Meta Ad Account will be used for campaign creation and delivery.
          </p>
          <p className="text-xs text-indigo-600 mt-2">
            Tip: Ensure your Facebook connection has an active Ad Account with valid payment method configured in Meta Business Manager.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Ad Manager</h1>
          <p className="text-sm text-slate-500 mt-1">Manage paid ad campaigns across your brands.</p>
        </div>
        <Link
          href="/dashboard/ads/create"
          className="px-4 py-2 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
        >
          New campaign
        </Link>
      </div>

      {loadError && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          <p className="font-medium">Could not load campaigns</p>
          <p className="mt-1">{loadError}</p>
          <button type="button" onClick={load} className="mt-2 text-xs font-medium text-red-800 underline hover:no-underline">Retry</button>
        </div>
      )}

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500 uppercase">Spend (cached)</p>
          <p className="text-2xl font-semibold text-slate-900">{sumSpend.toFixed(2)}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500 uppercase">Impressions</p>
          <p className="text-2xl font-semibold text-slate-900">{sumImp.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500 uppercase">Clicks</p>
          <p className="text-2xl font-semibold text-slate-900">{sumClicks.toLocaleString()}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          <option value="draft">draft</option>
          <option value="pending_review">pending_review</option>
          <option value="active">active</option>
          <option value="paused">paused</option>
          <option value="completed">completed</option>
        </select>
        <input
          value={platformFilter}
          onChange={(e) => setPlatformFilter(e.target.value)}
          placeholder="Filter platform"
          className="border border-slate-200 rounded-lg px-3 py-2 text-sm w-40"
        />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-sm">No campaigns match filters.</div>
        ) : (
          filtered.map((c) => (
            <Link
              key={c.id}
              href={`/dashboard/ads/${c.id}`}
              className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50"
            >
              <div>
                <p className="font-medium text-slate-900">{c.name}</p>
                <p className="text-xs text-slate-500">
                  {c.connection.accountName} · {c.platform} · brand {c.connection.clientId.slice(0, 8)}…
                </p>
              </div>
              <span className="text-xs px-2 py-1 rounded-full bg-slate-100 text-slate-700">{c.status}</span>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
