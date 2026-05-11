"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { notify } from "@/lib/notify";
import { useAdminToken } from "../AdminTokenProvider";
import { messageFromApi } from "@/lib/errors";
import { useConfirm } from "@/hooks/use-confirm";

interface PlanLimit {
  id: string;
  plan: string;
  displayName: string;
  description: string | null;
  maxClients: number | null;
  maxContentPerMonth: number | null;
  maxCampaigns: number | null;
  maxTeamMembers: number | null;
  maxPlatformConnections: number | null;
  maxApiCallsPerMonth: number | null;
  priceMonthlyCents: number | null;
  priceAnnualCents: number | null;
  stripePriceIdMonthly: string | null;
  stripePriceIdAnnual: string | null;
  adManagement: boolean;
  trendIntelligence: boolean;
  socialListening: boolean;
  ownApiKeys: boolean;
  whiteLabel: boolean;
  prioritySupport: boolean;
  webhooks: boolean;
  clientPortal: boolean;
  videoTrialGenerationsPerMonth: number | null;
  videoTrialMaxSeconds: number | null;
  videoGenerationIncluded: boolean;
  isActive: boolean;
  sortOrder: number;
}

const NUM_FIELDS = [
  "maxClients", "maxContentPerMonth", "maxCampaigns", "maxTeamMembers",
  "maxPlatformConnections", "maxApiCallsPerMonth", "priceMonthlyCents", "priceAnnualCents",
  "videoTrialGenerationsPerMonth", "videoTrialMaxSeconds",
] as const;
const BOOL_FIELDS = [
  "adManagement",
  "trendIntelligence",
  "socialListening",
  "ownApiKeys",
  "whiteLabel",
  "prioritySupport",
  "webhooks",
  "clientPortal",
  "videoGenerationIncluded",
] as const;

type NumericFieldKey = (typeof NUM_FIELDS)[number];
type BoolFieldKey = (typeof BOOL_FIELDS)[number];

const FIELD_LABELS: Record<NumericFieldKey, string> = {
  maxClients: "Max clients",
  maxContentPerMonth: "Content / month",
  maxCampaigns: "Campaigns",
  maxTeamMembers: "Team members",
  maxPlatformConnections: "Connections",
  maxApiCallsPerMonth: "API calls / month",
  priceMonthlyCents: "Monthly (cents)",
  priceAnnualCents: "Annual (cents)",
  videoTrialGenerationsPerMonth: "AI video trials / mo",
  videoTrialMaxSeconds: "Trial clip max sec",
};

const FEATURE_LABELS: Record<BoolFieldKey, string> = {
  adManagement: "Ad Management",
  trendIntelligence: "Trend Intelligence",
  socialListening: "Social Listening",
  ownApiKeys: "Own API Keys",
  whiteLabel: "White Label",
  prioritySupport: "Priority Support",
  webhooks: "Webhooks",
  clientPortal: "Client Portal",
  videoGenerationIncluded: "AI video in plan",
};

/** Create-plan form: numeric limits as string inputs, flags as booleans */
type PlanFormCreateInput = {
  plan: string;
  displayName: string;
  description: string;
  stripePriceIdMonthly: string;
  stripePriceIdAnnual: string;
} & Record<NumericFieldKey, string> & Record<BoolFieldKey, boolean>;

function emptyNewPlan(): PlanFormCreateInput {
  return {
    plan: "",
    displayName: "",
    description: "",
    stripePriceIdMonthly: "",
    stripePriceIdAnnual: "",
    maxClients: "",
    maxContentPerMonth: "",
    maxCampaigns: "",
    maxTeamMembers: "",
    maxPlatformConnections: "",
    maxApiCallsPerMonth: "",
    priceMonthlyCents: "",
    priceAnnualCents: "",
    videoTrialGenerationsPerMonth: "",
    videoTrialMaxSeconds: "",
    adManagement: false,
    trendIntelligence: false,
    socialListening: false,
    ownApiKeys: false,
    whiteLabel: false,
    prioritySupport: false,
    webhooks: false,
    clientPortal: false,
    videoGenerationIncluded: false,
  };
}

type PlanEditFormState = {
  displayName: string;
  description: string;
  stripePriceIdMonthly: string;
  stripePriceIdAnnual: string;
  isActive: boolean;
  sortOrder: number;
} & Record<NumericFieldKey, string | number> & Record<BoolFieldKey, boolean>;

export default function AdminPlansPage() {
  const { requestConfirm, dialog } = useConfirm();
  const token = useAdminToken();
  const [plans, setPlans] = useState<PlanLimit[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [newPlan, setNewPlan] = useState<PlanFormCreateInput>(emptyNewPlan);
  const [creating, setCreating] = useState(false);
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;

  const apiFetch = useCallback(
    async (path: string, opts?: RequestInit) => {
      if (!token) return new Response(JSON.stringify({ error: "No token" }), { status: 401 });
      return fetch(path, {
        ...opts,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          ...(opts?.headers as Record<string, string>),
        },
        credentials: "include",
      });
    },
    [token]
  );

  const fetchPlans = useCallback(async () => {
    try {
      const res = await apiFetch("/api/admin/plans");
      if (res.status === 401) routerRef.current.push("/auth/login");
      if (res.status === 403) routerRef.current.push("/dashboard");
      if (res.ok) setPlans(await res.json());
    } catch {
      setPlans([]);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  const toPayload = (form: PlanFormCreateInput) => {
    const p: Record<string, unknown> = {
      plan: form.plan?.toString().trim().toLowerCase(),
      displayName: form.displayName?.toString().trim(),
      description: form.description ? String(form.description).trim() : null,
    };
    for (const f of NUM_FIELDS) {
      const v = form[f];
      if (v === "" || v === undefined) { p[f] = null; continue; }
      const n = typeof v === "number" ? v : parseInt(String(v), 10);
      p[f] = Number.isFinite(n) ? n : null;
    }
    for (const f of BOOL_FIELDS) p[f] = !!form[f];
    p.stripePriceIdMonthly = form.stripePriceIdMonthly ? String(form.stripePriceIdMonthly).trim() : null;
    p.stripePriceIdAnnual = form.stripePriceIdAnnual ? String(form.stripePriceIdAnnual).trim() : null;
    return p;
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlan.plan.trim() || !newPlan.displayName.trim()) return;
    setCreating(true);
    try {
      const payload = toPayload(newPlan);
      const res = await apiFetch("/api/admin/plans", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, data?.error));
        return;
      }
      setNewPlan(emptyNewPlan());
      fetchPlans();
    } catch {
      notify.error("Request failed");
    } finally {
      setCreating(false);
    }
  };

  const handleUpdate = async (id: string, data: Partial<PlanLimit>) => {
    setSaving(id);
    try {
      const res = await apiFetch(`/api/admin/plans/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        notify.error(messageFromApi(err.status ?? 500, err?.error));
        return;
      }
      setEditing(null);
      fetchPlans();
    } catch {
      notify.error("Request failed");
    } finally {
      setSaving(null);
    }
  };

  const handleDelete = async (id: string, plan: string) => {
    const ok = await requestConfirm({
      title: "Delete plan",
      description: `Delete plan "${plan}"? Partners using it will fall back to default limits.`,
      confirmLabel: "Delete",
      confirmVariant: "destructive",
    });
    if (!ok) return;
    try {
      const res = await apiFetch(`/api/admin/plans/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        notify.error(messageFromApi(err.status ?? 500, err?.error));
        return;
      }
      fetchPlans();
    } catch {
      notify.error("Request failed");
    }
  };

  if (loading) {
    return (
      <>
        {dialog}
        <div className="p-8 flex items-center justify-center">
          <p className="text-slate-500 dark:text-slate-400">Loading plans…</p>
        </div>
      </>
    );
  }

  return (
    <div className="p-6 md:p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-1">Plan limits</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-8">
          Define plans, limits, pricing, Stripe IDs, and feature flags. Partners inherit limits from their plan.
        </p>

        <section className="bg-white dark:bg-slate-900/95 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden mb-8">
          <div className="bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-4">
            <h2 className="text-lg font-semibold text-white">Create new plan</h2>
            <p className="text-indigo-100 text-sm mt-0.5">Define limits, pricing, and feature flags for a subscription tier.</p>
          </div>
          <form onSubmit={handleCreate} className="p-6 space-y-6">
            {/* Identity */}
            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">Identity</legend>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="np-key" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Plan key</label>
                  <input
                    id="np-key"
                    type="text"
                    value={newPlan.plan}
                    onChange={(e) => setNewPlan((p) => ({ ...p, plan: e.target.value }))}
                    placeholder="e.g. growth"
                    className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full text-sm font-mono bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500 dark:focus:border-indigo-400 outline-none transition"
                  />
                </div>
                <div>
                  <label htmlFor="np-name" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Display name</label>
                  <input
                    id="np-name"
                    type="text"
                    value={newPlan.displayName}
                    onChange={(e) => setNewPlan((p) => ({ ...p, displayName: e.target.value }))}
                    placeholder="e.g. Growth"
                    className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500 dark:focus:border-indigo-400 outline-none transition"
                  />
                </div>
                <div>
                  <label htmlFor="np-desc" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Description</label>
                  <input
                    id="np-desc"
                    type="text"
                    value={newPlan.description}
                    onChange={(e) => setNewPlan((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Short plan description (optional)"
                    className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500 dark:focus:border-indigo-400 outline-none transition"
                  />
                </div>
              </div>
            </fieldset>

            <hr className="border-slate-200 dark:border-slate-700" />

            {/* Usage limits */}
            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">Usage limits</legend>
              <p className="text-xs text-slate-400 dark:text-slate-500 -mt-1">Leave blank for unlimited.</p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {NUM_FIELDS.filter(f => !f.startsWith("price")).map((f) => (
                  <div key={f}>
                    <label htmlFor={`np-${f}`} className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">{FIELD_LABELS[f]}</label>
                    <input
                      id={`np-${f}`}
                      type="number"
                      min={0}
                      value={newPlan[f]}
                      onChange={(e) => setNewPlan((p) => ({ ...p, [f]: e.target.value }))}
                      placeholder="∞"
                      className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500 dark:focus:border-indigo-400 outline-none transition"
                    />
                  </div>
                ))}
              </div>
            </fieldset>

            <hr className="border-slate-200 dark:border-slate-700" />

            {/* Pricing & Billing */}
            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">Pricing &amp; Billing</legend>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label htmlFor="np-priceMonthly" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Monthly price (cents)</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 text-sm">¢</span>
                    <input
                      id="np-priceMonthly"
                      type="number"
                      min={0}
                      value={newPlan.priceMonthlyCents}
                      onChange={(e) => setNewPlan((p) => ({ ...p, priceMonthlyCents: e.target.value }))}
                      placeholder="0"
                      className="border border-slate-300 dark:border-slate-600 rounded-lg pl-7 pr-3 py-2 w-full text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500 dark:focus:border-indigo-400 outline-none transition"
                    />
                  </div>
                  {newPlan.priceMonthlyCents && parseInt(String(newPlan.priceMonthlyCents), 10) > 0 && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">${(parseInt(String(newPlan.priceMonthlyCents), 10) / 100).toFixed(2)}/mo</p>
                  )}
                </div>
                <div>
                  <label htmlFor="np-priceAnnual" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Annual price (cents)</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 text-sm">¢</span>
                    <input
                      id="np-priceAnnual"
                      type="number"
                      min={0}
                      value={newPlan.priceAnnualCents}
                      onChange={(e) => setNewPlan((p) => ({ ...p, priceAnnualCents: e.target.value }))}
                      placeholder="0"
                      className="border border-slate-300 dark:border-slate-600 rounded-lg pl-7 pr-3 py-2 w-full text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500 dark:focus:border-indigo-400 outline-none transition"
                    />
                  </div>
                  {newPlan.priceAnnualCents && parseInt(String(newPlan.priceAnnualCents), 10) > 0 && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">${(parseInt(String(newPlan.priceAnnualCents), 10) / 100).toFixed(2)}/yr</p>
                  )}
                </div>
                <div>
                  <label htmlFor="np-stripe-mo" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Stripe Price ID (monthly)</label>
                  <input
                    id="np-stripe-mo"
                    type="text"
                    value={newPlan.stripePriceIdMonthly}
                    onChange={(e) => setNewPlan((p) => ({ ...p, stripePriceIdMonthly: e.target.value }))}
                    placeholder="price_xxx"
                    className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full text-sm font-mono bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500 dark:focus:border-indigo-400 outline-none transition"
                  />
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">Copy from Stripe Dashboard &rarr; Products &rarr; Price ID</p>
                </div>
                <div>
                  <label htmlFor="np-stripe-yr" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Stripe Price ID (annual)</label>
                  <input
                    id="np-stripe-yr"
                    type="text"
                    value={newPlan.stripePriceIdAnnual}
                    onChange={(e) => setNewPlan((p) => ({ ...p, stripePriceIdAnnual: e.target.value }))}
                    placeholder="price_xxx"
                    className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full text-sm font-mono bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500 dark:focus:border-indigo-400 outline-none transition"
                  />
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">Copy from Stripe Dashboard &rarr; Products &rarr; Price ID</p>
                </div>
              </div>
            </fieldset>

            <hr className="border-slate-200 dark:border-slate-700" />

            {/* Feature flags */}
            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">Feature flags</legend>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                {BOOL_FIELDS.map((f) => (
                  <label
                    key={f}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border cursor-pointer transition ${
                      newPlan[f]
                        ? "border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 ring-1 ring-indigo-200 dark:ring-indigo-800"
                        : "border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800/50 hover:border-slate-300 dark:hover:border-slate-500"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={newPlan[f]}
                      onChange={(e) => setNewPlan((p) => ({ ...p, [f]: e.target.checked }))}
                      className="sr-only"
                    />
                    <span className={`w-4 h-4 shrink-0 rounded flex items-center justify-center text-xs ${
                      newPlan[f] ? "bg-indigo-600 dark:bg-indigo-500 text-white" : "border border-slate-300 dark:border-slate-600"
                    }`}>
                      {newPlan[f] && <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4l2.5 2.5L9 1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                    </span>
                    <span className="text-sm text-slate-700 dark:text-slate-200">{FEATURE_LABELS[f]}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={creating || !newPlan.plan.trim() || !newPlan.displayName.trim()}
                className="px-5 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm"
              >
                {creating ? "Creating plan…" : "Create plan"}
              </button>
              {(!newPlan.plan.trim() || !newPlan.displayName.trim()) && (
                <p className="text-xs text-amber-600 dark:text-amber-400">Plan key and display name are required.</p>
              )}
            </div>
          </form>
        </section>

        <section className="bg-white dark:bg-slate-900/95 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
          <h2 className="px-5 py-4 font-semibold text-slate-800 dark:text-slate-100 border-b border-slate-200 dark:border-slate-700">Standard plans</h2>
          {plans.length === 0 ? (
            <div className="p-8 text-center text-slate-500 dark:text-slate-400">
              <p>No plans yet. Add plans above or run <code className="bg-slate-100 dark:bg-slate-800 px-1 rounded text-slate-800 dark:text-slate-200">npm run db:seed-plans -w platform-service</code> to seed defaults.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {plans.map((p) => (
                <div key={p.id} className="px-5 py-4">
                  {editing === p.id ? (
                    <PlanEditForm
                      plan={p}
                      saving={saving === p.id}
                      onSave={(data) => handleUpdate(p.id, data)}
                      onCancel={() => setEditing(null)}
                    />
                  ) : (
                    <div className="flex items-center justify-between gap-4 flex-wrap">
                      <div className="flex items-center gap-4 min-w-0">
                        <span className="font-mono text-sm font-medium text-slate-800 dark:text-slate-100 w-24">{p.plan}</span>
                        <span className="text-slate-700 dark:text-slate-200">{p.displayName}</span>
                        <span className="text-slate-500 dark:text-slate-400 text-xs">
                          {p.maxClients ?? "∞"} clients · {p.maxContentPerMonth ?? "∞"} content/mo · {p.maxCampaigns ?? "∞"} campaigns · {p.maxTeamMembers ?? "∞"} team
                        </span>
                        {p.priceMonthlyCents != null && (
                          <span className="text-emerald-600 dark:text-emerald-400 text-xs font-medium">
                            ${(p.priceMonthlyCents / 100).toFixed(0)}/mo
                          </span>
                        )}
                        <div className="flex gap-1">
                          {p.adManagement && <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 text-xs rounded">Ads</span>}
                          {p.trendIntelligence && <span className="px-1.5 py-0.5 bg-purple-100 text-purple-700 text-xs rounded">Trends</span>}
                          {p.socialListening && <span className="px-1.5 py-0.5 bg-fuchsia-100 text-fuchsia-800 text-xs rounded">Listening</span>}
                          {p.ownApiKeys && <span className="px-1.5 py-0.5 bg-amber-100 text-amber-700 text-xs rounded">API</span>}
                          {p.whiteLabel && <span className="px-1.5 py-0.5 bg-slate-200 text-slate-700 text-xs rounded">White-label</span>}
                          {p.clientPortal && <span className="px-1.5 py-0.5 bg-teal-100 text-teal-800 text-xs rounded">Client portal</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditing(p.id)}
                          className="px-2 py-1 text-xs text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id, p.plan)}
                          className="px-2 py-1 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
      {dialog}
    </div>
  );
}

function PlanEditForm({
  plan,
  saving,
  onSave,
  onCancel,
}: {
  plan: PlanLimit;
  saving: boolean;
  onSave: (data: Partial<PlanLimit>) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<PlanEditFormState>({
    displayName: plan.displayName,
    description: plan.description ?? "",
    maxClients: plan.maxClients ?? "",
    maxContentPerMonth: plan.maxContentPerMonth ?? "",
    maxCampaigns: plan.maxCampaigns ?? "",
    maxTeamMembers: plan.maxTeamMembers ?? "",
    maxPlatformConnections: plan.maxPlatformConnections ?? "",
    maxApiCallsPerMonth: plan.maxApiCallsPerMonth ?? "",
    priceMonthlyCents: plan.priceMonthlyCents ?? "",
    priceAnnualCents: plan.priceAnnualCents ?? "",
    stripePriceIdMonthly: plan.stripePriceIdMonthly ?? "",
    stripePriceIdAnnual: plan.stripePriceIdAnnual ?? "",
    adManagement: plan.adManagement,
    trendIntelligence: plan.trendIntelligence,
    socialListening: plan.socialListening ?? false,
    ownApiKeys: plan.ownApiKeys,
    whiteLabel: plan.whiteLabel,
    prioritySupport: plan.prioritySupport,
    webhooks: plan.webhooks ?? false,
    clientPortal: plan.clientPortal ?? false,
    videoTrialGenerationsPerMonth: plan.videoTrialGenerationsPerMonth ?? "",
    videoTrialMaxSeconds: plan.videoTrialMaxSeconds ?? "",
    videoGenerationIncluded: plan.videoGenerationIncluded ?? false,
    isActive: plan.isActive,
    sortOrder: plan.sortOrder,
  });

  const parseIntOrNull = (v: string | number): number | null => {
    if (v === "" || v === undefined) return null;
    const n = parseInt(String(v), 10);
    return Number.isFinite(n) ? n : null;
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const data: Partial<PlanLimit> = {
      displayName: form.displayName.trim(),
      description: form.description.trim() || null,
      maxClients: parseIntOrNull(form.maxClients),
      maxContentPerMonth: parseIntOrNull(form.maxContentPerMonth),
      maxCampaigns: parseIntOrNull(form.maxCampaigns),
      maxTeamMembers: parseIntOrNull(form.maxTeamMembers),
      maxPlatformConnections: parseIntOrNull(form.maxPlatformConnections),
      maxApiCallsPerMonth: parseIntOrNull(form.maxApiCallsPerMonth),
      priceMonthlyCents: parseIntOrNull(form.priceMonthlyCents),
      priceAnnualCents: parseIntOrNull(form.priceAnnualCents),
      stripePriceIdMonthly: form.stripePriceIdMonthly.trim() || null,
      stripePriceIdAnnual: form.stripePriceIdAnnual.trim() || null,
      adManagement: form.adManagement,
      trendIntelligence: form.trendIntelligence,
      socialListening: form.socialListening,
      ownApiKeys: form.ownApiKeys,
      whiteLabel: form.whiteLabel,
      prioritySupport: form.prioritySupport,
      webhooks: form.webhooks,
      clientPortal: form.clientPortal,
      videoTrialGenerationsPerMonth: parseIntOrNull(form.videoTrialGenerationsPerMonth),
      videoTrialMaxSeconds: parseIntOrNull(form.videoTrialMaxSeconds),
      videoGenerationIncluded: form.videoGenerationIncluded,
      isActive: form.isActive,
      sortOrder: Number(form.sortOrder) || 0,
    };
    onSave(data);
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <span className="font-mono text-sm text-slate-600 dark:text-slate-300 col-span-2">{plan.plan}</span>
        <div>
          <label className="block text-xs text-slate-500 dark:text-slate-400 mb-0.5">Display name</label>
          <input
            value={form.displayName}
            onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
            className="border border-slate-300 dark:border-slate-600 rounded px-2 py-1.5 w-full text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 outline-none"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 dark:text-slate-400 mb-0.5">Description</label>
          <input
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Optional"
            className="border border-slate-300 dark:border-slate-600 rounded px-2 py-1.5 w-full text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 outline-none"
          />
        </div>
      </div>
      <div className="grid grid-cols-4 md:grid-cols-8 gap-2">
        {NUM_FIELDS.map((f) => (
          <div key={f}>
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-0.5">{f.replace(/([A-Z])/g, " $1").trim()}</label>
            <input
              type="number"
              min={0}
              value={form[f] === "" || form[f] === undefined ? "" : String(form[f])}
              onChange={(e) => setForm((prev) => ({ ...prev, [f]: e.target.value }))}
              placeholder="∞"
              className="border border-slate-300 dark:border-slate-600 rounded px-2 py-1 w-full text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 outline-none"
            />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs text-slate-500 dark:text-slate-400 mb-0.5">Stripe monthly</label>
          <input
            value={form.stripePriceIdMonthly}
            onChange={(e) => setForm((f) => ({ ...f, stripePriceIdMonthly: e.target.value }))}
            placeholder="price_xxx"
            className="border border-slate-300 dark:border-slate-600 rounded px-2 py-1 w-full text-sm font-mono bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 outline-none"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 dark:text-slate-400 mb-0.5">Stripe annual</label>
          <input
            value={form.stripePriceIdAnnual}
            onChange={(e) => setForm((f) => ({ ...f, stripePriceIdAnnual: e.target.value }))}
            placeholder="price_xxx"
            className="border border-slate-300 dark:border-slate-600 rounded px-2 py-1 w-full text-sm font-mono bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 outline-none"
          />
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        {BOOL_FIELDS.map((f) => (
          <label key={f} className="flex items-center gap-2 text-sm cursor-pointer text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={form[f]}
              onChange={(e) => setForm((prev) => ({ ...prev, [f]: e.target.checked }))}
            />
            {FEATURE_LABELS[f]}
          </label>
        ))}
          <label className="flex items-center gap-2 text-sm cursor-pointer text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
            />
            Active
          </label>
        <div className="flex items-center gap-2">
          <label className="text-sm text-slate-600 dark:text-slate-400">Sort</label>
          <input
            type="number"
            value={form.sortOrder}
            onChange={(e) => setForm((f) => ({ ...f, sortOrder: Number(e.target.value) || 0 }))}
            className="border border-slate-300 dark:border-slate-600 rounded px-2 py-1 w-16 text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 outline-none"
          />
        </div>
      </div>
      <div className="flex gap-2 pt-2">
        <button type="submit" disabled={saving} className="px-3 py-1.5 text-sm bg-indigo-600 text-white rounded hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 disabled:opacity-50">
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={onCancel} className="px-3 py-1.5 text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
          Cancel
        </button>
      </div>
    </form>
  );
}
