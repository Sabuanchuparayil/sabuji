"use client";

import { useEffect, useState, useRef } from "react";
import { useDashboardFetch } from "../DashboardTokenProvider";
import Link from "next/link";
import { SafeImg } from "@/components/ui/SafeImg";
import { useConfirm } from "@/hooks/use-confirm";

interface Client {
  id: string;
  businessName: string;
}

interface Creative {
  id: string;
  name: string | null;
  type: string;
  url: string | null;
  createdAt: string;
  clientId?: string;
}

export default function LibraryPage() {
  const { requestConfirm, dialog } = useConfirm();
  const apiFetch = useDashboardFetch();
  const [clients, setClients] = useState<Client[]>([]);
  const [selectedClient, setSelectedClient] = useState<string>("");
  const [items, setItems] = useState<Creative[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [filter, setFilter] = useState<"all" | "image" | "video">("all");
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    apiFetch("/api/clients")
      .then((r) => r.json())
      .then((data) => {
        const list: Client[] = Array.isArray(data) ? data : data?.items ?? [];
        setClients(list);
        if (list.length > 0 && !selectedClient) {
          setSelectedClient(list[0].id);
        }
      })
      .catch(() => setClients([]))
      .finally(() => setLoading(false));
  }, [apiFetch]);

  useEffect(() => {
    if (!selectedClient) return;
    setLoadingMedia(true);
    apiFetch(`/api/clients/${selectedClient}/creatives`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setItems(data);
        else if (data && Array.isArray(data.items)) setItems(data.items);
        else setItems([]);
      })
      .catch(() => setItems([]))
      .finally(() => setLoadingMedia(false));
  }, [selectedClient, apiFetch]);

  const filtered = items.filter((c) => {
    if (filter === "image") return c.type === "image";
    if (filter === "video") return c.type === "video";
    return true;
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !selectedClient) return;
    const category = file.type.startsWith("video/") ? "video" : "image";
    setUploading(true);
    setUploadError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", category);
      formData.append("name", file.name);
      const res = await apiFetch(`/api/clients/${selectedClient}/upload`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setUploadError(typeof data.error === "string" ? data.error : "Upload failed");
        return;
      }
      apiFetch(`/api/clients/${selectedClient}/creatives`)
        .then((r) => r.json())
        .then((data) => {
          if (Array.isArray(data)) setItems(data);
          else if (data && Array.isArray(data.items)) setItems(data.items);
          else setItems([]);
        })
        .catch(() => {});
    } catch {
      setUploadError("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (creativeId: string) => {
    if (!selectedClient || deletingId) return;
    const ok = await requestConfirm({
      title: "Delete media file",
      description: "Delete this media file? This cannot be undone.",
      confirmLabel: "Delete",
      confirmVariant: "destructive",
    });
    if (!ok) return;
    setDeletingId(creativeId);
    try {
      const res = await apiFetch(`/api/clients/${selectedClient}/creatives/${creativeId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setUploadError(typeof data.error === "string" ? data.error : "Delete failed");
        return;
      }
      setItems((prev) => prev.filter((item) => item.id !== creativeId));
    } catch {
      setUploadError("Delete failed");
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <>
        {dialog}
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 dark:bg-slate-700 rounded w-48" />
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="aspect-square bg-gray-200 dark:bg-slate-700 rounded-xl" />
            ))}
          </div>
        </div>
      </div>
      </>
    );
  }

  if (clients.length === 0) {
    return (
      <>
        {dialog}
      <div className="p-6 max-w-lg">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-slate-100 mb-4">Media Library</h1>
        <p className="text-gray-600 dark:text-slate-400 mb-4">No brands found. Create a brand first to start uploading media.</p>
        <Link href="/dashboard/clients/new" className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium">
          Create brand
        </Link>
      </div>
      </>
    );
  }

  return (
    <>
      {dialog}
    <div className="p-6 max-w-7xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-slate-100">Media Library</h1>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">Upload and manage images & videos for your brands</p>
        </div>
        <div className="flex items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            accept="image/*,video/*"
            onChange={handleUpload}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading || !selectedClient}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium disabled:opacity-50 flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            {uploading ? "Uploading..." : "Upload"}
          </button>
        </div>
      </div>

      {uploadError && (
        <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg text-red-700 dark:text-red-300 text-sm">{uploadError}</div>
      )}

      <div className="flex flex-wrap items-center gap-3 mb-6">
        <select
          value={selectedClient}
          onChange={(e) => setSelectedClient(e.target.value)}
          className="px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500"
        >
          {clients.map((c) => (
            <option key={c.id} value={c.id}>{c.businessName}</option>
          ))}
        </select>

        <div className="flex rounded-lg border border-gray-300 dark:border-slate-600 overflow-hidden">
          {(["all", "image", "video"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 text-sm font-medium capitalize ${
                filter === f
                  ? "bg-indigo-600 text-white"
                  : "bg-white dark:bg-slate-800 text-gray-600 dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-slate-700"
              }`}
            >
              {f === "all" ? "All" : f === "image" ? "Images" : "Videos"}
            </button>
          ))}
        </div>

        <span className="text-sm text-gray-500 dark:text-slate-400 ml-auto">
          {filtered.length} {filtered.length === 1 ? "item" : "items"}
        </span>
      </div>

      {loadingMedia ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-square bg-gray-200 dark:bg-slate-700 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-500 dark:text-slate-400">
          <svg className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <p className="text-lg font-medium dark:text-slate-200">No media yet</p>
          <p className="text-sm mt-1 dark:text-slate-500">Upload images or videos using the button above</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {filtered.map((c) => (
            <div
              key={c.id}
              className="group relative aspect-square rounded-xl border-2 border-gray-200 dark:border-slate-700 overflow-hidden bg-gray-100 dark:bg-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 hover:shadow-md transition-all"
            >
              {c.type === "image" && c.url ? (
                <SafeImg
                  src={c.url}
                  alt={c.name || ""}
                  className="w-full h-full object-cover"
                />
              ) : c.type === "video" && c.url ? (
                <video
                  src={c.url}
                  className="w-full h-full object-cover"
                  muted
                  onMouseOver={(e) => (e.target as HTMLVideoElement).play().catch(() => {})}
                  onMouseOut={(e) => { const v = e.target as HTMLVideoElement; v.pause(); v.currentTime = 0; }}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-gray-400 dark:text-slate-500">
                  <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <p className="text-white text-xs font-medium truncate">{c.name || "Untitled"}</p>
                <p className="text-white/70 text-[10px]">{c.type}</p>
              </div>
              {c.url && (
                <a
                  href={c.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="absolute top-2 right-2 p-1 bg-white/90 dark:bg-slate-900/90 rounded-md opacity-0 group-hover:opacity-100 transition-opacity hover:bg-white dark:hover:bg-slate-800"
                  title="Open in new tab"
                >
                  <svg className="w-3.5 h-3.5 text-gray-600 dark:text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </a>
              )}
              <button
                type="button"
                onClick={() => handleDelete(c.id)}
                disabled={deletingId === c.id}
                className="absolute top-2 left-2 px-2 py-1 text-[10px] font-medium rounded-md bg-red-600/90 text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-700 disabled:opacity-70"
                title="Delete file"
              >
                {deletingId === c.id ? "Deleting..." : "Delete"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
    </>
  );
}
