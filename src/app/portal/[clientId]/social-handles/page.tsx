"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

const PLATFORMS = ["Instagram", "Facebook", "TikTok", "Twitter", "LinkedIn", "YouTube", "Other"];

interface Handle {
  id: string;
  platform: string;
  handle: string | null;
  profileUrl: string | null;
  notes: string | null;
}

export default function SocialHandlesPage() {
  const apiFetch = useDashboardFetch();
  const params = useParams();
  const clientId = params.clientId as string;
  const [list, setList] = useState<Handle[]>([]);
  const [loading, setLoading] = useState(true);
  const [platform, setPlatform] = useState("");
  const [handle, setHandle] = useState("");
  const [profileUrl, setProfileUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [adding, setAdding] = useState(false);

  const fetchList = () => {
    apiFetch(`/api/portal/clients/${clientId}/social-handles`)
      .then((r) => r.json())
      .then(setList)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchList();
  }, [clientId]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!platform.trim()) return;
    setAdding(true);
    try {
      await apiFetch(`/api/portal/clients/${clientId}/social-handles`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform: platform.trim(),
          handle: handle.trim() || null,
          profileUrl: profileUrl.trim() || null,
          notes: notes.trim() || null,
        }),
      });
      setPlatform("");
      setHandle("");
      setProfileUrl("");
      setNotes("");
      fetchList();
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/portal/clients/${clientId}/social-handles/${id}`, { method: "DELETE" });
    fetchList();
  };

  if (loading) {
    return <div className="text-gray-500">Loading…</div>;
  }

  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">Connected Channels</h2>
      <p className="text-gray-600 mb-6">Add your social media and digital accounts. All fields except platform are optional.</p>

      <form onSubmit={handleAdd} className="mb-8 p-4 bg-white rounded-lg border border-gray-200 space-y-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Platform *</label>
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            required
          >
            <option value="">Select platform</option>
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Handle <span className="text-gray-400">(optional)</span></label>
          <input
            type="text"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            placeholder="@username"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Profile URL <span className="text-gray-400">(optional)</span></label>
          <input
            type="url"
            value={profileUrl}
            onChange={(e) => setProfileUrl(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            placeholder="https://..."
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Notes <span className="text-gray-400">(optional)</span></label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <button type="submit" disabled={adding} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
          {adding ? "Adding…" : "Add handle"}
        </button>
      </form>

      <ul className="space-y-3">
        {list.map((item) => (
          <li key={item.id} className="p-4 bg-white rounded-lg border border-gray-200 flex justify-between items-start">
            <div>
              <p className="font-medium text-gray-900">{item.platform}</p>
              {item.handle && <p className="text-sm text-gray-600">{item.handle}</p>}
              {item.profileUrl && (
                <a href={item.profileUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline">
                  {item.profileUrl}
                </a>
              )}
              {item.notes && <p className="text-sm text-gray-500 mt-1">{item.notes}</p>}
            </div>
            <button
              type="button"
              onClick={() => handleDelete(item.id)}
              className="text-sm text-red-600 hover:underline"
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      {list.length === 0 && (
        <p className="text-gray-500">No social handles added yet.</p>
      )}
    </div>
  );
}
