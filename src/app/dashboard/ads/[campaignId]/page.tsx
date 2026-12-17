"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { AdSetManager } from "@/components/dashboard/AdSetManager";
import { CampaignInsightsChart } from "@/components/dashboard/CampaignInsightsChart";
import { notify } from "@/lib/notify";
import { messageFromApi } from "@/lib/errors";

export default function AdCampaignDetailPage() {
  const params = useParams();
  const campaignId = params.campaignId as string;
  const apiFetch = useDashboardFetch();
  const [campaign, setCampaign] = useState<{
    id: string;
    name: string;
    objective: string;
    status: string;
    platform?: string;
    platformData?: Record<string, unknown> | null;
    clientId: string;
  } | null>(null);
  const [insights, setInsights] = useState<{
    impressions: number;
    reach: number;
    spend: number;
    clicks: number;
    conversions: number;
    source?: string;
    message?: string;
  } | null>(null);
  const [editName, setEditName] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!campaignId) return;
    setLoading(true);
    try {
      const [cRes, iRes] = await Promise.all([
        apiFetch(`/api/social/ads/campaigns/${encodeURIComponent(campaignId)}`),
        apiFetch(`/api/social/ads/campaigns/${encodeURIComponent(campaignId)}/insights`),
      ]);
      if (cRes.ok) {
        const c = await cRes.json();
        setCampaign(c);
        setEditName(c.name ?? "");
      } else setCampaign(null);
      if (iRes.ok) setInsights(await iRes.json());
      else setInsights(null);
    } finally {
      setLoading(false);
    }
  }, [apiFetch, campaignId]);

  useEffect(() => {
    load();
  }, [load]);

  const saveCampaign = async () => {
    const res = await apiFetch(`/api/social/ads/campaigns/${encodeURIComponent(campaignId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editName.trim() }),
    });
    if (res.ok) {
      notify.success("Saved");
      load();
    } else {
      const err = await res.json().catch(() => ({}));
      notify.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
    }
  };

  const launch = async () => {
    const res = await apiFetch(`/api/social/ads/campaigns/${encodeURIComponent(campaignId)}/launch`, {
      method: "POST",
    });
    if (res.ok) {
      notify.success("Submitted for review");
      load();
    } else {
      const err = await res.json().catch(() => ({}));
      notify.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
    }
  };

  const pause = async () => {
    const res = await apiFetch(`/api/social/ads/campaigns/${encodeURIComponent(campaignId)}/pause`, {
      method: "POST",
    });
    if (res.ok) {
      notify.success("Paused");
      load();
    }
  };

  if (loading) return <div className="p-8 text-slate-500">Loading…</div>;
  if (!campaign) {
    return (
      <div className="p-8">
        <Link href="/dashboard/ads" className="text-indigo-600 text-sm">
          ← Back
        </Link>
        <p className="mt-4 text-slate-600">Campaign not found.</p>
      </div>
    );
  }

  const m = insights ?? {
    impressions: 0,
    reach: 0,
    spend: 0,
    clicks: 0,
    conversions: 0,
  };

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-8">
      <Link href="/dashboard/ads" className="text-sm text-indigo-600 hover:underline">
        ← All campaigns
      </Link>

      <div className="flex flex-wrap justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 uppercase">Status: {campaign.status}</p>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="text-2xl font-semibold text-slate-900 border border-transparent hover:border-slate-200 rounded px-1"
            />
            <button type="button" onClick={saveCampaign} className="text-xs text-indigo-600 hover:underline">
              Save name
            </button>
          </div>
          <p className="text-sm text-slate-500 mt-1">{campaign.objective}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(campaign.status === "draft" || campaign.status === "paused") && (
            <button type="button" onClick={launch} className="px-4 py-2 text-sm bg-emerald-600 text-white rounded-lg">
              Launch / submit review
            </button>
          )}
          {campaign.status === "active" && (
            <button type="button" onClick={pause} className="px-4 py-2 text-sm border border-slate-300 rounded-lg text-sm">
              Pause
            </button>
          )}
        </div>
      </div>

      {insights?.message && <p className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">{insights.message}</p>}
      <p className="text-xs text-slate-400">Insights source: {insights?.source ?? "—"}</p>

      <section className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-800 mb-3">Performance</h2>
        <CampaignInsightsChart metrics={m} />
      </section>

      {campaign.platform === "google_ads" || campaign.platform === "tiktok_ads" ? (
        <p className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          This campaign is managed at campaign level. Create ad groups and creatives in Google Ads or TikTok Ads Manager.
        </p>
      ) : (
        <section className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-800 mb-3">Ad sets &amp; creatives</h2>
          <AdSetManager campaignId={campaignId} apiFetch={apiFetch} />
        </section>
      )}

      {campaign.platformData && Object.keys(campaign.platformData).length > 0 && (
        <section className="bg-slate-50 rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-800 mb-2">Platform sync data</h2>
          <pre className="text-xs overflow-auto max-h-48">{JSON.stringify(campaign.platformData, null, 2)}</pre>
        </section>
      )}
    </div>
  );
}
