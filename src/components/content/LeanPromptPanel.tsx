"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { parseApiError } from "@/lib/api-error";
import { CreditCostHint } from "@/components/billing/CreditCostHint";
import { requestCreditTopUp } from "@/lib/billing/credit-topup-events";
import { useCreditCost } from "@/hooks/use-credit-cost";
import { TrendTagsPanel } from "./TrendTagsPanel";
import { normalizeLanguageCode, resolveLanguageOptions } from "@/lib/language-options";

const PLATFORMS = [
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "tiktok", label: "TikTok" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "twitter", label: "X" },
] as const;

export function LeanPromptPanel({
  clientId,
  languages,
  defaultLanguage,
  initialPrompt,
  onCreated,
}: {
  clientId: string;
  languages?: string[];
  defaultLanguage?: string;
  initialPrompt?: string;
  onCreated: () => void;
}) {
  const apiFetch = useDashboardFetch();
  const [prompt, setPrompt] = useState(initialPrompt ?? "");
  const [platform, setPlatform] = useState("instagram");
  const languageOptions = useMemo(() => resolveLanguageOptions(languages), [languages]);
  const [language, setLanguage] = useState(
    () => normalizeLanguageCode(defaultLanguage ?? languages?.[0] ?? "en"),
  );
  useEffect(() => {
    setLanguage(normalizeLanguageCode(defaultLanguage ?? languages?.[0] ?? languageOptions[0]?.code ?? "en"));
  }, [defaultLanguage, languages, languageOptions]);

  useEffect(() => {
    if (initialPrompt?.trim()) setPrompt(initialPrompt.trim());
  }, [initialPrompt]);
  const [autoMedia, setAutoMedia] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ voiceScore?: number; voiceNotes?: string } | null>(null);
  const [trendState, setTrendState] = useState<{ selectedIds: string[]; optimizeForTrends: boolean }>({
    selectedIds: [],
    optimizeForTrends: false,
  });

  const onTrendState = useCallback(
    (s: { selectedIds: string[]; optimizeForTrends: boolean }) => {
      setTrendState(s);
    },
    [],
  );

  const credit = useCreditCost("content", 1);
  const handleGenerate = async () => {
    if (credit.short) {
      requestCreditTopUp();
      return;
    }
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/content/lean-generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: prompt.trim(),
          platform,
          language,
          autoGenerateMedia: autoMedia,
          selectedTrendTags: trendState.selectedIds,
          optimizeForTrends: trendState.optimizeForTrends,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setResult({ voiceScore: data.voiceScore, voiceNotes: data.voiceNotes });
        onCreated();
        setPrompt("");
        return;
      }
      if (res.status === 402) requestCreditTopUp();
      setError(parseApiError(res, data));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      <CreditCostHint action="content" />
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">What would you like to create?</label>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={3}
          placeholder="e.g. A post for our weekend flash sale"
          className="w-full text-sm border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 bg-white dark:bg-slate-800"
        />
      </div>
      <div>
        <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Platform</p>
        <div className="flex flex-wrap gap-1.5">
          {PLATFORMS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPlatform(p.id)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                platform === p.id ? "bg-indigo-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Language</label>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          className="w-full text-sm border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 bg-white dark:bg-slate-800"
        >
          {languageOptions.map(({ code, label }) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <TrendTagsPanel clientId={clientId} platform={platform} onStateChange={onTrendState} />
      <label className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={autoMedia}
          onChange={(e) => setAutoMedia(e.target.checked)}
          className="mt-0.5 rounded border-slate-300 text-indigo-600"
        />
        <span>Auto-generate matching image (uses extra credits)</span>
      </label>
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      {result?.voiceScore != null && (
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Voice alignment: <span className="font-semibold">{result.voiceScore}</span>
          {result.voiceNotes ? ` — ${result.voiceNotes}` : ""}
        </p>
      )}
      <button
        type="button"
        onClick={handleGenerate}
        disabled={loading || !prompt.trim()}
        className="w-full py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
      >
        {loading ? "Generating…" : "Generate"}
      </button>
    </div>
  );
}
