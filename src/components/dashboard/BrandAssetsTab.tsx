"use client";

import { useState, useRef, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { notify } from "@/lib/notify";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { messageFromApi, toastApiError } from "@/lib/errors";
import { queryKeys } from "@/lib/query-client";
import { EmptyState } from "@/components/ui/EmptyState";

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
  status?: string | null;
  isDefaultCreative?: boolean | null;
}

function typeLabel(type: string | undefined): string {
  if (!type) return "";
  return ASSET_TYPES.find((t) => t.value === type)?.label ?? type.replace(/_/g, " ");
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

  const {
    data: list = [],
    isLoading: loading,
    error: listErr,
    refetch: refetchAssets,
  } = useQuery<Asset[]>({
    queryKey: queryKeys.brandAssets(clientId),
    queryFn: async () => {
      const r = await apiFetch(`/api/clients/${clientId}/brand-assets?status=all`);
      const dataUnknown: unknown = await r.json().catch(() => []);
      if (!r.ok) {
        const errMsg =
          typeof (dataUnknown as { error?: string })?.error === "string"
            ? (dataUnknown as { error: string }).error
            : `Could not load brand assets (${r.status})`;
        throw new Error(errMsg);
      }
      const data = dataUnknown;
      return Array.isArray(data) ? data : [];
    },
  });

  const pendingList = list.filter((i) => i && i.status === "pending_review");
  const approvedList = list.filter((i) => i && i.status === "approved");
  const otherList = list.filter((i) => i && i.status === "rejected");

  const fetchList = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.brandAssets(clientId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.brandAssetDefaults(clientId) });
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

    if (inputMode === "file") {
      if (!selectedFile) {
        notify.error("Choose a file to upload, or switch to “Paste URL”.");
        return;
      }
    } else {
      const u = url.trim();
      if (!u) {
        notify.error("Enter a valid URL for this asset.");
        return;
      }
      if (!/^https?:\/\//i.test(u)) {
        notify.error("URL must start with http:// or https://");
        return;
      }
    }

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
          status: "approved",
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

  const patchAsset = async (id: string, body: Record<string, unknown>, okMsg?: string) => {
    const res = await apiFetch(`/api/clients/${clientId}/brand-assets/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      if (okMsg) notify.success(okMsg);
      fetchList();
      return true;
    }
    const data = await res.json().catch(() => ({}));
    notify.error(messageFromApi(res.status, data?.error));
    return false;
  };

  const handleApprovePending = (id: string) => void patchAsset(id, { status: "approved" }, "Approved for Brand Vault");

  const toggleDefaultCreative = (item: Asset) => {
    void patchAsset(
      item.id,
      { isDefaultCreative: !item.isDefaultCreative },
      !item.isDefaultCreative ? "Marked as default for creatives" : "Removed default creative flag",
    );
  };

  const renderAssetCard = (item: Asset, opts: { pending?: boolean; rejected?: boolean }) => (
    <li
      key={item.id}
      className="p-4 bg-white dark:bg-slate-900 rounded-lg border border-gray-200 dark:border-slate-700 flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3"
    >
      <div className="flex gap-4 min-w-0 flex-1">
        {item.url && isLikelyImageUrl(item.url) ? (
          <a href={item.url} target="_blank" rel="noopener noreferrer" className="shrink-0 block">
            <img
              src={item.url}
              alt={item.name || item.type || "Asset preview"}
              className="h-20 w-20 rounded-lg border border-gray-200 dark:border-slate-700 object-contain bg-gray-50 dark:bg-slate-800"
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
          </a>
        ) : null}
        <div className="min-w-0">
          <p className="font-medium text-gray-900 dark:text-white">{typeLabel(item.type)}</p>
          {item.name && <p className="text-sm text-gray-600 dark:text-slate-400">{item.name}</p>}
          {item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline break-all"
            >
              {item.fileKey ? item.name || "Uploaded file" : item.url.length > 60 ? item.url.slice(0, 60) + "…" : item.url}
            </a>
          )}
          {item.notes && <p className="text-sm text-gray-500 dark:text-slate-500 mt-1">{item.notes}</p>}
          {opts.pending && (
            <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">Found from website scan — approve to keep in your vault or dismiss.</p>
          )}
          {!opts.pending && item.isDefaultCreative && (
            <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">Default creative: suggested when creating content / AI images.</p>
          )}
        </div>
      </div>
      {canEdit && (
        <div className="flex flex-col gap-2 shrink-0 self-start sm:items-end">
          {opts.pending ? (
            <>
              <button
                type="button"
                onClick={() => handleApprovePending(item.id)}
                className="text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                Approve
              </button>
              <button
                type="button"
                onClick={() => void patchAsset(item.id, { status: "rejected" }, "Dismissed")}
                className="text-sm text-gray-600 dark:text-slate-400 hover:underline"
              >
                Dismiss
              </button>
            </>
          ) : opts.rejected ? (
            <>
              <button
                type="button"
                onClick={() => void patchAsset(item.id, { status: "approved" }, "Restored to vault")}
                className="text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                Restore
              </button>
              <button type="button" onClick={() => handleDelete(item.id)} className="text-sm text-red-600 dark:text-red-400 hover:underline">
                Delete permanently
              </button>
            </>
          ) : (
            <>
              <label className="flex items-center gap-2 text-xs text-gray-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(item.isDefaultCreative)}
                  onChange={() => toggleDefaultCreative(item)}
                  className="rounded border-gray-300 dark:border-slate-600 text-indigo-600"
                />
                Use as default creative
              </label>
              <button type="button" onClick={() => handleDelete(item.id)} className="text-sm text-red-600 dark:text-red-400 hover:underline">
                Remove
              </button>
            </>
          )}
        </div>
      )}
    </li>
  );

  if (loading) return <div className="text-gray-500 dark:text-slate-400">Loading…</div>;

  const listErrorMsg = listErr instanceof Error ? listErr.message : null;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-lg shadow p-6 max-w-2xl">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Brand assets</h2>
      <p className="text-gray-600 dark:text-slate-400 mb-2">
        Store logos, collateral, and guidelines for this brand. Upload files or paste URLs below — nothing is saved until you submit. Website scans may suggest images
        for review; those stay <strong className="font-medium text-gray-800 dark:text-slate-200">pending</strong> until you approve them.
      </p>
      <p className="text-sm text-gray-500 dark:text-slate-500 mb-6">Brands can also add assets from their portal.</p>

      {listErrorMsg && (
        <div className="mb-4 p-4 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200 text-sm">
          <p className="font-medium">Could not load vault</p>
          <p className="mt-1 opacity-90">{listErrorMsg}</p>
          <button
            type="button"
            onClick={() => void refetchAssets()}
            className="mt-2 text-sm font-semibold text-red-700 dark:text-red-300 underline"
          >
            Retry
          </button>
        </div>
      )}

      {canEdit && pendingList.length > 0 && (
        <div className="mb-6 p-4 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30">
          <h3 className="font-semibold text-amber-900 dark:text-amber-200 mb-2">Pending review ({pendingList.length})</h3>
          <p className="text-xs text-amber-800/90 dark:text-amber-200/90 mb-3">Approve items you want in the vault, or dismiss the rest.</p>
          <ul className="space-y-3">{pendingList.filter(Boolean).map((item) => renderAssetCard(item, { pending: true }))}</ul>
        </div>
      )}

      {canEdit && (
        <form id="brand-asset-upload-form" onSubmit={handleAdd} className="mb-8 p-4 bg-gray-50 dark:bg-slate-800/50 rounded-lg border border-gray-200 dark:border-slate-700 space-y-3">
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
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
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

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setInputMode("file");
                setUrl("");
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                inputMode === "file"
                  ? "bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300"
                  : "bg-gray-100 dark:bg-slate-700 text-gray-600 dark:text-slate-300 hover:bg-gray-200 dark:hover:bg-slate-600"
              }`}
            >
              Upload collateral
            </button>
            <button
              type="button"
              onClick={() => {
                setInputMode("url");
                setSelectedFile(null);
                if (fileInputRef.current) fileInputRef.current.value = "";
              }}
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
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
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
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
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
                    Drop collateral here or <span className="text-indigo-600 dark:text-indigo-400 font-medium">browse</span>
                  </p>
                  <p className="text-xs text-gray-400 dark:text-slate-500">Images, videos, PDFs, documents &middot; max 100 MB</p>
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

      <h3 className="font-medium text-gray-900 dark:text-white mb-2">Vault</h3>
      <ul className="space-y-3">{approvedList.filter(Boolean).map((item) => renderAssetCard(item, {}))}</ul>
      {otherList.length > 0 && (
        <>
          <h3 className="font-medium text-gray-700 dark:text-slate-300 mt-6 mb-2 text-sm">Dismissed</h3>
          <ul className="space-y-3 opacity-80">{otherList.filter(Boolean).map((item) => renderAssetCard(item, { rejected: true }))}</ul>
        </>
      )}
      {list.length === 0 && (
        <EmptyState
          embedded
          title="No brand assets yet"
          description={
            canEdit
              ? "Upload logos, images, and brand collateral using the form above."
              : "Approved logos and collateral will appear here once added."
          }
          icon={
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          }
          action={
            canEdit
              ? {
                  label: "Upload asset",
                  onClick: () => document.getElementById("brand-asset-upload-form")?.scrollIntoView({ behavior: "smooth", block: "start" }),
                }
              : undefined
          }
        />
      )}
    </div>
  );
}
