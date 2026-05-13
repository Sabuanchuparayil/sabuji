"use client";

import { useState, useRef, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { notify } from "@/lib/notify";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { messageFromApi, toastApiError } from "@/lib/errors";
import { queryKeys } from "@/lib/query-client";

const ASSET_TYPES = [
  { value: "logo", label: "Logo" },
  { value: "image", label: "Image" },
  { value: "video", label: "Video" },
  { value: "document", label: "Document" },
  { value: "mood_board", label: "Mood board" },
  { value: "typography_sample", label: "Typography sample" },
  { value: "style_reference", label: "Style reference" },
  { value: "color_palette_export", label: "Color palette" },
] as const;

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
  fileKey: string | null;
  notes: string | null;
}

export function BrandAssetsTab({ clientId, canEdit = true }: { clientId: string; canEdit?: boolean }) {
  const apiFetch = useDashboardFetch();
  const queryClient = useQueryClient();
  const [type, setType] = useState("");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [adding, setAdding] = useState(false);
  const [inputMode, setInputMode] = useState<"url" | "file">("file");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: list = [], isLoading: loading } = useQuery<Asset[]>({
    queryKey: queryKeys.brandAssets(clientId),
    queryFn: async () => {
      const r = await apiFetch(`/api/clients/${clientId}/brand-assets`);
      if (!r.ok) {
        toastApiError(r.status, (await r.json().catch(() => ({}))).error);
        return [];
      }
      const data = await r.json();
      return Array.isArray(data) ? data : [];
    },
  });

  const fetchList = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.brandAssets(clientId) });
  }, [queryClient, clientId]);

  const resetForm = () => {
    setType("");
    setName("");
    setUrl("");
    setNotes("");
    setSelectedFile(null);
    setUploadProgress(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFileSelect = (file: File | null) => {
    if (!file) return;
    setSelectedFile(file);
    if (!name.trim()) {
      setName(file.name.replace(/\.[^.]+$/, ""));
    }
    if (!type) {
      if (/^image\//.test(file.type)) setType("image");
      else if (/^video\//.test(file.type)) setType("video");
      else if (/pdf|doc|ppt/i.test(file.type)) setType("document");
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileSelect(file);
      setInputMode("file");
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!type.trim()) return;

    if (inputMode === "file" && selectedFile) {
      setAdding(true);
      setUploadProgress("Uploading…");
      try {
        const formData = new FormData();
        formData.append("file", selectedFile);
        formData.append("type", type.trim());
        if (name.trim()) formData.append("name", name.trim());
        if (notes.trim()) formData.append("notes", notes.trim());

        const res = await apiFetch(`/api/clients/${clientId}/brand-assets/upload`, {
          method: "POST",
          body: formData,
        });
        if (res.ok) {
          notify.success("Asset uploaded");
          resetForm();
          fetchList();
        } else {
          const data = await res.json().catch(() => ({}));
          notify.error(messageFromApi(res.status, data?.error));
        }
      } finally {
        setAdding(false);
        setUploadProgress(null);
      }
      return;
    }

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
        resetForm();
        fetchList();
      } else {
        const data = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, data?.error));
      }
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await apiFetch(`/api/clients/${clientId}/brand-assets/${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchList();
      } else {
        const data = await res.json().catch(() => ({}));
        toastApiError(res.status, data?.error);
      }
    } catch {
      notify.error("Network error while deleting asset");
    }
  };

  if (loading) return <div className="text-gray-500 dark:text-slate-400">Loading…</div>;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-lg shadow p-6 max-w-2xl">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Brand assets</h2>
      <p className="text-gray-600 dark:text-slate-400 mb-6">
        Store logos, guidelines, and imagery for this brand. Brands can also add assets from their portal.
      </p>

      {canEdit && (
        <form onSubmit={handleAdd} className="mb-8 p-4 bg-gray-50 dark:bg-slate-800/50 rounded-lg border border-gray-200 dark:border-slate-700 space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Type *</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
              required
            >
              <option value="">Select type</option>
              {ASSET_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Name (optional)</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
              placeholder="e.g. Primary logo"
            />
          </div>

          {/* Upload mode toggle */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setInputMode("file"); setUrl(""); }}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                inputMode === "file"
                  ? "bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300"
                  : "bg-gray-100 dark:bg-slate-700 text-gray-600 dark:text-slate-300 hover:bg-gray-200 dark:hover:bg-slate-600"
              }`}
            >
              Upload file
            </button>
            <button
              type="button"
              onClick={() => { setInputMode("url"); setSelectedFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                inputMode === "url"
                  ? "bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300"
                  : "bg-gray-100 dark:bg-slate-700 text-gray-600 dark:text-slate-300 hover:bg-gray-200 dark:hover:bg-slate-600"
              }`}
            >
              Paste URL
            </button>
          </div>

          {inputMode === "file" ? (
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={`relative border-2 border-dashed rounded-lg p-6 text-center transition-colors cursor-pointer ${
                dragOver
                  ? "border-indigo-400 bg-indigo-50 dark:bg-indigo-950/30"
                  : selectedFile
                    ? "border-green-300 dark:border-green-700 bg-green-50/50 dark:bg-green-950/20"
                    : "border-gray-300 dark:border-slate-600 hover:border-indigo-300 dark:hover:border-indigo-700"
              }`}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*,.pdf,.docx,.pptx,.svg"
                className="hidden"
                onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)}
              />
              {selectedFile ? (
                <div className="space-y-1">
                  <p className="text-sm font-medium text-green-700 dark:text-green-400">{selectedFile.name}</p>
                  <p className="text-xs text-gray-500 dark:text-slate-400">
                    {(selectedFile.size / 1024).toFixed(0)} KB &middot; {selectedFile.type || "unknown type"}
                  </p>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setSelectedFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
                    className="text-xs text-red-600 hover:underline mt-1"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="space-y-1">
                  <svg className="mx-auto h-8 w-8 text-gray-400 dark:text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                  </svg>
                  <p className="text-sm text-gray-600 dark:text-slate-400">
                    Drop a file here or <span className="text-indigo-600 dark:text-indigo-400 font-medium">browse</span>
                  </p>
                  <p className="text-xs text-gray-400 dark:text-slate-500">
                    Images, videos, PDFs, documents &middot; max 100 MB
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">URL</label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                placeholder="https://..."
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Notes (optional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={adding || (!selectedFile && inputMode === "file" && !url.trim())}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors text-sm font-medium"
          >
            {adding ? (uploadProgress ?? "Adding…") : inputMode === "file" && selectedFile ? "Upload & add asset" : "Add asset"}
          </button>
        </form>
      )}

      <h3 className="font-medium text-gray-900 dark:text-white mb-2">Assets</h3>
      <ul className="space-y-3">
        {list.filter((item): item is NonNullable<typeof item> => item != null).map((item) => (
          <li key={item.id} className="p-4 bg-white dark:bg-slate-900 rounded-lg border border-gray-200 dark:border-slate-700 flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">
            <div className="flex gap-4 min-w-0 flex-1">
              {item.url && isLikelyImageUrl(item.url) ? (
                <a href={item.url} target="_blank" rel="noopener noreferrer" className="shrink-0 block">
                  <img
                    src={item.url}
                    alt={item.name || item.type || "Asset preview"}
                    className="h-20 w-20 rounded-lg border border-gray-200 dark:border-slate-700 object-contain bg-gray-50 dark:bg-slate-800"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                  />
                </a>
              ) : null}
              <div className="min-w-0">
                <p className="font-medium text-gray-900 dark:text-white">
                  {ASSET_TYPES.find((t) => t.value === item.type)?.label ?? item.type?.replace(/_/g, " ")}
                </p>
                {item.name && <p className="text-sm text-gray-600 dark:text-slate-400">{item.name}</p>}
                {item.url && (
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline break-all">
                    {item.fileKey ? item.name || "Uploaded file" : item.url.length > 60 ? item.url.slice(0, 60) + "…" : item.url}
                  </a>
                )}
                {item.notes && <p className="text-sm text-gray-500 dark:text-slate-500 mt-1">{item.notes}</p>}
              </div>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() => handleDelete(item.id)}
                className="text-sm text-red-600 dark:text-red-400 hover:underline shrink-0 self-start"
              >
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
      {list.length === 0 && <p className="text-gray-500 dark:text-slate-400">No brand assets yet.</p>}
    </div>
  );
}
