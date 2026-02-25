"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { MediaPicker } from "@/components/cms/MediaPicker";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

const ASSET_TYPES = ["brand_guidelines", "logo", "imagery", "other"];

interface Asset {
  id: string;
  type: string;
  name: string | null;
  url: string | null;
  notes: string | null;
}

export default function BrandAssetsPage() {
  const apiFetch = useDashboardFetch();
  const params = useParams();
  const clientId = params.clientId as string;
  const [list, setList] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState("");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [adding, setAdding] = useState(false);

  const fetchList = () => {
    apiFetch(`/api/portal/clients/${clientId}/brand-assets`)
      .then((r) => r.json())
      .then(setList)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchList();
  }, [clientId]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!type.trim()) return;
    setAdding(true);
    try {
      await apiFetch(`/api/portal/clients/${clientId}/brand-assets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: type.trim(),
          name: name.trim() || null,
          url: url.trim() || null,
          notes: notes.trim() || null,
        }),
      });
      setType("");
      setName("");
      setUrl("");
      setNotes("");
      fetchList();
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/portal/clients/${clientId}/brand-assets/${id}`, { method: "DELETE" });
    fetchList();
  };

  if (loading) {
    return <div className="text-gray-500">Loading…</div>;
  }

  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">Brand Vault</h2>
      <p className="text-gray-600 mb-6">Add links to your brand guidelines, logos, or other assets. Only type is required.</p>

      <form onSubmit={handleAdd} className="mb-8 p-4 bg-white rounded-lg border border-gray-200 space-y-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Type *</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            required
          >
            <option value="">Select type</option>
            {ASSET_TYPES.map((t) => (
              <option key={t} value={t}>{t.replace("_", " ")}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Name <span className="text-gray-400">(optional)</span></label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            placeholder="e.g. Primary logo"
          />
        </div>
        <div>
          <MediaPicker
            clientId={clientId}
            value={url}
            onChange={setUrl}
            accept="all"
            label="URL (optional)"
            placeholder="Select from library or paste link (Drive, Figma, etc.)"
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
          {adding ? "Adding…" : "Add asset"}
        </button>
      </form>

      <ul className="space-y-3">
        {list.map((item) => (
          <li key={item.id} className="p-4 bg-white rounded-lg border border-gray-200 flex justify-between items-start">
            <div>
              <p className="font-medium text-gray-900">{item.type.replace("_", " ")}</p>
              {item.name && <p className="text-sm text-gray-600">{item.name}</p>}
              {item.url && (
                <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline">
                  {item.url}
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
        <p className="text-gray-500">No brand assets added yet.</p>
      )}
    </div>
  );
}
