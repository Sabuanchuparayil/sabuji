"use client";

import { useCallback, useEffect, useState } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

export type TrendTagDto = {
  id: string;
  label: string;
  category: string;
  icon: string;
  trendStrength: number;
  promptInjection: string;
  source?: "verified" | "ai";
};

type TrendTagsPanelProps = {
  clientId: string;
  platform?: string;
  onStateChange: (state: { selectedIds: string[]; optimizeForTrends: boolean }) => void;
};

export function TrendTagsPanel({ clientId, platform = "instagram", onStateChange }: TrendTagsPanelProps) {
  const apiFetch = useDashboardFetch();
  const [tags, setTags] = useState<TrendTagDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [optimize, setOptimize] = useState(false);

  const emit = useCallback(
    (nextSel: Set<string>, nextOpt: boolean) => {
      onStateChange({ selectedIds: [...nextSel], optimizeForTrends: nextOpt });
    },
    [onStateChange],
  );

  useEffect(() => {
    let cancel = false;
    (async () => {
      setLoading(true);
      try {
        const res = await apiFetch(`/api/clients/${clientId}/trend-tags?platform=${encodeURIComponent(platform)}`);
        const data = (await res.json().catch(() => ({}))) as { tags?: TrendTagDto[] };
        if (!cancel && Array.isArray(data.tags)) {
          setTags(data.tags);
        }
      } finally {
        if (!cancel) setLoading(false);
      }
    })();
    return () => {
      cancel = true;
    };
  }, [apiFetch, clientId, platform]);

  if (loading) {
    return <p className="text-xs text-slate-500">Loading trend suggestions…</p>;
  }
  if (tags.length === 0) {
    return <p className="text-xs text-slate-500">No trend data yet. Run trend refresh or open the Trends page.</p>;
  }

  return (
    <div className="space-y-2">
      <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={optimize}
          onChange={(e) => {
            const on = e.target.checked;
            setOptimize(on);
            if (on) {
              const high = new Set(tags.filter((t) => t.trendStrength > 70).map((t) => t.id));
              setSelected(high);
              emit(high, true);
            } else {
              emit(selected, false);
            }
          }}
          className="rounded border-slate-300 text-indigo-600"
        />
        <span className="font-medium">Optimize for current trends</span>
      </label>
      <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
        {tags.map((t) => {
          const isOn = optimize ? t.trendStrength > 70 : selected.has(t.id);
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                if (optimize) setOptimize(false);
                setSelected((prev) => {
                  const n = new Set(prev);
                  if (n.has(t.id)) n.delete(t.id);
                  else n.add(t.id);
                  emit(n, false);
                  return n;
                });
              }}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition-colors ${
                isOn
                  ? "border-indigo-500 bg-indigo-600 text-white"
                  : "border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-indigo-300"
              }`}
              title={t.promptInjection}
            >
              <span>{t.icon}</span>
              <span className="max-w-[140px] truncate">{t.label}</span>
              {t.source === "verified" ? (
                <span className="text-[9px] font-semibold text-emerald-500" title="Platform-verified signal">
                  ✓
                </span>
              ) : null}
              <span className="opacity-60 text-[10px]">{t.trendStrength}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
