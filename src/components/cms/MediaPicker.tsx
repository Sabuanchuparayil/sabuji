"use client";

import { useEffect, useState, useRef } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { SafeImg } from "@/components/ui/SafeImg";
import { messageFromApi } from "@/lib/errors";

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
  /** Show inline AI image generator (uses creatives/generate; images are saved to library) */
  enableAiGenerate?: boolean;
  /** Show inline AI video generator (uses creatives/video/generate) */
  enableAiVideoGenerate?: boolean;
  /** Prefill the AI prompt (e.g. from post title + caption) */
  aiContextHint?: string;
  /** Extra lines for suggested prompt (industry, geography — from client profile) */
  aiBrandHint?: string;
}

export function MediaPicker({
  clientId,
  value,
  onChange,
  accept = "image",
  label = "Image",
  placeholder = "Select from library or paste URL",
  enableAiGenerate = false,
  enableAiVideoGenerate = false,
  aiContextHint = "",
  aiBrandHint = "",
}: MediaPickerProps) {
  const apiFetch = useDashboardFetch();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPicker, setShowPicker] = useState(false);
  const [manualUrl, setManualUrl] = useState(value);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [includeBrandLogo, setIncludeBrandLogo] = useState(true);
  const [includeMarketContext, setIncludeMarketContext] = useState(true);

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

  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) return;
    setAiGenerating(true);
    setAiError(null);
    try {
      const isVideo = accept === "video" && enableAiVideoGenerate;
      const endpoint = isVideo
        ? `/api/clients/${clientId}/creatives/video/generate`
        : `/api/clients/${clientId}/creatives/generate`;
      const body = isVideo
        ? { prompt: aiPrompt.trim(), aspectRatio: "16:9", durationSeconds: 5 }
        : {
            prompt: aiPrompt.trim(),
            templateId: "square",
            name: `Post: ${aiPrompt.trim().slice(0, 40)}${aiPrompt.length > 40 ? "…" : ""}`,
            includeBrandLogo,
            includeMarketContext,
          };
      const res = await apiFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        creative?: { url?: string };
        source?: string;
        warning?: string;
        error?: string;
      };
      if (!res.ok) {
        setAiError(messageFromApi(res.status, data?.error));
        return;
      }
      if (data?.source === "placeholder" || data?.warning) {
        setAiError(data.warning ?? `AI ${isVideo ? "video" : "image"} generation is not available. Configure API keys in Admin → API Settings.`);
        return;
      }
      const url = typeof data.url === "string" ? data.url : data.creative?.url ?? null;
      if (url) {
        handleSelect(url);
        refreshLibrary();
        setShowAiPanel(false);
        setAiPrompt("");
      } else {
        setAiError(`No ${isVideo ? "video" : "image"} URL returned`);
      }
    } catch {
      setAiError("Generation failed");
    } finally {
      setAiGenerating(false);
    }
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
      {((enableAiGenerate && accept === "image") || (enableAiVideoGenerate && accept === "video")) && (
        <div className="rounded-lg border border-violet-200 bg-violet-50/80 p-3">
          <button
            type="button"
            onClick={() => {
              setShowAiPanel((s) => {
                const next = !s;
                if (next && !aiPrompt.trim()) {
                  const marketLine =
                    "Visual style should fit the brand's geography and target markets (authentic, culturally aware, not generic stock).";
                  const chunks = [aiContextHint.trim(), aiBrandHint.trim(), marketLine].filter(Boolean);
                  if (chunks.length) setAiPrompt(chunks.join("\n\n").slice(0, 2000));
                }
                return next;
              });
            }}
            className="text-sm font-semibold text-violet-800 hover:text-violet-950 flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
            {showAiPanel ? "Hide" : accept === "video" ? "Generate video with AI" : "Generate with AI"}
          </button>
          {showAiPanel && (
            <div className="mt-3 space-y-2">
              <p className="text-xs text-violet-900/80">
                {accept === "video"
                  ? "Creates a short video from your prompt using AI (Veo/Kling), saves it to your library, and attaches it here. Uses video generation credits."
                  : "Creates an image from your prompt, saves it to your library, and attaches it here (uses the same credits as Creatives). When enabled, your brand logo and market/geography from the client profile are applied on the server."}
              </p>
              {accept === "image" && (
                <div className="flex flex-wrap gap-4 text-xs text-violet-900">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeBrandLogo}
                      onChange={(e) => setIncludeBrandLogo(e.target.checked)}
                      className="rounded border-violet-300 text-violet-600 focus:ring-violet-500"
                    />
                    Use brand logo in generation
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeMarketContext}
                      onChange={(e) => setIncludeMarketContext(e.target.checked)}
                      className="rounded border-violet-300 text-violet-600 focus:ring-violet-500"
                    />
                    Add geography &amp; market context
                  </label>
                </div>
              )}
              <textarea
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                rows={4}
                placeholder={accept === "video" ? "Describe the video you want to create…" : "Describe the image for this post…"}
                className="w-full px-3 py-2 text-sm border border-violet-200 rounded-lg focus:ring-2 focus:ring-violet-500"
              />
              {aiError && <p className="text-xs text-red-600">{aiError}</p>}
              <button
                type="button"
                onClick={() => void handleAiGenerate()}
                disabled={aiGenerating || !aiPrompt.trim()}
                className="px-3 py-2 bg-violet-600 text-white text-sm font-medium rounded-lg hover:bg-violet-700 disabled:opacity-50"
              >
                {aiGenerating ? "Generating…" : accept === "video" ? "Generate video & attach" : "Generate & attach"}
              </button>
            </div>
          )}
        </div>
      )}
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
                    <SafeImg src={c.url} alt={c.name || ""} className="w-full h-full object-cover" />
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
            <SafeImg src={value} alt="" className="max-h-24 rounded border border-gray-200" />
          ) : value.match(/\.(mp4|webm|mov)(\?|$)/i) ? (
            <video src={value} controls className="max-h-24 rounded border border-gray-200" />
          ) : null}
        </div>
      )}
    </div>
  );
}
