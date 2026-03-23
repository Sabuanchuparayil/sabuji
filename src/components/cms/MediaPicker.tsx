"use client";

import { useEffect, useState, useRef } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

export interface MediaItem {
  id: string;
  name: string | null;
  type: string;
  url: string | null;
  createdAt: string;
}

interface MediaPickerProps {
  clientId: string;
  value: string;
  onChange: (url: string) => void;
  accept?: "image" | "video" | "all";
  label?: string;
  placeholder?: string;
}

export function MediaPicker({
  clientId,
  value,
  onChange,
  accept = "image",
  label = "Image",
  placeholder = "Select from library or paste URL",
}: MediaPickerProps) {
  const apiFetch = useDashboardFetch();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPicker, setShowPicker] = useState(false);
  const [manualUrl, setManualUrl] = useState(value);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    setManualUrl(value);
  }, [value]);

  useEffect(() => {
    apiFetch(`/api/clients/${clientId}/creatives`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setItems(data);
        else if (data && Array.isArray(data.items)) setItems(data.items);
        else setItems([]);
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [clientId, apiFetch]);

  const filtered = items.filter((c) => {
    if (accept === "image") return c.type === "image";
    if (accept === "video") return c.type === "video";
    return true;
  });

  const handleSelect = (url: string) => {
    onChange(url);
    setManualUrl(url);
    setShowPicker(false);
  };

  const handleManualChange = (v: string) => {
    setManualUrl(v);
    onChange(v.trim() || "");
  };

  const refreshLibrary = () => {
    apiFetch(`/api/clients/${clientId}/creatives`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setItems(data);
        else if (data && Array.isArray(data.items)) setItems(data.items);
        else setItems([]);
      })
      .catch(() => {});
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const category = accept === "video" ? "video" : "image";
    setUploading(true);
    setUploadError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", category);
      formData.append("name", file.name);
      const res = await apiFetch(`/api/clients/${clientId}/upload`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUploadError(typeof data.error === "string" ? data.error : "Upload failed");
        return;
      }
      const url = typeof data.url === "string" ? data.url : null;
      if (url) {
        handleSelect(url);
        refreshLibrary();
      } else {
        setUploadError("No URL returned from upload");
      }
    } catch {
      setUploadError("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-gray-700">{label}</label>
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept={accept === "video" ? "video/*" : accept === "image" ? "image/*" : "image/*,video/*"}
        onChange={handleFileChange}
      />
      <div className="flex flex-wrap gap-2">
        <input
          type="url"
          value={manualUrl}
          onChange={(e) => handleManualChange(e.target.value)}
          placeholder={placeholder}
          className="flex-1 min-w-[12rem] px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="px-3 py-2 border border-indigo-300 bg-indigo-50 text-indigo-800 rounded-lg hover:bg-indigo-100 text-sm font-medium disabled:opacity-50"
        >
          {uploading ? "Uploading…" : "Upload"}
        </button>
        <button
          type="button"
          onClick={() => setShowPicker((s) => !s)}
          className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm font-medium text-gray-700"
        >
          {showPicker ? "Hide" : "Library"}
        </button>
      </div>
      {uploadError && <p className="text-sm text-red-600">{uploadError}</p>}
      {showPicker && (
        <div className="mt-2 p-3 bg-gray-50 rounded-lg border border-gray-200 max-h-48 overflow-auto">
          {loading ? (
            <p className="text-sm text-gray-500">Loading…</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-gray-500">
              No {accept === "video" ? "videos" : accept === "image" ? "images" : "media"} in library yet. Use Upload above or add files in the Creatives tab.
            </p>
          ) : (
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {filtered.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => c.url && handleSelect(c.url)}
                  className={`aspect-square rounded-lg border-2 overflow-hidden transition-colors ${
                    value === c.url ? "border-blue-600 ring-2 ring-blue-200" : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  {c.type === "image" && c.url ? (
                    <img src={c.url} alt={c.name || ""} className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                  ) : (
                    <div className="w-full h-full bg-gray-200 flex items-center justify-center text-xs text-gray-500">
                      Video
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {value && (
        <div className="mt-2">
          {value.match(/\.(jpg|jpeg|png|gif|webp)(\?|$)/i) ? (
            <img src={value} alt="" className="max-h-24 rounded border border-gray-200" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
          ) : value.match(/\.(mp4|webm|mov)(\?|$)/i) ? (
            <video src={value} controls className="max-h-24 rounded border border-gray-200" />
          ) : null}
        </div>
      )}
    </div>
  );
}
