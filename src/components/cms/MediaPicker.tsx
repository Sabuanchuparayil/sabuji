"use client";

import { logBackgroundError } from "@/lib/log-background-error";
import { isBrandLogoAsset } from "@/lib/strategy-field-format";
import { useEffect, useState, useRef, useCallback } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { SafeImg } from "@/components/ui/SafeImg";
import { AiGenerationErrorPanel, AiGenerationProgress } from "@/components/ui/AiGenerationProgress";
import { messageFromApi } from "@/lib/errors";

export interface BrandVaultAssetItem {
  id: string;
  name: string | null;
  type: string;
  url: string | null;
}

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
  /** Target post platform — used to pick a sensible default AI video aspect ratio */
  postPlatform?: string;
}

const VIDEO_ASPECT_OPTIONS = [
  { label: "16:9 Landscape", value: "16:9" },
  { label: "9:16 Vertical", value: "9:16" },
  { label: "1:1 Square", value: "1:1" },
] as const;

const POLL_INTERVAL_MS = 3000;

function cancellableSleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const onAbort = () => {
      window.clearTimeout(tid);
      reject(new DOMException("Aborted", "AbortError"));
    };
    const tid = window.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function defaultVideoAspectForPlatform(platform?: string): string {
  const p = (platform ?? "").toLowerCase();
  if (p.includes("youtube")) return "16:9";
  if (p.includes("tiktok") || p.includes("reel") || p.includes("short")) return "9:16";
  if (p.includes("instagram") || p.includes("facebook") || p.includes("linkedin")) return "1:1";
  return "16:9";
}

const IMAGEISH_VAULT_TYPES = new Set(["image", "logo", "og-image", "mood_board", "style_reference", "typography_sample", "color_palette_export"]);

function looksLikeImageAssetUrl(url: string | null): boolean {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  const base = url.split("?")[0].toLowerCase();
  return /\.(png|jpe?g|gif|webp|svg|ico)(\?|$)/i.test(base) || base.includes("/img/") || base.includes("/image/");
}

function brandVaultAssetMatchesAccept(a: BrandVaultAssetItem, accept: "image" | "video" | "all"): boolean {
  if (!a.url?.trim()) return false;
  const t = a.type.toLowerCase();
  if (accept === "video") return t === "video";
  if (accept === "image") {
    if (t === "video" || t === "document") return false;
    if (IMAGEISH_VAULT_TYPES.has(t)) return true;
    if (t.includes("logo")) return true;
    return looksLikeImageAssetUrl(a.url);
  }
  return true;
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
  postPlatform = "",
}: MediaPickerProps) {
  const apiFetch = useDashboardFetch();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [pickerPanel, setPickerPanel] = useState<null | "library" | "brandVault">(null);
  const [vaultItems, setVaultItems] = useState<BrandVaultAssetItem[]>([]);
  const [vaultLoading, setVaultLoading] = useState(false);
  const [manualUrl, setManualUrl] = useState(value);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [includeBrandLogo, setIncludeBrandLogo] = useState(true);
  const [includeMarketContext, setIncludeMarketContext] = useState(true);
  const [videoAspect, setVideoAspect] = useState(() => defaultVideoAspectForPlatform(postPlatform));
  const [videoJobStatus, setVideoJobStatus] = useState<"pending" | "processing" | null>(null);
  const aiGenRunIdRef = useRef(0);
  const aiGenAbortRef = useRef<AbortController | null>(null);
  const [aiRunKey, setAiRunKey] = useState(0);
  const [approvedLogoStatus, setApprovedLogoStatus] = useState<"unknown" | "has-logo" | "no-logo">("unknown");
  const [showNoLogoWarning, setShowNoLogoWarning] = useState(false);

  useEffect(() => {
    setManualUrl(value);
  }, [value]);

  useEffect(() => {
    setVideoAspect(defaultVideoAspectForPlatform(postPlatform));
  }, [postPlatform]);

  useEffect(() => {
    return () => {
      aiGenAbortRef.current?.abort();
    };
  }, []);

  const loadBrandVaultApproved = useCallback(async () => {
    setVaultLoading(true);
    try {
      const r = await apiFetch(`/api/clients/${clientId}/brand-assets?status=approved`);
      const data = (await r.json().catch(() => [])) as unknown;
      const arr = Array.isArray(data) ? data : [];
      setVaultItems(
        arr.filter((row): row is BrandVaultAssetItem => row != null && typeof row === "object" && "id" in row && typeof (row as { id: unknown }).id === "string") as BrandVaultAssetItem[],
      );
    } catch {
      setVaultItems([]);
    } finally {
      setVaultLoading(false);
    }
  }, [apiFetch, clientId]);

  useEffect(() => {
    if (pickerPanel !== "brandVault") return;
    void loadBrandVaultApproved();
  }, [pickerPanel, loadBrandVaultApproved]);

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

  const filteredVault = vaultItems.filter((a) =>
    brandVaultAssetMatchesAccept(a, accept === "video" ? "video" : accept === "image" ? "image" : "all"),
  );

  const handleSelect = (url: string) => {
    onChange(url);
    setManualUrl(url);
    setPickerPanel(null);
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
      .catch((e) => logBackgroundError("background", e));
  };

  const resolveCreativeUrl = useCallback(
    async (creativeId: string, signal: AbortSignal): Promise<string | null> => {
      let page = 1;
      const limit = 80;
      for (; page <= 10; page += 1) {
        const r = await apiFetch(`/api/clients/${clientId}/creatives?page=${page}&limit=${limit}`, {
          signal,
        });
        const raw = await r.json().catch(() => ({}));
        if (!r.ok) return null;
        const list = Array.isArray(raw)
          ? (raw as MediaItem[])
          : Array.isArray((raw as { items?: unknown }).items)
            ? ((raw as { items: MediaItem[] }).items ?? [])
            : [];
        const found = list.find((c) => c.id === creativeId);
        if (found?.url) return found.url;
        const total = typeof (raw as { total?: number }).total === "number" ? (raw as { total: number }).total : list.length;
        if (page * limit >= total) break;
      }
      return null;
    },
    [apiFetch, clientId],
  );

  const fetchLogoStatus = useCallback(async (): Promise<"has-logo" | "no-logo"> => {
    try {
      const r = await apiFetch(`/api/clients/${clientId}/brand-assets?status=approved`);
      const data = (await r.json().catch(() => [])) as unknown;
      const arr = Array.isArray(data) ? data : [];
      return arr.some((row) => row && typeof row === "object" && isBrandLogoAsset(row as { type?: string; name?: string | null; isDefaultCreative?: boolean }))
        ? "has-logo"
        : "no-logo";
    } catch {
      return "no-logo";
    }
  }, [apiFetch, clientId]);

  const checkApprovedLogo = useCallback(async () => {
    if (approvedLogoStatus !== "unknown") return;
    const status = await fetchLogoStatus();
    setApprovedLogoStatus(status);
  }, [approvedLogoStatus, fetchLogoStatus]);

  const handleCancelAiGeneration = () => {
    aiGenAbortRef.current?.abort();
  };

  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) return;

    aiGenAbortRef.current?.abort();
    const ctrl = new AbortController();
    aiGenAbortRef.current = ctrl;

    aiGenRunIdRef.current += 1;
    setAiRunKey((k) => k + 1);
    const runId = aiGenRunIdRef.current;

    const isVideo = accept === "video" && enableAiVideoGenerate;

    if (!isVideo && includeBrandLogo) {
      let logoStatus = approvedLogoStatus;
      if (logoStatus === "unknown") {
        logoStatus = await fetchLogoStatus();
        setApprovedLogoStatus(logoStatus);
      }
      if (logoStatus === "no-logo") {
        setShowNoLogoWarning(true);
        return;
      }
    }

    setAiGenerating(true);
    setAiError(null);
    setVideoJobStatus(null);

    try {
      if (!isVideo) {
        const body = {
          prompt: aiPrompt.trim(),
          templateId: "square",
          name: `Post: ${aiPrompt.trim().slice(0, 40)}${aiPrompt.length > 40 ? "…" : ""}`,
          includeBrandLogo,
          includeMarketContext,
        };
        const res = await apiFetch(`/api/clients/${clientId}/creatives/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: ctrl.signal,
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
          setAiError(
            data.warning ??
              "Image generation is temporarily unavailable. Please try again shortly.",
          );
          return;
        }
        const url = typeof data.url === "string" ? data.url : data.creative?.url ?? null;
        if (url) {
          handleSelect(url);
          refreshLibrary();
          setShowAiPanel(false);
          setAiPrompt("");
        } else {
          setAiError("No image URL returned");
        }
        return;
      }

      /** Async video — queue job then poll status (avoids long BFF hold). */
      const bodyVideo = {
        prompt: aiPrompt.trim(),
        aspectRatio: videoAspect,
        durationSeconds: 5,
      };
      const res = await apiFetch(`/api/clients/${clientId}/creatives/video/generate-async`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyVideo),
        signal: ctrl.signal,
      });
      const enqueue = (await res.json().catch(() => ({}))) as {
        jobId?: string;
        status?: string;
        error?: string;
      };
      if (!res.ok) {
        setAiError(messageFromApi(res.status, enqueue?.error));
        return;
      }
      if (!enqueue.jobId) {
        setAiError("Could not queue video generation: no job ID was returned. Please try again.");
        return;
      }

      setVideoJobStatus("pending");

      let outputCreativeId: string | null = null;
      let polls = 0;
      /** ~20min at 3s interval — aligns with upstream Veo-style ceilings */
      const maxPolls = 450;

      for (;;) {
        polls += 1;
        if (polls > maxPolls) {
          setAiError("Video generation is taking longer than expected. Check your library in a minute or retry.");
          return;
        }

        const jobRes = await apiFetch(`/api/clients/${clientId}/creatives/video/jobs/${enqueue.jobId}`, {
          signal: ctrl.signal,
        });
        const job = (await jobRes.json().catch(() => ({}))) as {
          status?: string;
          errorMessage?: string | null;
          outputCreativeId?: string | null;
        };

        if (!jobRes.ok) {
          setAiError(messageFromApi(jobRes.status, (job as { error?: string })?.error));
          return;
        }

        const st = job.status ?? "";
        if (st === "pending") setVideoJobStatus("pending");
        else if (st === "processing") setVideoJobStatus("processing");
        else if (st === "failed") {
          setAiError(job.errorMessage?.trim() || "Video generation failed");
          setVideoJobStatus(null);
          return;
        } else if (st === "completed") {
          outputCreativeId = job.outputCreativeId ?? null;
          break;
        }

        await cancellableSleep(POLL_INTERVAL_MS, ctrl.signal);
      }

      if (!outputCreativeId) {
        setAiError("Video completed but no output id was recorded");
        return;
      }

      refreshLibrary();

      let url = await resolveCreativeUrl(outputCreativeId, ctrl.signal);
      if (!url) {
        try {
          await cancellableSleep(900, ctrl.signal);
        } catch {
          return;
        }
        url = await resolveCreativeUrl(outputCreativeId, ctrl.signal);
      }

      if (!url) {
        setAiError("Video saved but URL could not be loaded. Refresh the library or try attach again.");
        return;
      }

      handleSelect(url);
      refreshLibrary();
      setShowAiPanel(false);
      setAiPrompt("");
    } catch (e: unknown) {
      const aborted =
        typeof e === "object" &&
        e !== null &&
        "name" in e &&
        (e as { name?: string }).name === "AbortError";
      if (aborted) return;
      setAiError(e instanceof Error ? e.message : "Generation failed");
    } finally {
      if (runId === aiGenRunIdRef.current) {
        setAiGenerating(false);
        setVideoJobStatus(null);
      }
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

  const handleProceedWithoutLogo = () => {
    setShowNoLogoWarning(false);
    setIncludeBrandLogo(false);
    void handleAiGenerate();
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">{label}</label>

      {showNoLogoWarning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="no-logo-title">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-sm p-6 space-y-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 shrink-0 text-amber-500">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                </svg>
              </span>
              <div>
                <h2 id="no-logo-title" className="text-sm font-semibold text-gray-900 dark:text-slate-100">No approved logo in Brand Vault</h2>
                <p className="mt-1 text-xs text-gray-600 dark:text-slate-400">
                  "Use brand logo in generation" is enabled, but there is no approved logo asset in this brand's vault. Go to <strong>Brand → Assets</strong> to upload and approve a logo, or generate without one.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 justify-end">
              <button
                type="button"
                onClick={() => setShowNoLogoWarning(false)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-300 dark:border-slate-600 text-gray-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleProceedWithoutLogo}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-violet-600 text-white hover:bg-violet-700"
              >
                Generate without logo
              </button>
            </div>
          </div>
        </div>
      )}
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
          className="flex-1 min-w-[12rem] px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-blue-500"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="px-3 py-2 border border-indigo-300 dark:border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-sm font-medium disabled:opacity-50"
        >
          {uploading ? "Uploading…" : "Upload"}
        </button>
        <button
          type="button"
          onClick={() => setPickerPanel((p) => (p === "library" ? null : "library"))}
          className="px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800 text-sm font-medium text-gray-700 dark:text-slate-300"
        >
          {pickerPanel === "library" ? "Hide" : "Library"}
        </button>
        <button
          type="button"
          onClick={() => setPickerPanel((p) => (p === "brandVault" ? null : "brandVault"))}
          className="px-3 py-2 border border-teal-300 dark:border-teal-700 rounded-lg hover:bg-teal-50 dark:hover:bg-teal-950/40 text-sm font-medium text-teal-800 dark:text-teal-200"
        >
          {pickerPanel === "brandVault" ? "Hide" : "Brand vault"}
        </button>
      </div>
      {uploadError && <p className="text-sm text-red-600">{uploadError}</p>}
      {((enableAiGenerate && accept === "image") || (enableAiVideoGenerate && accept === "video")) && (
        <div className="rounded-lg border border-violet-200 dark:border-violet-800 bg-violet-50/80 dark:bg-violet-950/40 p-3">
          <button
            type="button"
            onClick={() => {
              setShowAiPanel((s) => {
                const next = !s;
                if (next) void checkApprovedLogo();
                if (next && !aiPrompt.trim()) {
                  // Check if aiContextHint is already an optimized prompt (contains style guidelines)
                  const isOptimizedPrompt = aiContextHint.includes("Style guidelines:") || aiContextHint.includes("Aspect ratio:");
                  if (isOptimizedPrompt) {
                    // Use the optimized prompt directly, only add brand hint if not already included
                    const basePrompt = aiContextHint.trim();
                    const brandPart = aiBrandHint.trim() && !basePrompt.includes(aiBrandHint.trim()) ? `\n\n${aiBrandHint.trim()}` : "";
                    setAiPrompt((basePrompt + brandPart).slice(0, 2500));
                  } else {
                    // Fallback: build prompt from raw context
                    const marketLine =
                      "Visual style should fit the brand's geography and target markets (authentic, culturally aware, not generic stock).";
                    const chunks = [aiContextHint.trim(), aiBrandHint.trim(), marketLine].filter(Boolean);
                    if (chunks.length) setAiPrompt(chunks.join("\n\n").slice(0, 2000));
                  }
                }
                return next;
              });
            }}
            className="text-sm font-semibold text-violet-800 dark:text-violet-200 hover:text-violet-950 dark:hover:text-violet-100 flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
            {showAiPanel ? "Hide" : accept === "video" ? "Generate video with AI" : "Create image with AI"}
          </button>
          {showAiPanel && (
            <div className="mt-3 space-y-2">
              <p className="text-xs text-violet-900/80 dark:text-violet-200/90">
                {accept === "video"
                  ? "Creates a short video from your prompt using AI (Veo/Kling), saves it to your library, and attaches it here. Uses video generation credits."
                  : "Creates an image from your prompt, saves it to your library, and attaches it here. The prompt below is optimized for AI image generation based on your post content, platform, and brand. Feel free to edit it."}
              </p>
              {accept === "video" && (
                <div className="flex flex-wrap gap-2">
                  {VIDEO_ASPECT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setVideoAspect(opt.value)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        videoAspect === opt.value
                          ? "border-violet-600 dark:border-violet-500 bg-violet-100 dark:bg-violet-900/60 text-violet-900 dark:text-violet-100 ring-2 ring-violet-400/60"
                          : "border-violet-200 dark:border-violet-700 bg-white dark:bg-slate-900 text-violet-800 dark:text-violet-200 hover:bg-violet-50 dark:hover:bg-violet-950/50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
              {accept === "image" && (
                <div className="flex flex-wrap gap-4 text-xs text-violet-900 dark:text-violet-200">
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
                className="w-full px-3 py-2 text-sm border border-violet-200 dark:border-violet-700 rounded-lg bg-white dark:bg-slate-900 text-gray-900 dark:text-slate-100 focus:ring-2 focus:ring-violet-500"
              />
              {aiGenerating && (
                <AiGenerationProgress
                  mediaType={accept === "video" && enableAiVideoGenerate ? "video" : "image"}
                  runId={aiRunKey}
                  videoJobStatus={accept === "video" && enableAiVideoGenerate ? videoJobStatus : undefined}
                  onCancel={handleCancelAiGeneration}
                />
              )}
              {aiError && (
                <AiGenerationErrorPanel
                  message={aiError}
                  title={accept === "video" ? "Video generation failed" : "Image generation failed"}
                  onRetry={() => void handleAiGenerate()}
                  onDismiss={() => setAiError(null)}
                />
              )}
              <button
                type="button"
                onClick={() => void handleAiGenerate()}
                disabled={aiGenerating || !aiPrompt.trim()}
                className="px-3 py-2 bg-violet-600 text-white text-sm font-medium rounded-lg hover:bg-violet-700 disabled:opacity-50"
              >
                {aiGenerating
                  ? "Working…"
                  : accept === "video" && enableAiVideoGenerate
                    ? "Generate video & attach"
                    : "Generate & attach"}
              </button>
            </div>
          )}
        </div>
      )}
      {pickerPanel === "library" && (
        <div className="mt-2 p-3 bg-gray-50 dark:bg-slate-800/50 rounded-lg border border-gray-200 dark:border-slate-700 max-h-48 overflow-auto">
          {loading ? (
            <p className="text-sm text-gray-500 dark:text-slate-400">Loading…</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-slate-400">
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
                    value === c.url ? "border-blue-600 dark:border-blue-500 ring-2 ring-blue-200 dark:ring-blue-900" : "border-gray-200 dark:border-slate-600 hover:border-gray-300 dark:hover:border-slate-500"
                  }`}
                >
                  {c.type === "image" && c.url ? (
                    <SafeImg src={c.url} alt={c.name || ""} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-gray-200 dark:bg-slate-700 flex items-center justify-center text-xs text-gray-500 dark:text-slate-400">
                      Video
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {pickerPanel === "brandVault" && (
        <div className="mt-2 p-3 bg-teal-50/80 dark:bg-teal-950/30 rounded-lg border border-teal-200 dark:border-teal-800 max-h-48 overflow-auto">
          {vaultLoading ? (
            <p className="text-sm text-teal-800 dark:text-teal-200">Loading Brand Vault…</p>
          ) : filteredVault.length === 0 ? (
            <p className="text-sm text-gray-600 dark:text-slate-400">
              No matching approved assets in Brand Vault yet. Upload or approve crawl suggestions in Brand → Assets.
            </p>
          ) : (
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {filteredVault.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  title={a.name ?? a.type}
                  onClick={() => a.url && handleSelect(a.url)}
                  className={`aspect-square rounded-lg border-2 overflow-hidden transition-colors ${
                    value === a.url ? "border-teal-600 dark:border-teal-500 ring-2 ring-teal-200 dark:ring-teal-900" : "border-gray-200 dark:border-slate-600 hover:border-teal-400 dark:hover:border-teal-600"
                  }`}
                >
                  {a.type?.toLowerCase() === "video" && a.url ? (
                    <div className="w-full h-full bg-gray-200 dark:bg-slate-700 flex items-center justify-center text-[10px] text-gray-600 dark:text-slate-300 px-1 text-center">
                      Video
                    </div>
                  ) : a.url && (looksLikeImageAssetUrl(a.url) || IMAGEISH_VAULT_TYPES.has(a.type?.toLowerCase() ?? "")) ? (
                    <SafeImg src={a.url} alt={a.name || ""} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-gray-100 dark:bg-slate-800 flex items-center justify-center text-[10px] text-gray-600 dark:text-slate-400 px-1 text-center">
                      {a.type || "Asset"}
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
            <SafeImg src={value} alt="" className="max-h-24 rounded border border-gray-200 dark:border-slate-600" />
          ) : value.match(/\.(mp4|webm|mov)(\?|$)/i) ? (
            <video src={value} controls className="max-h-24 rounded border border-gray-200 dark:border-slate-600" />
          ) : null}
        </div>
      )}
    </div>
  );
}
