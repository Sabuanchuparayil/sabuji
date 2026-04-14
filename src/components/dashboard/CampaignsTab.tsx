"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { messageFromApi, toastApiError } from "@/lib/errors";

interface Campaign {
  id: string;
  clientId: string;
  connectionId: string;
  platform: string;
  name: string;
  objective: string;
  status: string;
  budget: { daily?: number; lifetime?: number; currency?: string };
  createdAt: string;
  connection?: { platform: string; accountName: string };
  platformCampaignId?: string | null;
}

interface Connection {
  id: string;
  platform: string;
  accountName: string;
  accountHandle?: string;
}

const OBJECTIVES = [
  { id: "awareness", label: "Awareness" },
  { id: "engagement", label: "Engagement" },
  { id: "leads", label: "Leads" },
  { id: "sales", label: "Sales" },
  { id: "traffic", label: "Traffic" },
  { id: "conversions", label: "Conversions" },
];

const STATUS_BADGE: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  pending_review: "bg-amber-100 text-amber-800",
  active: "bg-emerald-100 text-emerald-800",
  paused: "bg-orange-100 text-orange-800",
  completed: "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-400",
};

function normalizeCampaignList(data: unknown): Campaign[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object" && Array.isArray((data as { items?: unknown }).items)) {
    return (data as { items: Campaign[] }).items;
  }
  return [];
}

export function CampaignsTab({ clientId, canEdit = true }: { clientId: string; canEdit?: boolean }) {
  const apiFetch = useDashboardFetch();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState({
    connectionId: "",
    name: "",
    objective: "awareness",
    dailyBudget: "",
    currency: "USD",
  });
  const [creating, setCreating] = useState(false);

  const refetch = () => {
    apiFetch(`/api/social/ads/campaigns?clientId=${encodeURIComponent(clientId)}`)
      .then(async (r) => {
        if (!r.ok) { toastApiError(r.status, (await r.json().catch(() => ({}))).error); return []; }
        return r.json();
      })
      .then((data) => setCampaigns(normalizeCampaignList(data)))
      .catch(() => { toast.error('Network error loading campaigns'); setCampaigns([]); });
  };

  useEffect(() => {
    let done = 0;
    const check = () => {
      done++;
      if (done >= 2) setLoading(false);
    };
    apiFetch(`/api/social/ads/campaigns?clientId=${encodeURIComponent(clientId)}`)
      .then(async (r) => {
        if (!r.ok) { toastApiError(r.status, (await r.json().catch(() => ({}))).error); return []; }
        return r.json();
      })
      .then((data) => { setCampaigns(normalizeCampaignList(data)); check(); })
      .catch(() => { toast.error('Network error loading campaigns'); setCampaigns([]); check(); });
    apiFetch(`/api/social/connections?clientId=${encodeURIComponent(clientId)}`)
      .then(async (r) => {
        if (!r.ok) return [];
        return r.json();
      })
      .then((data) => { setConnections(Array.isArray(data) ? data : []); check(); })
      .catch(() => { setConnections([]); check(); });
  }, [clientId, apiFetch]);

  const handleLaunch = async (id: string) => {
    setActionId(id);
    try {
      const res = await apiFetch(`/api/social/ads/campaigns/${id}/launch`, { method: "POST" });
      if (res.ok) {
        toast.success("Campaign submitted for brand approval. Brand will be notified.");
        refetch();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(messageFromApi(res.status, err?.error));
      }
    } finally {
      setActionId(null);
    }
  };

  const handlePause = async (id: string) => {
    setActionId(id);
    try {
      const res = await apiFetch(`/api/social/ads/campaigns/${id}/pause`, { method: "POST" });
      if (res.ok) {
        toast.success("Campaign paused");
        refetch();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(messageFromApi(res.status, err?.error));
      }
    } finally {
      setActionId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.connectionId || !createForm.name.trim()) {
      toast.error("Select a connection and enter a campaign name");
      return;
    }
    setCreating(true);
    try {
      const budget: { daily?: number; currency: string } = {
        currency: createForm.currency,
      };
      if (createForm.dailyBudget && parseFloat(createForm.dailyBudget) > 0) {
        budget.daily = parseFloat(createForm.dailyBudget);
      }
      const res = await apiFetch("/api/social/ads/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          connectionId: createForm.connectionId,
          name: createForm.name.trim(),
          objective: createForm.objective,
          budget,
        }),
      });
      if (res.ok) {
        setShowCreate(false);
        setCreateForm({ connectionId: "", name: "", objective: "awareness", dailyBudget: "", currency: "USD" });
        refetch();
        toast.success("Campaign created");
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(messageFromApi(res.status, err?.error));
      }
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-lg shadow p-6">
        <p className="text-gray-500 dark:text-slate-400">Loading campaigns…</p>
      </div>
    );
  }

  const adSupportedConnections = connections.filter((c) => c.platform === "meta" || c.platform === "instagram" || c.platform === "facebook");

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 rounded-lg shadow p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-slate-100">Campaign Command</h2>
            <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">
              Create and manage ad campaigns. Campaigns require brand approval before launch.{" "}
              <Link href={`/dashboard/${clientId}/campaigns`} className="text-indigo-600 hover:underline font-medium">
                Open full-page view
              </Link>
            </p>
          </div>
          {canEdit && adSupportedConnections.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700"
            >
              + New campaign
            </button>
          )}
        </div>

        {campaigns.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-gray-200 dark:border-slate-700 rounded-lg">
            <p className="text-gray-500 dark:text-slate-400 mb-2">No campaigns yet</p>
            <p className="text-sm text-gray-400 dark:text-slate-500 mb-4">Create campaigns and submit for brand approval to launch ads.</p>
            {canEdit && adSupportedConnections.length > 0 && (
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="px-4 py-2 text-indigo-600 border border-indigo-600 rounded-lg text-sm font-medium hover:bg-indigo-50 dark:hover:bg-indigo-950/40 dark:border-indigo-500 dark:text-indigo-400"
              >
                Create first campaign
              </button>
            )}
            {canEdit && adSupportedConnections.length === 0 && (
              <p className="text-sm text-amber-600">Connect Meta/Facebook or Instagram first to create ad campaigns.</p>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-gray-200 dark:divide-slate-700">
            {campaigns.filter((c): c is NonNullable<typeof c> => c != null).map((c) => (
              <li key={c.id} className="py-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium text-gray-900 dark:text-slate-100 truncate">{c?.name ?? ''}</p>
                  <p className="text-sm text-gray-500 dark:text-slate-400">
                    {c.connection?.accountName ?? c.platform} · {c.objective}
                    {c.budget?.daily && ` · $${c.budget.daily}/day`}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${STATUS_BADGE[c.status] ?? "bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-slate-400"}`}>
                    {c.status.replace("_", " ")}
                  </span>
                  {canEdit && (c.status === "draft" || c.status === "paused") && (
                    <button
                      type="button"
                      onClick={() => handleLaunch(c.id)}
                      disabled={actionId === c.id}
                      className="px-3 py-1.5 text-xs font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {actionId === c.id ? "Submitting…" : "Launch"}
                    </button>
                  )}
                  {canEdit && c.status === "active" && (
                    <button
                      type="button"
                      onClick={() => handlePause(c.id)}
                      disabled={actionId === c.id}
                      className="px-3 py-1.5 text-xs font-medium bg-orange-600 text-white rounded-lg hover:bg-orange-700 disabled:opacity-50"
                    >
                      {actionId === c.id ? "Pausing…" : "Pause"}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-slate-100 mb-4">New campaign</h3>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Connection</label>
                <select
                  required
                  value={createForm.connectionId}
                  onChange={(e) => setCreateForm((f) => ({ ...f, connectionId: e.target.value }))}
                  className="w-full border border-gray-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
                >
                  <option value="">Select account</option>
                  {adSupportedConnections.map((conn) => (
                    <option key={conn.id} value={conn.id}>
                      {conn.accountName} ({conn.platform})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Campaign name</label>
                <input
                  type="text"
                  required
                  value={createForm.name}
                  onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Q1 Awareness"
                  className="w-full border border-gray-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Objective</label>
                <select
                  value={createForm.objective}
                  onChange={(e) => setCreateForm((f) => ({ ...f, objective: e.target.value }))}
                  className="w-full border border-gray-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
                >
                  {OBJECTIVES.map((o) => (
                    <option key={o.id} value={o.id}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Daily budget (optional)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={createForm.dailyBudget}
                    onChange={(e) => setCreateForm((f) => ({ ...f, dailyBudget: e.target.value }))}
                    placeholder="e.g. 20"
                    className="w-full border border-gray-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Currency</label>
                  <select
                    value={createForm.currency}
                    onChange={(e) => setCreateForm((f) => ({ ...f, currency: e.target.value }))}
                    className="w-full border border-gray-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
                  >
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                    <option value="INR">INR</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
                >
                  {creating ? "Creating…" : "Create"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg text-sm font-medium"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
