"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface Agency {
  id: string;
  name: string;
  slug: string;
  plan: string;
  credits: number | null;
  creditExempt?: boolean;
  suspended?: boolean;
  _count: { users: number; clients: number };
}

export default function AdminPage() {
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [inviteAgencyId, setInviteAgencyId] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("AGENCY_SUPER_ADMIN");
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [editingAgencyId, setEditingAgencyId] = useState<string | null>(null);
  const [editCredits, setEditCredits] = useState<string>("");
  const [editPlan, setEditPlan] = useState("");
  const [editCreditExempt, setEditCreditExempt] = useState(false);
  const [editSuspended, setEditSuspended] = useState(false);
  const [editFeatures, setEditFeatures] = useState<{ own_api: boolean; trend_intelligence: boolean; ad_management: boolean }>({
    own_api: false,
    trend_intelligence: false,
    ad_management: false,
  });
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  useEffect(() => {
    fetchAgencies();
  }, []);

  const fetchAgencies = async () => {
    try {
      const res = await fetch("/api/admin/agencies");
      if (res.status === 401) {
        router.push("/auth/login");
        return;
      }
      if (res.status === 403) {
        router.push("/dashboard");
        return;
      }
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setAgencies(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteAgencyId || !inviteEmail.trim()) return;
    setInviting(true);
    setInviteLink(null);
    try {
      const res = await fetch("/api/agency/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agencyId: inviteAgencyId,
          email: inviteEmail.trim(),
          agencyRole: inviteRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to create invite");
        return;
      }
      setInviteLink(data.inviteLink || null);
      setInviteEmail("");
      fetchAgencies();
    } catch {
      alert("Request failed");
    } finally {
      setInviting(false);
    }
  };

  const openEdit = async (a: Agency) => {
    setEditingAgencyId(a.id);
    setEditCredits(String(a.credits ?? 0));
    setEditPlan(a.plan);
    setEditCreditExempt(Boolean(a.creditExempt));
    setEditSuspended(Boolean(a.suspended));
    try {
      const fr = await fetch(`/api/admin/agencies/${a.id}/features`);
      if (fr.ok) {
        const list = (await fr.json()) as { feature: string; enabled: boolean }[];
        const map = list.reduce((acc, { feature, enabled }) => ({ ...acc, [feature]: enabled }), {} as Record<string, boolean>);
        setEditFeatures({
          own_api: !!map.own_api,
          trend_intelligence: !!map.trend_intelligence,
          ad_management: !!map.ad_management,
        });
      } else {
        setEditFeatures({ own_api: false, trend_intelligence: false, ad_management: false });
      }
    } catch {
      setEditFeatures({ own_api: false, trend_intelligence: false, ad_management: false });
    }
  };

  const handleFeatureToggle = async (agencyId: string, feature: string, enabled: boolean) => {
    try {
      const res = await fetch(`/api/admin/agencies/${agencyId}/features/${feature}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      if (res.ok) setEditFeatures((prev) => ({ ...prev, [feature]: enabled }));
    } catch {
      alert("Failed to update feature");
    }
  };

  const handleSaveAgency = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAgencyId) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/agencies/${editingAgencyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credits: parseInt(editCredits, 10) || 0,
          plan: editPlan.trim() || "free",
          creditExempt: editCreditExempt,
          suspended: editSuspended,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to update");
        return;
      }
      setEditingAgencyId(null);
      fetchAgencies();
    } catch {
      alert("Request failed");
    } finally {
      setSaving(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !slug.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/admin/agencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), slug: slug.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to create agency");
        return;
      }
      setName("");
      setSlug("");
      fetchAgencies();
    } catch (e) {
      alert("Request failed");
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900">Agencies</h1>
          <p className="text-sm text-slate-500 mt-1">Create and manage agencies on the Sabuji platform</p>
        </div>

        <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Create agency</h2>
          <form onSubmit={handleCreate} className="flex flex-wrap gap-4 items-end">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!slug) setSlug(e.target.value.trim().toLowerCase().replace(/\s+/g, "-"));
                }}
                placeholder="Acme Marketing"
                className="border border-gray-300 rounded-lg px-3 py-2 w-56"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Slug</label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value.trim().toLowerCase().replace(/\s+/g, "-"))}
                placeholder="acme-marketing"
                className="border border-gray-300 rounded-lg px-3 py-2 w-48"
              />
            </div>
            <button
              type="submit"
              disabled={creating || !name.trim() || !slug.trim()}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
            >
              {creating ? "Creating…" : "Create agency"}
            </button>
          </form>
        </section>

        <section className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <h2 className="text-lg font-semibold text-gray-900 p-4 border-b border-gray-200">Agencies</h2>
          {agencies.length === 0 ? (
            <p className="p-6 text-gray-500">No agencies yet. Create one above.</p>
          ) : (
            <ul className="divide-y divide-gray-200">
              {agencies.map((a) => (
                <li key={a.id} className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-gray-900">{a.name}</p>
                      <p className="text-sm text-gray-500">{a.slug} · {a._count.users} users · {a._count.clients} clients</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded">{a.plan}</span>
                      <span className="text-xs text-slate-500">Credits: {a.credits ?? "—"}</span>
                      {a.creditExempt && <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-1 rounded">No credit limit</span>}
                      {a.suspended && <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded">Suspended</span>}
                      <button type="button" onClick={() => openEdit(a)} className="text-xs text-indigo-600 hover:underline">Manage</button>
                    </div>
                  </div>
                  {editingAgencyId === a.id && (
                    <form onSubmit={handleSaveAgency} className="mt-3 p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-3">
                      <p className="text-sm font-medium text-slate-700">Credit &amp; restrictions</p>
                      <div className="flex flex-wrap gap-4 items-end">
                        <div>
                          <label className="block text-xs text-slate-500 mb-1">Credits</label>
                          <input
                            type="number"
                            min={0}
                            value={editCredits}
                            onChange={(e) => setEditCredits(e.target.value)}
                            className="border border-slate-300 rounded px-2 py-1.5 w-24 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-500 mb-1">Plan</label>
                          <input
                            type="text"
                            value={editPlan}
                            onChange={(e) => setEditPlan(e.target.value)}
                            className="border border-slate-300 rounded px-2 py-1.5 w-28 text-sm"
                          />
                        </div>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editCreditExempt}
                            onChange={(e) => setEditCreditExempt(e.target.checked)}
                            className="rounded border-slate-300"
                          />
                          <span className="text-sm text-slate-700">Work without credits (exempt)</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editSuspended}
                            onChange={(e) => setEditSuspended(e.target.checked)}
                            className="rounded border-slate-300"
                          />
                          <span className="text-sm text-slate-700">Suspended (block login)</span>
                        </label>
                        <button type="submit" disabled={saving} className="px-3 py-1.5 bg-indigo-600 text-white rounded text-sm hover:bg-indigo-700 disabled:opacity-50">Save</button>
                        <button type="button" onClick={() => setEditingAgencyId(null)} className="text-slate-500 text-sm">Cancel</button>
                      </div>
                      <p className="text-sm font-medium text-slate-700 pt-2 border-t border-slate-200">Features</p>
                      <div className="flex flex-wrap gap-4">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editFeatures.own_api}
                            onChange={(e) => handleFeatureToggle(a.id, "own_api", e.target.checked)}
                            className="rounded border-slate-300"
                          />
                          <span className="text-sm text-slate-700">Allow own API keys</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editFeatures.trend_intelligence}
                            onChange={(e) => handleFeatureToggle(a.id, "trend_intelligence", e.target.checked)}
                            className="rounded border-slate-300"
                          />
                          <span className="text-sm text-slate-700">Allow Trend Intelligence</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editFeatures.ad_management}
                            onChange={(e) => handleFeatureToggle(a.id, "ad_management", e.target.checked)}
                            className="rounded border-slate-300"
                          />
                          <span className="text-sm text-slate-700">Allow Ad Management</span>
                        </label>
                      </div>
                    </form>
                  )}
                  {inviteAgencyId === a.id ? (
                    <form onSubmit={handleInvite} className="mt-3 flex flex-wrap gap-2 items-end">
                      <input
                        type="email"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="Email"
                        className="border border-gray-300 rounded px-2 py-1.5 text-sm w-48"
                      />
                      <select
                        value={inviteRole}
                        onChange={(e) => setInviteRole(e.target.value)}
                        className="border border-gray-300 rounded px-2 py-1.5 text-sm"
                      >
                        <option value="AGENCY_SUPER_ADMIN">Super Admin</option>
                        <option value="AGENCY_ADMIN">Admin</option>
                        <option value="AGENCY_EDITOR">Editor</option>
                        <option value="AGENCY_VIEWER">Viewer</option>
                      </select>
                      <button type="submit" disabled={inviting || !inviteEmail.trim()} className="px-3 py-1.5 bg-indigo-600 text-white rounded text-sm hover:bg-indigo-700 disabled:opacity-50">
                        {inviting ? "Sending…" : "Send invite"}
                      </button>
                      <button type="button" onClick={() => { setInviteAgencyId(null); setInviteLink(null); }} className="text-gray-500 text-sm">Cancel</button>
                    </form>
                  ) : (
                    <button type="button" onClick={() => setInviteAgencyId(a.id)} className="mt-2 text-sm text-indigo-600 hover:underline">
                      Invite user
                    </button>
                  )}
                  {inviteLink && inviteAgencyId === a.id && (
                    <p className="mt-2 text-sm text-gray-600">
                      Invite link: <a href={inviteLink} target="_blank" rel="noopener noreferrer" className="text-indigo-600 underline break-all">{inviteLink}</a>
                      <button type="button" onClick={() => navigator.clipboard.writeText(inviteLink)} className="ml-2 text-xs text-gray-500 hover:underline">Copy</button>
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

