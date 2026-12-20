"use client";

import { useEffect, useState, useRef } from "react";
import { notify } from "@/lib/notify";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { messageFromApi, toastApiError } from "@/lib/errors";
import { CreditCostHint } from "@/components/billing/CreditCostHint";
import { requestCreditTopUp } from "@/lib/billing/credit-topup-events";
import { useCreditCost } from "@/hooks/use-credit-cost";
import { EmptyState } from "@/components/ui/EmptyState";
import { AiGenerationErrorPanel, AiGenerationProgress } from "@/components/ui/AiGenerationProgress";
import { useConfirm } from "@/hooks/use-confirm";
import { isBrandLogoAsset } from "@/lib/strategy-field-format";

interface Creative {
  id: string;
  name: string | null;
  type: string;
  url: string | null;
  createdAt: string;
}

interface ShareRecord {
  id: string;
  resourceType: string;
  resourceId: string;
}

interface CreativeTemplate {
  id: string;
  name: string;
  width: number;
  height: number;
}

export function CreativesTab({
  clientId,
  canEdit = true,
  aiBrandHint = "",
}: {
  clientId: string;
  canEdit?: boolean;
  /** Geography / market summary — shown as guidance; server also applies full profile on generate */
  aiBrandHint?: string;
}) {
  const { requestConfirm, dialog } = useConfirm();
  const apiFetch = useDashboardFetch();
  const creativeCredit = useCreditCost("creatives_generate", 1);
  const [list, setList] = useState<Creative[]>([]);
  const [shares, setShares] = useState<ShareRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [shareLoadingId, setShareLoadingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [type, setType] = useState<"image" | "video">("image");
  const [templates, setTemplates] = useState<CreativeTemplate[]>([]);
  const [genPrompt, setGenPrompt] = useState("");
  const [genTemplateId, setGenTemplateId] = useState("square");
  const [genName, setGenName] = useState("");
  const [genRefFile, setGenRefFile] = useState<File | null>(null);
  const [genRefPreview, setGenRefPreview] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [genRunKey, setGenRunKey] = useState(0);
  const genAbortRef = useRef<AbortController | null>(null);
  const genRunIdRef = useRef(0);
  const [includeBrandLogo, setIncludeBrandLogo] = useState(true);
  const [approvedLogoStatus, setApprovedLogoStatus] = useState<"unknown" | "has-logo" | "no-logo">("unknown");
  const [showNoLogoWarning, setShowNoLogoWarning] = useState(false);
  const [includeMarketContext, setIncludeMarketContext] = useState(true);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  const fetchList = (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    setListError(null);
    apiFetch(`/api/clients/${clientId}/creatives`)
      .then(async (r) => {
        const dataUnknown: unknown = await r.json().catch(() => ({}));
        if (!r.ok) {
          const msg = messageFromApi(r.status, typeof (dataUnknown as { error?: string })?.error === "string"
            ? (dataUnknown as { error: string }).error
            : undefined);
          setList([]);
          setListError(msg ?? `Could not load creatives (${r.status})`);
          toastApiError(r.status, typeof (dataUnknown as { error?: string })?.error === 'string'
            ? (dataUnknown as { error: string }).error
            : null);
          return;
        }
        const data = dataUnknown;
        setListError(null);
        if (Array.isArray(data)) setList(data);
        else if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown }).items))
          setList((data as { items: Creative[] }).items);
        else setList([]);
      })
      .catch(() => {
        notify.error('Network error loading creatives');
        setList([]);
        setListError('Network error loading creatives');
      })
      .finally(() => {
        if (!opts?.silent) setLoading(false);
      });
  };

  const fetchShares = () => {
    apiFetch(`/api/clients/${clientId}/shares`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list: ShareRecord[]) => setShares(Array.isArray(list) ? list : []))
      .catch(() => setShares([]));
  };

  useEffect(() => {
    fetchList();
    fetchShares();
  }, [clientId, apiFetch]);

  useEffect(() => {
    return () => {
      genAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    apiFetch(`/api/clients/${clientId}/creatives/templates`)
      .then(async (r) => {
        if (!r.ok) return [];
        return r.json();
      })
      .then((data) => setTemplates(Array.isArray(data) ? data : []))
      .catch(() => setTemplates([]));
  }, [clientId, apiFetch]);

  const getShareForCreative = (creativeId: string) => shares.find((s) => s.resourceType === "creative" && s.resourceId === creativeId);

  const handleShare = async (creativeId: string, creativeName: string | null) => {
    setShareLoadingId(creativeId);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resourceType: "creative", resourceId: creativeId, title: creativeName || "Creative" }),
      });
      if (res.ok) {
        notify.success("Creative shared with brand");
        fetchShares();
      } else {
        const data = await res.json().catch(() => ({}));
        notify.error(data?.error || "Failed to share creative");
      }
    } catch (err) {
      notify.error("Network error while sharing creative");
      console.error("[CreativesTab] share error:", err);
    } finally {
      setShareLoadingId(null);
    }
  };

  const handleUnshare = async (shareId: string) => {
    setShareLoadingId(shareId);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/shares/${shareId}`, { method: "DELETE" });
      if (res.ok) {
        notify.success("Creative unshared");
        fetchShares();
      } else {
        const data = await res.json().catch(() => ({}));
        notify.error(data?.error || "Failed to unshare creative");
      }
    } catch (err) {
      notify.error("Network error while unsharing creative");
      console.error("[CreativesTab] unshare error:", err);
    } finally {
      setShareLoadingId(null);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("type", type);
      if (name.trim()) form.set("name", name.trim());
      const res = await apiFetch(`/api/clients/${clientId}/upload`, {
        method: "POST",
        body: form,
      });
      if (res.ok) {
        setName("");
        setFile(null);
        setUploadError(null);
        fetchList();
      } else {
        const data = await res.json().catch(() => ({}));
        setUploadError(messageFromApi(res.status, data?.error));
      }
    } finally {
      setUploading(false);
    }
  };

  const readFileAsBase64 = (f: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result.includes(",") ? result.split(",")[1] : result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(f);
    });

  const handleRefFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    if (f && f.size > 4 * 1024 * 1024) {
      setGenError("Reference image must be under 4 MB.");
      setGenRefFile(null);
      setGenRefPreview(null);
      return;
    }
    setGenRefFile(f);
    if (f) {
      const url = URL.createObjectURL(f);
      setGenRefPreview(url);
    } else {
      setGenRefPreview(null);
    }
  };

  const clearRefImage = () => {
    setGenRefFile(null);
    setGenRefPreview(null);
  };

  const handleCancelGenerate = () => {
    genAbortRef.current?.abort();
  };

  const fetchLogoStatus = async (): Promise<"has-logo" | "no-logo"> => {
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
  };

  const runAiImageGenerate = async () => {
    if (!genPrompt.trim()) return;
    if (creativeCredit.short) {
      requestCreditTopUp();
      return;
    }

    if (includeBrandLogo) {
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

    genAbortRef.current?.abort();
    const ctrl = new AbortController();
    genAbortRef.current = ctrl;

    genRunIdRef.current += 1;
    setGenRunKey((k) => k + 1);
    const runId = genRunIdRef.current;

    setGenerating(true);
    setGenError(null);
    try {
      const payload: Record<string, unknown> = {
        prompt: genPrompt.trim(),
        templateId: genTemplateId,
        name: genName.trim() || undefined,
        includeBrandLogo,
        includeMarketContext,
      };
      if (genRefFile) {
        payload.referenceImage = await readFileAsBase64(genRefFile);
        payload.referenceImageMime = genRefFile.type || "image/png";
      }
      const res = await apiFetch(`/api/clients/${clientId}/creatives/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: ctrl.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 402) requestCreditTopUp();
        setGenError(messageFromApi(res.status, data?.error));
        return;
      }
      if (data?.source === "placeholder" || data?.warning) {
        setGenError(data.warning ?? "Image generation is temporarily unavailable. Please try again shortly.");
        return;
      }
      if (data?.source && !["placeholder", "unsplash"].includes(data.source)) {
        notify.message(`Image sourced from ${data.source}`, { duration: 5000 });
      }
      setGenPrompt("");
      setGenName("");
      clearRefImage();
      fetchList();
    } catch (e: unknown) {
      const aborted =
        typeof e === "object" &&
        e !== null &&
        "name" in e &&
        (e as { name?: string }).name === "AbortError";
      if (aborted) return;
      setGenError(e instanceof Error ? e.message : "Generation failed");
    } finally {
      if (runId === genRunIdRef.current) setGenerating(false);
    }
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    void runAiImageGenerate();
  };

  const handleDelete = async (creativeId: string) => {
    if (deletingId) return;
    const ok = await requestConfirm({
      title: "Delete creative",
      description: "Delete this creative? This cannot be undone.",
      confirmLabel: "Delete",
      confirmVariant: "destructive",
    });
    if (!ok) return;
    setDeletingId(creativeId);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/creatives/${creativeId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, data?.error));
        return;
      }
      setList((prev) => prev.filter((c) => c.id !== creativeId));
      setShares((prev) => prev.filter((s) => !(s.resourceType === "creative" && s.resourceId === creativeId)));
      notify.success("Creative deleted");
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <>
        {dialog}
        <div className="text-gray-500 dark:text-slate-400">Loading…</div>
      </>
    );
  }

  return (
    <div className="space-y-8 max-w-2xl">
      {showNoLogoWarning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="ct-no-logo-title">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-sm p-6 space-y-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 shrink-0 text-amber-500">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                </svg>
              </span>
              <div>
                <h2 id="ct-no-logo-title" className="text-sm font-semibold text-gray-900 dark:text-slate-100">No approved logo in Brand Vault</h2>
                <p className="mt-1 text-xs text-gray-600 dark:text-slate-400">
                  "Use brand logo in generation" is enabled, but there is no approved logo asset for this brand. Go to <strong>Brand → Assets</strong> to upload and approve a logo, or generate without one.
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
                onClick={() => {
                  setShowNoLogoWarning(false);
                  setIncludeBrandLogo(false);
                  void runAiImageGenerate();
                }}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
              >
                Generate without logo
              </button>
            </div>
          </div>
        </div>
      )}
      {canEdit && (
      <div className="bg-white dark:bg-slate-900 rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-slate-100 mb-2">Generate with AI</h2>
        <CreditCostHint action="creatives_generate" />
        <p className="text-gray-600 dark:text-slate-400 mb-4">
          Create an image from a text prompt. Brand logo and geography/market context from the client profile can be applied automatically (toggle below).
        </p>
        <form onSubmit={handleGenerate} className="p-4 bg-gray-50 dark:bg-slate-950 rounded-lg border border-gray-200 dark:border-slate-700 space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Template</label>
            <select
              value={genTemplateId}
              onChange={(e) => setGenTemplateId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
            >
              {templates.length === 0 ? (
                <option value="square">Square (1:1)</option>
              ) : (
                templates.filter((t): t is NonNullable<typeof t> => t != null).map((t) => (
                  <option key={t.id} value={t.id}>{t?.name ?? ''} ({t?.width ?? 0}×{t?.height ?? 0})</option>
                ))
              )}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Prompt *</label>
            {aiBrandHint ? (
              <p className="text-xs text-gray-500 dark:text-slate-400 mb-1.5">{aiBrandHint}</p>
            ) : null}
            <textarea
              value={genPrompt}
              onChange={(e) => setGenPrompt(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500"
              placeholder="e.g. Modern minimalist product shot on white background, soft lighting — align with your geography and target markets."
              required
            />
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-gray-700 dark:text-slate-300">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeBrandLogo}
                onChange={(e) => {
                  setIncludeBrandLogo(e.target.checked);
                  if (e.target.checked) setApprovedLogoStatus("unknown");
                }}
                className="rounded border-gray-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 dark:focus:ring-indigo-400 bg-white dark:bg-slate-800"
              />
              Use brand logo in generation
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeMarketContext}
                onChange={(e) => setIncludeMarketContext(e.target.checked)}
                className="rounded border-gray-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 dark:focus:ring-indigo-400 bg-white dark:bg-slate-800"
              />
              Add geography &amp; market context
            </label>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Reference image (optional)</label>
            <p className="text-xs text-gray-500 dark:text-slate-400 mb-1.5">Attach an image for the AI to use as visual reference — e.g. a logo, product photo, or style sample.</p>
            {genRefPreview ? (
              <div className="flex items-start gap-3">
                <img src={genRefPreview} alt="Reference preview" className="w-20 h-20 object-cover rounded-lg border border-gray-200 dark:border-slate-700" />
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-gray-600 dark:text-slate-400 truncate max-w-[200px]">{genRefFile?.name}</span>
                  <button type="button" onClick={clearRefImage} className="text-xs text-red-600 hover:underline self-start">Remove</button>
                </div>
              </div>
            ) : (
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleRefFileChange}
                className="w-full text-sm text-gray-600 dark:text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 dark:file:bg-indigo-950/50 dark:file:text-indigo-300 dark:hover:file:bg-indigo-900/40"
              />
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Name (optional)</label>
            <input
              type="text"
              value={genName}
              onChange={(e) => setGenName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
              placeholder="e.g. Hero image Q1"
            />
          </div>
          {generating && (
            <AiGenerationProgress mediaType="image" runId={genRunKey} onCancel={handleCancelGenerate} />
          )}
          {genError && (
            <AiGenerationErrorPanel
              title="Image generation failed"
              message={genError}
              onRetry={() => void runAiImageGenerate()}
              onDismiss={() => setGenError(null)}
            />
          )}
          <button type="submit" disabled={generating || !genPrompt.trim()} className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50">
            {generating ? "Working…" : "Generate image"}
          </button>
        </form>
      </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-lg shadow p-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-slate-100 mb-2">Upload creatives</h2>
      <p className="text-gray-600 dark:text-slate-400 mb-6">Upload images or videos to use in content and ads. They will appear in the creative library for this brand.</p>

      {canEdit && (
      <form onSubmit={handleUpload} className="mb-8 p-4 bg-gray-50 dark:bg-slate-950 rounded-lg border border-gray-200 dark:border-slate-700 space-y-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Type</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as "image" | "video")}
            className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
          >
            <option value="image">Image</option>
            <option value="video">Video</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Name (optional)</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
            placeholder="e.g. Hero banner"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">File *</label>
          <input
            type="file"
            accept={type === "video" ? "video/*" : "image/*"}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
            required
          />
        </div>
        {uploadError && <p className="text-sm text-red-600">{uploadError}</p>}
        <button type="submit" disabled={uploading || !file} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
          {uploading ? "Uploading…" : "Upload"}
        </button>
      </form>
      )}

      <h3 className="font-medium text-gray-900 dark:text-slate-100 mb-2">Creative library</h3>
      <p className="text-sm text-gray-500 dark:text-slate-400 mb-3">Share with brand to make a creative visible in their portal.</p>
      {listError && (
        <div className="mb-4 p-4 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200 text-sm">
          <p className="font-medium">Could not load library</p>
          <p className="mt-1 opacity-90">{listError}</p>
          <button
            type="button"
            onClick={() => fetchList({ silent: true })}
            className="mt-2 text-sm font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}
      <ul className="space-y-3">
        {list.filter((c): c is NonNullable<typeof c> => c != null).map((c) => {
          const share = getShareForCreative(c.id);
          return (
            <li key={c.id} className="flex items-center gap-4 p-3 bg-gray-50 dark:bg-slate-950 rounded-lg border border-gray-200 dark:border-slate-700">
              {c.type === "image" && c.url && (
                <img src={c.url} alt={c?.name || "Creative asset"} className="w-16 h-16 object-cover rounded" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
              )}
              {c.type === "video" && (
                <div className="w-16 h-16 bg-gray-300 dark:bg-slate-700 rounded flex items-center justify-center text-xs text-gray-500 dark:text-slate-400">Video</div>
              )}
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-900 dark:text-slate-100 truncate">{c?.name ?? "Unnamed"}</p>
                <p className="text-sm text-gray-500 dark:text-slate-400">{c.type}</p>
                {c.url && (
                  <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline truncate block">
                    {c.url}
                  </a>
                )}
              </div>
              {canEdit && (
              <div className="flex items-center gap-2 shrink-0">
                {share ? (
                  <>
                    <span className="px-2 py-0.5 text-xs font-medium bg-emerald-100 text-emerald-800 rounded">Visible to brand</span>
                    <button
                      type="button"
                      onClick={() => handleUnshare(share.id)}
                      disabled={shareLoadingId === share.id}
                      className="text-sm text-gray-600 dark:text-slate-400 hover:underline disabled:opacity-50"
                    >
                      Unshare
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleShare(c.id, c?.name ?? null)}
                    disabled={shareLoadingId === c.id}
                    className="px-2 py-1 text-sm bg-indigo-100 text-indigo-700 rounded hover:bg-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/40 disabled:opacity-50"
                  >
                    {shareLoadingId === c.id ? "…" : "Share with brand"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(c.id)}
                  disabled={deletingId === c.id}
                  className="px-2 py-1 text-sm bg-red-100 text-red-700 rounded hover:bg-red-200 disabled:opacity-50"
                >
                  {deletingId === c.id ? "Deleting..." : "Delete"}
                </button>
              </div>
              )}
            </li>
          );
        })}
      </ul>
      {list.length === 0 && !listError && (
        <EmptyState
          embedded
          title="No creatives yet"
          description="Generate one above or upload a file."
        />
      )}
      </div>
      {dialog}
    </div>
  );
}
