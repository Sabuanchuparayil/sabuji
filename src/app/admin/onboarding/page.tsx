"use client";

import { logBackgroundError } from "@/lib/log-background-error";
import { useEffect, useState, useCallback } from "react";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";
import { useAdminToken } from "../AdminTokenProvider";

const PARTNER_TYPE_OPTIONS = ["AGENCY", "RESELLER", "ENTERPRISE"] as const;

interface OnboardingLink {
  id: string;
  token: string;
  agencyName?: string;
  email?: string;
  defaultPlan?: string | null;
  metadata?: { agencyName?: string; email?: string; intendedPartnerType?: string } | null;
  expiresAt: string;
  usedAt?: string | null;
  createdAt: string;
}

interface PlanOption {
  plan: string;
  displayName: string;
}

interface AgencyOption {
  id: string;
  name: string;
}

export default function OnboardingLinksPage() {
  const token = useAdminToken();
  const [links, setLinks] = useState<OnboardingLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    agencyName: "",
    email: "",
    plan: "",
    partnerType: "AGENCY",
    agencyId: "",
  });
  const [planOptions, setPlanOptions] = useState<PlanOption[]>([]);
  const [agencies, setAgencies] = useState<AgencyOption[]>([]);
  const [copied, setCopied] = useState<string | null>(null);

  const apiFetch = useCallback(
    (url: string, opts?: RequestInit) =>
      fetch(url, {
        ...opts,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          ...opts?.headers,
        },
        credentials: "include",
      }),
    [token]
  );

  const fetchLinks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/onboarding/links");
      if (res.ok) {
        const data = await res.json();
        setLinks(Array.isArray(data) ? data : data.links ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    fetchLinks();
  }, [fetchLinks]);

  useEffect(() => {
    fetch("/api/plans", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((plans: PlanOption[]) => {
        if (Array.isArray(plans)) setPlanOptions(plans);
      })
      .catch((e) => logBackgroundError("background", e));
    apiFetch("/api/admin/agencies")
      .then((r) => (r.ok ? r.json() : []))
      .then((data: AgencyOption[] | { agencies?: AgencyOption[] }) => {
        const list = Array.isArray(data) ? data : (data as { agencies?: AgencyOption[] }).agencies ?? [];
        setAgencies(list);
      })
      .catch((e) => logBackgroundError("background", e));
  }, [apiFetch]);

  const createLink = async () => {
    if (!form.agencyName.trim()) return;
    setCreating(true);
    try {
      const payload: Record<string, string | undefined> = {
        agencyName: form.agencyName.trim(),
        email: form.email.trim() || undefined,
        plan: form.plan.trim() || undefined,
        partnerType: form.partnerType || undefined,
      };
      if (form.agencyId) payload.agencyId = form.agencyId;
      const res = await apiFetch("/api/onboarding/links", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setForm({ agencyName: "", email: "", plan: "", partnerType: "AGENCY", agencyId: "" });
        setShowForm(false);
        fetchLinks();
      }
    } finally {
      setCreating(false);
    }
  };

  const deleteLink = async (linkId: string) => {
    const res = await apiFetch(`/api/onboarding/links/${linkId}`, {
      method: "DELETE",
    });
    if (res.ok) fetchLinks();
  };

  const copyLink = (linkToken: string) => {
    const url = `${CANONICAL_SITE_ORIGIN}/onboard/${linkToken}`;
    navigator.clipboard.writeText(url);
    setCopied(linkToken);
    setTimeout(() => setCopied(null), 2000);
  };

  const activeLinks = links.filter((l) => !l.usedAt && new Date(l.expiresAt) > new Date());
  const usedLinks = links.filter((l) => l.usedAt);
  const expiredLinks = links.filter((l) => !l.usedAt && new Date(l.expiresAt) <= new Date());

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Onboarding Links</h1>
          <p className="text-sm text-slate-500 mt-1">
            Generate signup links for new agency partners
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors"
        >
          + New Link
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 mb-6">
          <h3 className="font-semibold text-slate-900 mb-4">Create Onboarding Link</h3>
          <div className="grid md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Agency Name *</label>
              <input
                type="text"
                value={form.agencyName}
                onChange={(e) => setForm({ ...form, agencyName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="e.g. Acme Digital"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email (optional)</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="contact@agency.com"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Default plan (optional)</label>
              <select
                value={form.plan}
                onChange={(e) => setForm({ ...form, plan: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white"
              >
                <option value="">— None —</option>
                {planOptions.map((p) => (
                  <option key={p.plan} value={p.plan}>
                    {p.displayName || p.plan}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Partner type</label>
              <select
                value={form.partnerType}
                onChange={(e) => setForm({ ...form, partnerType: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white"
              >
                {PARTNER_TYPE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            {agencies.length > 0 && (
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">Target Agency *</label>
                <select
                  value={form.agencyId}
                  onChange={(e) => setForm({ ...form, agencyId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white"
                >
                  <option value="">— Select agency —</option>
                  {agencies.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-400 mt-1">The onboarding link will create the user under this agency.</p>
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={createLink}
              disabled={creating || !form.agencyName.trim() || (agencies.length > 0 && !form.agencyId)}
              className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              {creating ? "Creating..." : "Create Link"}
            </button>
            <button
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-sm text-slate-600 hover:text-slate-900"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-slate-200 p-4 text-center">
          <div className="text-2xl font-bold text-emerald-600">{activeLinks.length}</div>
          <div className="text-xs text-slate-500 mt-1">Active</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 text-center">
          <div className="text-2xl font-bold text-indigo-600">{usedLinks.length}</div>
          <div className="text-xs text-slate-500 mt-1">Used</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 text-center">
          <div className="text-2xl font-bold text-slate-400">{expiredLinks.length}</div>
          <div className="text-xs text-slate-500 mt-1">Expired</div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading...</div>
        ) : links.length === 0 ? (
          <div className="p-8 text-center text-slate-500">
            No onboarding links yet. Click &quot;+ New Link&quot; to create one.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {links.map((link) => {
              const isExpired = !link.usedAt && new Date(link.expiresAt) <= new Date();
              const isUsed = !!link.usedAt;
              const meta = link.metadata;
              const partnerHint = meta?.intendedPartnerType;
              return (
                <div key={link.id} className="px-4 py-3 flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full shrink-0 ${
                    isUsed ? "bg-indigo-500" : isExpired ? "bg-slate-300" : "bg-emerald-500"
                  }`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900">
                      {link.agencyName || meta?.agencyName || "Unnamed"}
                      {link.email || meta?.email ? (
                        <span className="text-slate-400 font-normal ml-2">{link.email || meta?.email}</span>
                      ) : null}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
                      {isUsed ? `Used ${new Date(link.usedAt!).toLocaleDateString()}` :
                       isExpired ? "Expired" :
                       `Expires ${new Date(link.expiresAt).toLocaleDateString()}`}
                      {link.defaultPlan && (
                        <span className="text-indigo-600">Plan: {link.defaultPlan}</span>
                      )}
                      {partnerHint && (
                        <span className="text-slate-500">Type: {partnerHint}</span>
                      )}
                    </p>
                  </div>
                  {!isUsed && !isExpired && (
                    <button
                      onClick={() => copyLink(link.token)}
                      className="px-3 py-1 text-xs font-medium text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-colors"
                    >
                      {copied === link.token ? "Copied!" : "Copy Link"}
                    </button>
                  )}
                  {!isUsed && (
                    <button
                      onClick={() => deleteLink(link.id)}
                      className="px-2 py-1 text-xs text-red-500 hover:text-red-700 transition-colors"
                    >
                      Delete
                    </button>
                  )}
                  <span className={`px-2 py-0.5 text-xs rounded-full ${
                    isUsed ? "bg-indigo-50 text-indigo-700" :
                    isExpired ? "bg-slate-100 text-slate-500" :
                    "bg-emerald-50 text-emerald-700"
                  }`}>
                    {isUsed ? "Used" : isExpired ? "Expired" : "Active"}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
