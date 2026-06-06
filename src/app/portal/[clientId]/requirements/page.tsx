"use client";

import { useParams, useRouter } from "next/navigation";
import { messageFromApi } from "@/lib/errors";
import { useEffect, useState } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

export default function RequirementsPage() {
  const apiFetch = useDashboardFetch();
  const params = useParams();
  const router = useRouter();
  const clientId = params.clientId as string;
  const [requirementsText, setRequirementsText] = useState("");
  const [timeline, setTimeline] = useState("");
  const [preferredChannels, setPreferredChannels] = useState("");
  const [additionalNotes, setAdditionalNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setLoadError(null);
    apiFetch(`/api/portal/clients/${clientId}/requirements`)
      .then(async (r) => {
        if (!r.ok) {
          const data = await r.json().catch(() => ({}));
          throw new Error(messageFromApi(r.status, data?.error));
        }
        return r.json();
      })
      .then((data) => {
        if (data?.requirementsText) setRequirementsText(data.requirementsText);
        if (data?.timeline) setTimeline(data.timeline);
        if (Array.isArray(data?.preferredChannels)) setPreferredChannels(data.preferredChannels.join(", "));
        if (data?.additionalNotes) setAdditionalNotes(data.additionalNotes);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : "Failed to load requirements.");
      })
      .finally(() => setLoading(false));
  }, [clientId, apiFetch]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const channels = preferredChannels.split(",").map((s) => s.trim()).filter(Boolean);
      const res = await apiFetch(`/api/portal/clients/${clientId}/requirements`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requirementsText: requirementsText || null,
          timeline: timeline || null,
          preferredChannels: channels,
          additionalNotes: additionalNotes || null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(messageFromApi(res.status, data?.error));
        return;
      }
      router.refresh();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      console.error("Requirements save error:", err);
      setError("Failed to save requirements. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="text-slate-500 dark:text-slate-400">Loading…</div>;
  }

  if (loadError) {
    return (
      <div className="max-w-2xl rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-100" role="alert">
        {loadError}
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">Project Brief</h2>
      <p className="text-slate-600 dark:text-slate-400 mb-6">Share your goals and preferences. All fields are optional.</p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Requirements / goals <span className="text-slate-400">(optional)</span>
          </label>
          <textarea
            value={requirementsText}
            onChange={(e) => setRequirementsText(e.target.value)}
            rows={5}
            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500"
            placeholder="What do you want to achieve with your digital presence?"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Timeline <span className="text-gray-400">(optional)</span>
          </label>
          <input
            type="text"
            value={timeline}
            onChange={(e) => setTimeline(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            placeholder="e.g. Q2 launch, 3-month campaign"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Preferred channels <span className="text-gray-400">(optional)</span>
          </label>
          <input
            type="text"
            value={preferredChannels}
            onChange={(e) => setPreferredChannels(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            placeholder="e.g. Instagram, LinkedIn, TikTok"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Additional notes <span className="text-gray-400">(optional)</span>
          </label>
          <textarea
            value={additionalNotes}
            onChange={(e) => setAdditionalNotes(e.target.value)}
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            placeholder="Anything else we should know?"
          />
        </div>
        {saved ? (
          <p className="text-sm text-emerald-700 dark:text-emerald-300" role="status" aria-live="polite">
            Requirements saved.
          </p>
        ) : null}
        {error && <p className="text-sm text-red-600 dark:text-red-400" role="alert" aria-live="polite">{error}</p>}
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save"}
        </button>
      </form>
    </div>
  );
}
