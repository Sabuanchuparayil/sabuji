"use client";

import { useEffect, useState } from "react";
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
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPicker, setShowPicker] = useState(false);
  const [manualUrl, setManualUrl] = useState(value);

  useEffect(() => {
    setManualUrl(value);
  }, [value]);

  useEffect(() => {
    apiFetch(`/api/clients/${clientId}/creatives`)
      .then((r) => r.json())
      .then((data) => setItems(Array.isArray(data) ? data : []))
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

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-gray-700">{label}</label>
      <div className="flex gap-2">
        <input
          type="url"
          value={manualUrl}
          onChange={(e) => handleManualChange(e.target.value)}
          placeholder={placeholder}
          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        />
        <button
          type="button"
          onClick={() => setShowPicker((s) => !s)}
          className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm font-medium text-gray-700"
        >
          {showPicker ? "Hide" : "Library"}
        </button>
      </div>
      {showPicker && (
        <div className="mt-2 p-3 bg-gray-50 rounded-lg border border-gray-200 max-h-48 overflow-auto">
          {loading ? (
            <p className="text-sm text-gray-500">Loading…</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-gray-500">
              No {accept === "video" ? "videos" : accept === "image" ? "images" : "media"} in library. Upload in Creatives tab.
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
