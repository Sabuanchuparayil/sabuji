"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { messageFromApi, toastApiError } from "@/lib/errors";

const ASSET_TYPES = ["brand_guidelines", "logo", "imagery", "other"];

function isLikelyImageUrl(url: string | null | undefined): boolean {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  const u = url.split("?")[0].toLowerCase();
  return /\.(png|jpe?g|gif|webp|svg|ico|bmp)(\s|$)/i.test(u) || u.includes("/img/") || u.includes("/image/");
}

interface Asset {
  id: string;
  type: string;
  name: string | null;
  url: string | null;
  notes: string | null;
}

export function BrandAssetsTab({ clientId, canEdit = true }: { clientId: string; canEdit?: boolean }) {
  const apiFetch = useDashboardFetch();
  const [list, setList] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState("");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [adding, setAdding] = useState(false);

  const fetchList = () => {
    apiFetch(`/api/clients/${clientId}/brand-assets`)
      .then(async (r) => {
        if (!r.ok) { toastApiError(r.status, (await r.json().catch(() => ({}))).error); return []; }
        return r.json();
      })
      .then((data) => setList(Array.isArray(data) ? data : []))
      .catch(() => { toast.error('Network error loading brand assets'); setList([]); })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchList();
  }, [clientId, apiFetch]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!type.trim()) return;
    setAdding(true);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/brand-assets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: type.trim(),
          name: name.trim() || null,
          url: url.trim() || null,
          notes: notes.trim() || null,
        }),
      });
      if (res.ok) {
        setType("");
        setName("");
        setUrl("");
        setNotes("");
        fetchList();
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(messageFromApi(res.status, data?.error));
      }
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await apiFetch(`/api/clients/${clientId}/brand-assets/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        fetchList();
      } else {
        const data = await res.json().catch(() => ({}));
        toastApiError(res.status, data?.error);
      }
    } catch {
      toast.error("Network error while deleting asset");
    }
  };

  if (loading) return <div className="text-gray-500">Loading…</div>;

  return (
    <div className="bg-white rounded-lg shadow p-6 max-w-2xl">
      <h2 className="text-lg font-semibold text-gray-900 mb-2">Brand assets</h2>
      <p className="text-gray-600 mb-6">
        Store logos, guidelines, and imagery for this brand. Brands can also add assets from their portal. Use URLs (e.g. Google Drive, Figma) until file upload is enabled.
      </p>

      {canEdit && (
      <form onSubmit={handleAdd} className="mb-8 p-4 bg-gray-50 rounded-lg border border-gray-200 space-y-3">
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
          <label className="block text-sm font-medium text-gray-700 mb-1">Name (optional)</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            placeholder="e.g. Primary logo"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">URL (optional)</label>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            placeholder="https://..."
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Notes (optional)</label>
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
      )}

      <h3 className="font-medium text-gray-900 mb-2">Assets</h3>
      <ul className="space-y-3">
        {list.filter((item): item is NonNullable<typeof item> => item != null).map((item) => (
          <li key={item.id} className="p-4 bg-white rounded-lg border border-gray-200 flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">
            <div className="flex gap-4 min-w-0 flex-1">
              {item.url && isLikelyImageUrl(item.url) ? (
                <a href={item.url} target="_blank" rel="noopener noreferrer" className="shrink-0 block">
                  <img
                    src={item.url}
                    alt={item.name || item.type || "Asset preview"}
                    className="h-20 w-20 rounded-lg border border-gray-200 object-contain bg-gray-50"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                </a>
              ) : null}
              <div className="min-w-0">
                <p className="font-medium text-gray-900">{item?.type?.replace("_", " ") ?? ""}</p>
                {item?.name && <p className="text-sm text-gray-600">{item.name}</p>}
                {item.url && (
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline break-all">
                    {item.url}
                  </a>
                )}
                {item.notes && <p className="text-sm text-gray-500 mt-1">{item.notes}</p>}
              </div>
            </div>
            {canEdit && (
            <button
              type="button"
              onClick={() => handleDelete(item.id)}
              className="text-sm text-red-600 hover:underline shrink-0 self-start"
            >
              Remove
            </button>
            )}
          </li>
        ))}
      </ul>
      {list.length === 0 && <p className="text-gray-500">No brand assets yet.</p>}
    </div>
  );
}
