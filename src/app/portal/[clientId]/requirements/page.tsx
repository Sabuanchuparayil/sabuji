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

  useEffect(() => {
    apiFetch(`/api/portal/clients/${clientId}/requirements`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.requirementsText) setRequirementsText(data.requirementsText);
        if (data?.timeline) setTimeline(data.timeline);
        if (Array.isArray(data?.preferredChannels)) setPreferredChannels(data.preferredChannels.join(", "));
        if (data?.additionalNotes) setAdditionalNotes(data.additionalNotes);
      })
      .catch((err) => {
        console.error("Failed to load requirements:", err);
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
    } catch (err) {
      console.error("Requirements save error:", err);
      setError("Failed to save requirements. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="text-gray-500">Loading…</div>;
  }

  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">Project Brief</h2>
      <p className="text-gray-600 mb-6">Share your goals and preferences. All fields are optional.</p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Requirements / goals <span className="text-gray-400">(optional)</span>
          </label>
          <textarea
            value={requirementsText}
            onChange={(e) => setRequirementsText(e.target.value)}
            rows={5}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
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
        {error && <p className="text-sm text-red-600" role="alert" aria-live="polite">{error}</p>}
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save"}
        </button>
      </form>
    </div>
  );
}
