"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAdminToken } from "../AdminTokenProvider";
import { messageFromApi } from "@/lib/errors";

interface PlanLimit {
  id: string;
  plan: string;
  displayName: string;
  maxClients: number | null;
  maxContentPerMonth: number | null;
  isActive: boolean;
  sortOrder: number;
}

export default function AdminPlansPage() {
  const token = useAdminToken();
  const [plans, setPlans] = useState<PlanLimit[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [newPlan, setNewPlan] = useState({ plan: "", displayName: "", maxClients: "", maxContentPerMonth: "" });
  const [creating, setCreating] = useState(false);
  const router = useRouter();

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
      if (res.status === 401) router.push("/auth/login");
      if (res.status === 403) router.push("/dashboard");
      if (res.ok) setPlans(await res.json());
    } catch {
      setPlans([]);
    } finally {
      setLoading(false);
    }
  }, [apiFetch, router]);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlan.plan.trim() || !newPlan.displayName.trim()) return;
    setCreating(true);
    try {
      const res = await apiFetch("/api/admin/plans", {
        method: "POST",
        body: JSON.stringify({
          plan: newPlan.plan.trim().toLowerCase(),
          displayName: newPlan.displayName.trim(),
          maxClients: newPlan.maxClients ? parseInt(newPlan.maxClients, 10) : null,
          maxContentPerMonth: newPlan.maxContentPerMonth ? parseInt(newPlan.maxContentPerMonth, 10) : null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(messageFromApi(res.status, data?.error));
        return;
      }
      setNewPlan({ plan: "", displayName: "", maxClients: "", maxContentPerMonth: "" });
      fetchPlans();
    } catch {
      toast.error("Request failed");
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
        toast.error(messageFromApi(err.status ?? 500, err?.error));
        return;
      }
      setEditing(null);
      fetchPlans();
    } catch {
      toast.error("Request failed");
    } finally {
      setSaving(null);
    }
  };

  const handleDelete = async (id: string, plan: string) => {
    if (!confirm(`Delete plan "${plan}"? Agencies using it will fall back to default limits.`)) return;
    try {
      const res = await apiFetch(`/api/admin/plans/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast.error(messageFromApi(err.status ?? 500, err?.error));
        return;
      }
      fetchPlans();
    } catch {
      toast.error("Request failed");
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center">
        <p className="text-slate-500">Loading plans…</p>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-2xl font-bold text-slate-900 mb-1">Plan limits</h1>
        <p className="text-sm text-slate-500 mb-8">
          Define standard plans and their limits. Agencies inherit limits from their plan. Use agency overrides to customize per agency.
        </p>

        <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-8">
          <h2 className="text-lg font-semibold text-slate-800 mb-4">Add plan</h2>
          <form onSubmit={handleCreate} className="flex flex-wrap gap-4 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Plan key</label>
              <input
                type="text"
                value={newPlan.plan}
                onChange={(e) => setNewPlan((p) => ({ ...p, plan: e.target.value }))}
                placeholder="e.g. growth"
                className="border border-slate-300 rounded-lg px-3 py-2 w-32 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Display name</label>
              <input
                type="text"
                value={newPlan.displayName}
                onChange={(e) => setNewPlan((p) => ({ ...p, displayName: e.target.value }))}
                placeholder="e.g. Growth"
                className="border border-slate-300 rounded-lg px-3 py-2 w-36 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Max clients</label>
              <input
                type="number"
                min={0}
                value={newPlan.maxClients}
                onChange={(e) => setNewPlan((p) => ({ ...p, maxClients: e.target.value }))}
                placeholder="Unlimited"
                className="border border-slate-300 rounded-lg px-3 py-2 w-24 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Max content/month</label>
              <input
                type="number"
                min={0}
                value={newPlan.maxContentPerMonth}
                onChange={(e) => setNewPlan((p) => ({ ...p, maxContentPerMonth: e.target.value }))}
                placeholder="Unlimited"
                className="border border-slate-300 rounded-lg px-3 py-2 w-24 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={creating || !newPlan.plan.trim() || !newPlan.displayName.trim()}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
            >
              {creating ? "Adding…" : "Add plan"}
            </button>
          </form>
        </section>

        <section className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <h2 className="px-5 py-4 font-semibold text-slate-800 border-b border-slate-200">Standard plans</h2>
          {plans.length === 0 ? (
            <div className="p-8 text-center text-slate-500">
              <p>No plans yet. Add plans above or run <code className="bg-slate-100 px-1 rounded">npm run db:seed-plans -w platform-service</code> to seed defaults.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {plans.map((p) => (
                <div key={p.id} className="px-5 py-4">
                  {editing === p.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const form = e.currentTarget;
                        const displayName = (form.querySelector('[name="displayName"]') as HTMLInputElement)?.value;
                        const maxClients = (form.querySelector('[name="maxClients"]') as HTMLInputElement)?.value;
                        const maxContentPerMonth = (form.querySelector('[name="maxContentPerMonth"]') as HTMLInputElement)?.value;
                        handleUpdate(p.id, {
                          displayName: displayName?.trim() ?? p.displayName,
                          maxClients: maxClients === "" ? null : parseInt(maxClients, 10) || null,
                          maxContentPerMonth: maxContentPerMonth === "" ? null : parseInt(maxContentPerMonth, 10) || null,
                        });
                      }}
                      className="flex flex-wrap gap-3 items-end"
                    >
                      <span className="font-mono text-sm font-medium text-slate-600 w-24">{p.plan}</span>
                      <input name="displayName" defaultValue={p.displayName} className="border rounded px-2 py-1.5 w-32 text-sm" placeholder="Display name" />
                      <input name="maxClients" type="number" min={0} defaultValue={p.maxClients ?? ""} className="border rounded px-2 py-1.5 w-20 text-sm" placeholder="∞" />
                      <input name="maxContentPerMonth" type="number" min={0} defaultValue={p.maxContentPerMonth ?? ""} className="border rounded px-2 py-1.5 w-20 text-sm" placeholder="∞" />
                      <button type="submit" disabled={saving === p.id} className="px-2 py-1 text-xs bg-indigo-600 text-white rounded disabled:opacity-50">
                        {saving === p.id ? "Saving…" : "Save"}
                      </button>
                      <button type="button" onClick={() => setEditing(null)} className="px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 rounded">
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        <span className="font-mono text-sm font-medium text-slate-800 w-24">{p.plan}</span>
                        <span className="text-slate-700">{p.displayName}</span>
                        <span className="text-slate-500 text-sm">
                          {p.maxClients != null ? `${p.maxClients} clients` : "∞ clients"}
                          {" · "}
                          {p.maxContentPerMonth != null ? `${p.maxContentPerMonth} content/mo` : "∞ content/mo"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditing(p.id)}
                          className="px-2 py-1 text-xs text-indigo-600 hover:bg-indigo-50 rounded"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id, p.plan)}
                          className="px-2 py-1 text-xs text-red-600 hover:bg-red-50 rounded"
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
    </div>
  );
}
