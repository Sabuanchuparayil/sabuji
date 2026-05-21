"use client";

import { useState, useEffect, useCallback } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { notify } from "@/lib/notify";
import { useConfirm } from "@/hooks/use-confirm";

interface CampaignRequirement {
  id: string;
  name: string;
  objective: string;
  description: string | null;
  targetAudience: string | null;
  platforms: string[];
  startDate: string | null;
  endDate: string | null;
  budget: number | null;
  culturalEventId: string | null;
  hashtags: string[];
  tone: string | null;
  contentTypes: string[];
  frequency: string | null;
  generatedContent: GeneratedPlan | null;
  status: string;
  createdAt: string;
}

interface GeneratedPlan {
  summary: string;
  theme: string;
  posts: Array<{
    day: number;
    date: string;
    platform: string;
    contentType: string;
    caption: string;
    hashtags: string[];
    visualDescription: string;
    bestTime: string;
  }>;
  tips: string[];
}

const OBJECTIVES = [
  { value: "lead_generation", label: "Lead Generation" },
  { value: "brand_awareness", label: "Brand Awareness" },
  { value: "engagement", label: "Engagement" },
  { value: "sales", label: "Sales" },
  { value: "event_promotion", label: "Event Promotion" },
  { value: "custom", label: "Custom" },
];

const PLATFORMS = ["instagram", "facebook", "tiktok", "linkedin", "x", "youtube"];
const TONES = ["professional", "casual", "fun", "urgent", "inspirational"];
const CONTENT_TYPES = ["image_post", "video", "story", "reel", "carousel", "text_post"];
const FREQUENCIES = [
  { value: "daily", label: "Daily" },
  { value: "every_other_day", label: "Every Other Day" },
  { value: "weekly", label: "Weekly" },
  { value: "bi_weekly", label: "Bi-weekly" },
  { value: "custom", label: "Custom" },
];

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  generated: "bg-amber-100 text-amber-700",
  active: "bg-emerald-100 text-emerald-700",
  paused: "bg-yellow-100 text-yellow-700",
  completed: "bg-blue-100 text-blue-700",
};

export function CampaignRequirementsTab({ clientId, canEdit = true }: { clientId: string; canEdit?: boolean }) {
  const { requestConfirm, dialog } = useConfirm();
  const apiFetch = useDashboardFetch();
  const [campaigns, setCampaigns] = useState<CampaignRequirement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<CampaignRequirement | null>(null);
  const [viewPlan, setViewPlan] = useState<string | null>(null);
  const [viewCollaterals, setViewCollaterals] = useState<string | null>(null);
  const [generating, setGenerating] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "", objective: "brand_awareness", description: "", targetAudience: "",
    platforms: [] as string[], startDate: "", endDate: "", budget: "",
    tone: "", contentTypes: [] as string[], frequency: "every_other_day",
    hashtags: "",
  });

  const base = `/api/clients/${clientId}/campaign-requirements`;

  const fetchAll = useCallback(async () => {
    try {
      const res = await apiFetch(base);
      if (res.ok) {
        const data = await res.json();
        setCampaigns(Array.isArray(data) ? data : []);
      }
    } catch { /* ignore */ } finally { setLoading(false); }
  }, [apiFetch, base]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const resetForm = () => {
    setForm({ name: "", objective: "brand_awareness", description: "", targetAudience: "",
      platforms: [], startDate: "", endDate: "", budget: "", tone: "",
      contentTypes: [], frequency: "every_other_day", hashtags: "" });
    setEditing(null);
  };

  const openCreate = () => { resetForm(); setShowForm(true); };
  const openEdit = (c: CampaignRequirement) => {
    setEditing(c);
    setForm({
      name: c.name, objective: c.objective, description: c.description ?? "",
      targetAudience: c.targetAudience ?? "", platforms: c.platforms ?? [],
      startDate: c.startDate ? c.startDate.split("T")[0] : "",
      endDate: c.endDate ? c.endDate.split("T")[0] : "",
      budget: c.budget != null ? String(c.budget) : "", tone: c.tone ?? "",
      contentTypes: c.contentTypes ?? [], frequency: c.frequency ?? "every_other_day",
      hashtags: (c.hashtags ?? []).join(", "),
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    const payload = {
      ...form,
      budget: form.budget ? parseFloat(form.budget) : null,
      hashtags: form.hashtags.split(",").map((h) => h.trim()).filter(Boolean),
      startDate: form.startDate || null,
      endDate: form.endDate || null,
      tone: form.tone || null,
    };
    try {
      const res = editing
        ? await apiFetch(`${base}/${editing.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
        : await apiFetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (res.ok) { notify.success(editing ? "Updated" : "Created"); setShowForm(false); resetForm(); fetchAll(); }
      else { const d = await res.json().catch(() => ({})); notify.error(d.error || "Failed"); }
    } catch { notify.error("Request failed"); } finally { setSaving(false); }
  };

  const handleDelete = async (id: string) => {
    const ok = await requestConfirm({
      title: "Delete campaign requirement",
      description: "Delete this campaign requirement? This cannot be undone.",
      confirmLabel: "Delete",
      confirmVariant: "destructive",
    });
    if (!ok) return;
    const res = await apiFetch(`${base}/${id}`, { method: "DELETE" });
    if (res.ok) { notify.success("Deleted"); fetchAll(); } else { notify.error("Delete failed"); }
  };

  const handleGenerate = async (id: string) => {
    setGenerating(id);
    try {
      const res = await apiFetch(`${base}/${id}/generate`, { method: "POST" });
      if (res.ok) { notify.success("Campaign plan generated"); fetchAll(); }
      else { const d = await res.json().catch(() => ({})); notify.error(d.error || "Generation failed"); }
    } catch { notify.error("Request failed"); } finally { setGenerating(null); }
  };

  const handleActivate = async (id: string, campaignName?: string) => {
    const res = await apiFetch(`${base}/${id}/activate`, { method: "POST" });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      const n = typeof data.contentItemsCreated === "number" ? data.contentItemsCreated : 0;
      notify.success(
        n > 0
          ? `${n} post${n === 1 ? "" : "s"} created for ${campaignName ?? "campaign"}. Open the calendar to review.`
          : "Campaign activated",
        {
          duration: 8000,
          action: {
            label: "View in calendar",
            onClick: () => {
              window.location.href = `/dashboard/${clientId}/studio?campaign=${encodeURIComponent(id)}`;
            },
          },
        },
      );
      fetchAll();
    } else {
      notify.error("Activation failed");
    }
  };

  const togglePlatform = (p: string) => setForm((f) => ({
    ...f, platforms: f.platforms.includes(p) ? f.platforms.filter((x) => x !== p) : [...f.platforms, p],
  }));

  const toggleContentType = (t: string) => setForm((f) => ({
    ...f, contentTypes: f.contentTypes.includes(t) ? f.contentTypes.filter((x) => x !== t) : [...f.contentTypes, t],
  }));

  if (loading) {
    return (
      <>
        {dialog}
        <div className="py-12 text-center text-slate-500 dark:text-slate-400">Loading campaigns...</div>
      </>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Campaign Planner</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">Create requirement-based campaigns with AI-generated content plans.</p>
        </div>
        {canEdit && (
          <button onClick={openCreate} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition">
            Create Campaign
          </button>
        )}
      </div>

      {showForm && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm p-6">
          <h3 className="text-base font-semibold text-slate-800 dark:text-slate-200 mb-4">{editing ? "Edit Campaign" : "New Campaign Requirement"}</h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Campaign Name *</label>
                <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100" required />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Objective *</label>
                <select value={form.objective} onChange={(e) => setForm((f) => ({ ...f, objective: e.target.value }))}
                  className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">
                  {OBJECTIVES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Description</label>
              <textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                rows={2} className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full text-sm resize-none bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Target Audience</label>
              <textarea value={form.targetAudience} onChange={(e) => setForm((f) => ({ ...f, targetAudience: e.target.value }))}
                rows={2} placeholder="e.g. Young professionals aged 25-35 interested in fitness"
                className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full text-sm resize-none bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Platforms</label>
              <div className="flex flex-wrap gap-2">
                {PLATFORMS.map((p) => (
                  <button key={p} type="button" onClick={() => togglePlatform(p)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition ${
                      form.platforms.includes(p) ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700"
                    }`}>{p}</button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Start Date</label>
                <input type="date" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                  className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">End Date</label>
                <input type="date" value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                  className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Budget ($)</label>
                <input type="number" value={form.budget} onChange={(e) => setForm((f) => ({ ...f, budget: e.target.value }))}
                  placeholder="Optional" className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100" />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Tone</label>
                <select value={form.tone} onChange={(e) => setForm((f) => ({ ...f, tone: e.target.value }))}
                  className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">
                  <option value="">Auto (match brand voice)</option>
                  {TONES.map((t) => <option key={t} value={t} className="capitalize">{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Posting Frequency</label>
                <select value={form.frequency} onChange={(e) => setForm((f) => ({ ...f, frequency: e.target.value }))}
                  className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">
                  {FREQUENCIES.map((fr) => <option key={fr.value} value={fr.value}>{fr.label}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Content Types</label>
              <div className="flex flex-wrap gap-2">
                {CONTENT_TYPES.map((t) => (
                  <button key={t} type="button" onClick={() => toggleContentType(t)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                      form.contentTypes.includes(t) ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700"
                    }`}>{t.replace(/_/g, " ")}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Hashtags</label>
              <input value={form.hashtags} onChange={(e) => setForm((f) => ({ ...f, hashtags: e.target.value }))}
                placeholder="Comma-separated, e.g. #fitness, #motivation"
                className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none" />
            </div>
            <div className="flex gap-3 pt-2">
              <button type="submit" disabled={saving || !form.name.trim()}
                className="px-5 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition">
                {saving ? "Saving..." : editing ? "Update" : "Create Campaign"}
              </button>
              <button type="button" onClick={() => { setShowForm(false); resetForm(); }}
                className="px-5 py-2 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 rounded-lg text-sm font-medium hover:bg-slate-200 dark:hover:bg-slate-700 transition">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {campaigns.length === 0 && !showForm ? (
        <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
          <p className="text-slate-600 dark:text-slate-400 mb-1">No campaign requirements yet</p>
          <p className="text-sm text-slate-400 dark:text-slate-500 mb-4">Create one to start generating targeted content plans with AI.</p>
          {canEdit && (
            <button onClick={openCreate} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition">
              Create your first campaign
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {campaigns.map((c) => (
            <div key={c.id} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
              <div className="p-5">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-3">
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100">{c.name}</h3>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[c.status] ?? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"}`}>
                      {c.status}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                      {OBJECTIVES.find((o) => o.value === c.objective)?.label ?? c.objective}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {canEdit && c.status === "draft" && (
                      <button onClick={() => handleGenerate(c.id)} disabled={generating === c.id}
                        className="px-3 py-1.5 bg-amber-500 text-white rounded-lg text-xs font-medium hover:bg-amber-600 disabled:opacity-50 transition">
                        {generating === c.id ? "Generating..." : "Generate Plan"}
                      </button>
                    )}
                    {canEdit && c.status === "generated" && (
                      <>
                        <button onClick={() => handleGenerate(c.id)} disabled={generating === c.id}
                          className="px-3 py-1.5 bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200 rounded-lg text-xs font-medium hover:bg-slate-300 dark:hover:bg-slate-600 disabled:opacity-50 transition">
                          Regenerate
                        </button>
                        <button onClick={() => handleActivate(c.id, c.name)}
                          className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-700 transition">
                          Activate
                        </button>
                      </>
                    )}
                    {c.generatedContent && (
                      <button onClick={() => setViewPlan(viewPlan === c.id ? null : c.id)}
                        className="px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-medium hover:bg-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/40 transition">
                        {viewPlan === c.id ? "Hide Plan" : "View Plan"}
                      </button>
                    )}
                    {(c.status === "active" || c.status === "generated") && (
                      <>
                        <a
                          href={`/dashboard/${clientId}/studio?campaign=${encodeURIComponent(c.id)}`}
                          className="px-3 py-1.5 bg-sky-50 text-sky-800 rounded-lg text-xs font-medium hover:bg-sky-100 dark:bg-sky-950/50 dark:text-sky-200 dark:hover:bg-sky-900/40 transition inline-flex items-center"
                        >
                          View in calendar
                        </a>
                        <button
                          onClick={() => setViewCollaterals(viewCollaterals === c.id ? null : c.id)}
                          className="px-3 py-1.5 bg-violet-50 text-violet-700 rounded-lg text-xs font-medium hover:bg-violet-100 dark:bg-violet-950/50 dark:text-violet-300 dark:hover:bg-violet-900/40 transition"
                        >
                          {viewCollaterals === c.id ? "Hide Collaterals" : "View Collaterals"}
                        </button>
                      </>
                    )}
                    {canEdit && (
                      <>
                        <button onClick={() => openEdit(c)} className="px-2 py-1 text-xs text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded">Edit</button>
                        <button onClick={() => handleDelete(c.id)} className="px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded">Delete</button>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
                  {(c.platforms ?? []).length > 0 && (
                    <span>Platforms: {(c.platforms ?? []).map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(", ")}</span>
                  )}
                  {c.startDate && <span>From {new Date(c.startDate).toLocaleDateString()}</span>}
                  {c.endDate && <span>to {new Date(c.endDate).toLocaleDateString()}</span>}
                  {c.budget != null && <span>Budget: ${c.budget}</span>}
                  {c.frequency && <span>Freq: {c.frequency.replace(/_/g, " ")}</span>}
                </div>
                {c.description && <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">{c.description}</p>}
              </div>

              {viewPlan === c.id && c.generatedContent && (
                <PlanView plan={c.generatedContent} />
              )}
              {viewCollaterals === c.id && (
                <CampaignCollateralsGallery
                  clientId={clientId}
                  campaignId={c.id}
                  campaignName={c.name}
                  apiFetch={apiFetch}
                />
              )}
            </div>
          ))}
        </div>
      )}
      {dialog}
    </div>
  );
}

interface CollateralItem {
  id: string;
  title: string;
  caption: string;
  platform: string;
  imageUrl: string | null;
  videoUrl: string | null;
  scheduledFor: string | null;
  status?: string;
}

function CampaignCollateralsGallery({
  clientId,
  campaignId,
  campaignName,
  apiFetch,
}: {
  clientId: string;
  campaignId: string;
  campaignName: string;
  apiFetch: ReturnType<typeof useDashboardFetch>;
}) {
  const [items, setItems] = useState<CollateralItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const q = new URLSearchParams({
      campaignRequirementId: campaignId,
      limit: "100",
    });
    apiFetch(`/api/clients/${clientId}/content?${q}`)
      .then(async (r) => {
        if (!r.ok) {
          setItems([]);
          return;
        }
        const data = await r.json();
        const list = Array.isArray(data) ? data : (data.items ?? []);
        setItems(list);
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [apiFetch, clientId, campaignId]);

  if (loading) {
    return (
      <div className="border-t border-slate-100 dark:border-slate-800 p-5 text-sm text-slate-500">
        Loading collaterals…
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="border-t border-slate-100 dark:border-slate-800 p-5">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          No content items linked to <strong>{campaignName}</strong> yet.
          {campaignName ? " Activate the campaign to create scheduled posts, then add images in the Content Calendar." : ""}
        </p>
      </div>
    );
  }

  return (
    <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 p-5">
      <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mb-3">
        Collaterals — {items.length} post{items.length !== 1 ? "s" : ""}
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {items.map((it) => {
          const thumb = it.imageUrl;
          const st = (it.status ?? "draft").toLowerCase();
          return (
            <div
              key={it.id}
              className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm"
            >
              <button
                type="button"
                className="w-full aspect-square bg-slate-100 dark:bg-slate-800 flex items-center justify-center overflow-hidden"
                onClick={() => thumb && setLightboxUrl(thumb)}
                disabled={!thumb}
              >
                {thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumb} alt="" className="w-full h-full object-cover" />
                ) : it.videoUrl ? (
                  <span className="text-xs text-slate-500">Video</span>
                ) : (
                  <span className="text-xs text-slate-400 px-2 text-center">No image yet</span>
                )}
              </button>
              <div className="p-2 space-y-1">
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-[10px] font-bold uppercase text-slate-500 capitalize">{it.platform}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {st}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate" title={it.title}>
                  {it.title || "Untitled"}
                </p>
                {it.scheduledFor && (
                  <p className="text-[10px] text-slate-500">
                    {new Date(it.scheduledFor).toLocaleString()}
                  </p>
                )}
                <p className="text-[10px] text-slate-600 dark:text-slate-400 line-clamp-2">{it.caption}</p>
              </div>
            </div>
          );
        })}
      </div>
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setLightboxUrl(null)}
          role="presentation"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxUrl}
            alt="Preview"
            className="max-w-full max-h-[90vh] rounded-lg shadow-xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}

function PlanView({ plan }: { plan: GeneratedPlan }) {
  const [expanded, setExpanded] = useState(true);

  return (
    <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 p-5">
      {plan.theme && <p className="text-sm font-medium text-indigo-700 dark:text-indigo-300 mb-1">Theme: {plan.theme}</p>}
      {plan.summary && <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">{plan.summary}</p>}

      <button onClick={() => setExpanded(!expanded)} className="text-xs font-medium text-indigo-600 dark:text-indigo-400 mb-3 hover:underline">
        {expanded ? "Collapse" : "Expand"} content plan ({plan.posts?.length ?? 0} posts)
      </button>

      {expanded && plan.posts && (
        <div className="space-y-3">
          {plan.posts.map((post, i) => (
            <div key={i} className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-bold text-slate-400 dark:text-slate-500">Day {post.day}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">{post.date}</span>
                <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 capitalize">{post.platform}</span>
                <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">{post.contentType?.replace(/_/g, " ")}</span>
                {post.bestTime && <span className="text-xs text-slate-400 dark:text-slate-500 ml-auto">{post.bestTime}</span>}
              </div>
              <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap mb-2">{post.caption}</p>
              {post.visualDescription && <p className="text-xs text-slate-500 dark:text-slate-400 italic mb-1">Visual: {post.visualDescription}</p>}
              {post.hashtags?.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {post.hashtags.map((h, j) => (
                    <span key={j} className="text-xs text-indigo-600">#{h.replace(/^#/, "")}</span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {plan.tips && plan.tips.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Tips</p>
          <ul className="space-y-1">
            {plan.tips.map((tip, i) => (
              <li key={i} className="text-xs text-slate-600 dark:text-slate-400 flex items-start gap-1.5">
                <span className="text-emerald-500 mt-0.5">•</span> {tip}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
