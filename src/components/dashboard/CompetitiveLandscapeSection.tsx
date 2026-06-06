'use client';

import { logBackgroundError } from '@/lib/log-background-error';

import type { Dispatch, SetStateAction } from 'react';
import React, { useCallback, useMemo, useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { notify } from '@/lib/notify';
import { EmptyState } from '@/components/ui/EmptyState';
import { inferMarketFromClient } from '@/lib/client-market';

type CompRowRaw = {
  url: string;
  host: string;
  seoScore: number | null;
  title: string | null;
  techStack?: string[];
  crawlOk: boolean;
  error?: string;
  socialProfiles?: Array<{ platform: string; handle: string; profileUrl: string; followers: number | null }>;
  vsYourWebsite?: { yourSeoScore: number; competitorSeoScore: number; delta: number };
  followerComparison?: Array<{ platform: string; yours: number; theirs: number; delta: number }>;
  market?: string;
  ogImage?: string | null;
  estimatedContentCount?: number;
  conversionSignals?: string[];
  responseTimeMs?: number;
  pageSizeKb?: number;
  keywordGaps?: string[];
};

type CompRow = CompRowRaw & {
  techStack: string[];
  socialProfiles: Array<{ platform: string; handle: string; profileUrl: string; followers: number | null }>;
};

function normalizeCompRow(raw: CompRowRaw): CompRow {
  return {
    ...raw,
    techStack: Array.isArray(raw.techStack) ? raw.techStack : [],
    socialProfiles: Array.isArray(raw.socialProfiles) ? raw.socialProfiles : [],
  };
}

function fmtFollowers(count: number | null | undefined): string {
  if (count == null || count < 0) return '—';
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return String(count);
}

function ScoreRingMini({ score, size = 48 }: { score: number; size?: number }) {
  const strokeW = 4;
  const r = (size - strokeW * 2 - 4) / 2;
  const circ = 2 * Math.PI * r;
  const filled = (score / 100) * circ;
  const color = score >= 70 ? '#10b981' : score >= 50 ? '#f59e0b' : '#f43f5e';
  const gradId = `sr-mini-${size}`;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg className="-rotate-90" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={color} />
            <stop offset="100%" stopColor={color} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#f1f5f9" strokeWidth={strokeW} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeW}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circ}`}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-xs font-bold tabular-nums" style={{ color }}>
          {score}
        </span>
      </div>
    </div>
  );
}

function convLabel(s: string): string {
  const map: Record<string, string> = {
    calendly: 'Calendly',
    typeform: 'Typeform',
    hubspot: 'HubSpot',
    intercom: 'Intercom',
    drift: 'Drift',
    crisp: 'Crisp',
    tawk: 'Tawk',
    'pricing-page': 'Pricing',
    'demo-cta': 'Demo',
    'free-trial': 'Free trial',
    'newsletter-form': 'Newsletter',
  };
  return (Object.prototype.hasOwnProperty.call(map, s) ? map[s as keyof typeof map] : null) ?? s;
}

export function CompetitiveLandscapeSection({
  clientId,
  competitorAnalysis,
  breakdown,
  totalFollowers,
  siteAnalyses,
  socialHandles,
  marketClient,
  canEdit,
  competitorCardExpanded,
  toggleCompetitorCard,
  suggestState,
  setSuggestState,
  onRefresh,
  onRunPulse,
  apiFetch,
  savedCompetitorUrls,
}: {
  clientId: string;
  competitorAnalysis: CompRowRaw[];
  breakdown: Record<string, number>;
  totalFollowers?: number | null;
  siteAnalyses?: Array<{ type: string; seoNotes?: unknown }>;
  socialHandles?: Array<{ platform: string; followers?: number | null }>;
  marketClient?: { businessLocation?: string | null; targetGeographies?: string[] | null };
  canEdit: boolean;
  competitorCardExpanded: Set<number>;
  toggleCompetitorCard: (idx: number) => void;
  suggestState: {
    loading: boolean;
    items: Array<{ name: string; websiteUrl: string; reasoning: string; market: string; verified: boolean }>;
    selected: Set<string>;
    error: string | null;
  } | null;
  setSuggestState: Dispatch<
    SetStateAction<{
      loading: boolean;
      items: Array<{ name: string; websiteUrl: string; reasoning: string; market: string; verified: boolean }>;
      selected: Set<string>;
      error: string | null;
    } | null>
  >;
  onRefresh: () => void;
  onRunPulse: () => void;
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  /** Competitor URLs saved in discovery (client.competitorWebsites) — used to show unanalyzed competitors */
  savedCompetitorUrls?: string[];
}) {
  const comp = (competitorAnalysis ?? []).map(normalizeCompRow);
  const [failedThumbs, setFailedThumbs] = useState<Set<string>>(() => new Set());
  const onThumbError = useCallback((src: string) => {
    setFailedThumbs((prev) => {
      if (prev.has(src)) return prev;
      const next = new Set(prev);
      next.add(src);
      return next;
    });
  }, []);

  // Historical trend data for timeline chart
  const [trendData, setTrendData] = useState<Array<{
    host: string;
    latestSeo: number | null;
    seoChange: number | null;
    latestFollowers: number | null;
    followerChange: number | null;
    dataPoints: number;
  }>>([]);

  // Fetch competitor trends on mount
  const fetchedRef = useRef(false);
  useEffect(() => {
    if (fetchedRef.current || comp.length === 0) return;
    fetchedRef.current = true;
    apiFetch(`/api/clients/${clientId}/competitors/trends`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.trends)) {
          setTrendData(data.trends);
        }
      })
      .catch((e) => logBackgroundError("background", e));
  }, [apiFetch, clientId, comp.length]);

  const crawled = comp.filter((c) => c.crawlOk && c.seoScore != null);
  const yourSeo = breakdown.seoHealth ?? 0;
  const yourContent = breakdown.contentQuality ?? 0;
  const yourBrand = breakdown.brandVoiceConsistency ?? 50;
  const yourFollowers = totalFollowers ?? 0;

  const yourTech = useMemo(() => {
    const row = siteAnalyses?.find((a) => a.type === 'client');
    const notes = row?.seoNotes as { techIndicators?: string[] } | undefined;
    return notes?.techIndicators ?? [];
  }, [siteAnalyses]);

  const { winCount, loseCount } = useMemo(() => {
    let w = 0;
    let l = 0;
    for (const c of comp) {
      if (c.vsYourWebsite && c.seoScore != null) {
        if (c.vsYourWebsite.delta > 0) w += 1;
        else if (c.vsYourWebsite.delta < 0) l += 1;
      }
      for (const f of c.followerComparison ?? []) {
        if (f.delta > 0) w += 1;
        else if (f.delta < 0) l += 1;
      }
    }
    return { winCount: w, loseCount: l };
  }, [comp]);

  const maxContent = Math.max(1, ...comp.map((c) => c.estimatedContentCount ?? 0), 1);
  const maxTech = Math.max(1, yourTech.length, ...comp.map((c) => c.techStack.length));

  // Calculate max conversion signals for normalization
  const maxConversionSignals = useMemo(() => {
    const yourConvCount = 3; // Assume baseline
    const compCounts = crawled.map((c) => (c.conversionSignals?.length ?? 0));
    return Math.max(yourConvCount, ...compCounts, 1);
  }, [crawled]);

  const radarRows = useMemo(() => {
    if (crawled.length < 2) return [];
    const dims = ['SEO', 'Social', 'Content', 'Tech', 'Conversion'];
    const maxF = Math.max(
      yourFollowers,
      ...crawled.map((c) => c.socialProfiles.reduce((s, p) => s + (p.followers ?? 0), 0)),
      1
    );
    return dims.map((dim) => {
      const row: Record<string, string | number> = { dimension: dim };
      let youVal = 0;
      if (dim === 'SEO') youVal = yourSeo;
      else if (dim === 'Social') youVal = maxF > 0 ? Math.round((yourFollowers / maxF) * 100) : 0;
      else if (dim === 'Content') youVal = Math.min(100, yourContent);
      else if (dim === 'Tech') youVal = Math.min(100, Math.round((yourTech.length / maxTech) * 100));
      else if (dim === 'Conversion') youVal = Math.min(100, Math.round((3 / maxConversionSignals) * 100)); // Your assumed baseline
      else youVal = yourBrand;
      row.you = youVal;
      crawled.forEach((c, idx) => {
        const socialSum = c.socialProfiles.reduce((s, p) => s + (p.followers ?? 0), 0);
        const contentScore = Math.min(100, Math.round(((c.estimatedContentCount ?? 0) / maxContent) * 100));
        const techScore = Math.min(100, Math.round((c.techStack.length / maxTech) * 100));
        const convScore = Math.min(100, Math.round(((c.conversionSignals?.length ?? 0) / maxConversionSignals) * 100));
        if (dim === 'SEO') row[`c${idx}`] = c.seoScore ?? 0;
        else if (dim === 'Social') row[`c${idx}`] = maxF > 0 ? Math.round((socialSum / maxF) * 100) : 0;
        else if (dim === 'Content') row[`c${idx}`] = contentScore;
        else if (dim === 'Tech') row[`c${idx}`] = techScore;
        else if (dim === 'Conversion') row[`c${idx}`] = convScore;
        else row[`c${idx}`] = 50;
      });
      return row;
    });
  }, [crawled, maxContent, maxTech, maxConversionSignals, yourBrand, yourContent, yourFollowers, yourSeo, yourTech.length]);

  // Performance comparison data (response time + page size)
  const perfBarData = useMemo(() => {
    const rows: Array<{ name: string; responseTime: number; pageSize: number }> = [];
    for (const c of crawled) {
      if (c.responseTimeMs != null || c.pageSizeKb != null) {
        rows.push({
          name: c.host.slice(0, 20),
          responseTime: Math.round((c.responseTimeMs ?? 0) / 100) / 10, // seconds
          pageSize: Math.round(c.pageSizeKb ?? 0),
        });
      }
    }
    return rows;
  }, [crawled]);

  // Conversion signals comparison
  const conversionData = useMemo(() => {
    const allSignals = new Set<string>();
    crawled.forEach((c) => c.conversionSignals?.forEach((s) => allSignals.add(s)));
    return [...allSignals].sort();
  }, [crawled]);

  // Keyword gap aggregation
  const allKeywordGaps = useMemo(() => {
    const gapMap = new Map<string, { keyword: string; competitors: string[] }>();
    for (const c of comp) {
      for (const kw of c.keywordGaps ?? []) {
        const existing = gapMap.get(kw.toLowerCase());
        if (existing) {
          existing.competitors.push(c.host);
        } else {
          gapMap.set(kw.toLowerCase(), { keyword: kw, competitors: [c.host] });
        }
      }
    }
    return [...gapMap.values()].sort((a, b) => b.competitors.length - a.competitors.length).slice(0, 20);
  }, [comp]);

  // Market position bubble chart data (SEO vs Social vs Content)
  const bubbleData = useMemo(() => {
    const maxF = Math.max(
      yourFollowers,
      ...crawled.map((c) => c.socialProfiles.reduce((s, p) => s + (p.followers ?? 0), 0)),
      1
    );
    // Distinct colors for up to 10 competitors
    const competitorColors = [
      '#f43f5e', // rose
      '#f59e0b', // amber
      '#10b981', // emerald
      '#3b82f6', // blue
      '#8b5cf6', // violet
      '#ec4899', // pink
      '#14b8a6', // teal
      '#f97316', // orange
      '#6366f1', // indigo
      '#84cc16', // lime
    ];
    
    const data: Array<{ name: string; seo: number; social: number; content: number; fill: string }> = [
      {
        name: 'You',
        seo: yourSeo,
        social: Math.round((yourFollowers / maxF) * 100),
        content: Math.max(5, yourContent / 2),
        fill: '#4f46e5', // Indigo for "You"
      },
    ];
    crawled.forEach((c, idx) => {
      const socialSum = c.socialProfiles.reduce((s, p) => s + (p.followers ?? 0), 0);
      data.push({
        name: c.host.slice(0, 15),
        seo: c.seoScore ?? 0,
        social: maxF > 0 ? Math.round((socialSum / maxF) * 100) : 0,
        content: Math.max(5, (c.estimatedContentCount ?? 0) / 2),
        fill: competitorColors[idx % competitorColors.length],
      });
    });
    return data;
  }, [crawled, yourContent, yourFollowers, yourSeo]);

  const seoBarData = useMemo(() => {
    const rows: Array<{ name: string; score: number; fill: string }> = [{ name: 'You', score: yourSeo, fill: '#4f46e5' }];
    for (const c of comp) {
      if (c.seoScore == null) continue;
      rows.push({
        name: c.host.slice(0, 24),
        score: c.seoScore,
        fill: yourSeo >= c.seoScore ? '#10b981' : '#f43f5e',
      });
    }
    return rows;
  }, [comp, yourSeo]);

  const platformOrder = ['instagram', 'facebook', 'linkedin', 'twitter', 'tiktok', 'youtube'];
  const hasFollowerData = comp.some((c) => (c.followerComparison?.length ?? 0) > 0);

  const yourFollowersByPlatform = useMemo(() => {
    const m = new Map<string, number>();
    for (const h of socialHandles ?? []) {
      const pl = h.platform.toLowerCase();
      const f = h.followers ?? 0;
      if (f > 0 && f > (m.get(pl) ?? 0)) m.set(pl, f);
    }
    return m;
  }, [socialHandles]);

  const allTechKeys = useMemo(() => {
    const s = new Set<string>();
    yourTech.forEach((t) => s.add(t));
    comp.forEach((c) => c.techStack.forEach((t) => s.add(t)));
    return [...s].sort();
  }, [comp, yourTech]);

  const showSuggestCta = canEdit && comp.length < 3;

  // Identify competitors from discovery that haven't been analyzed in Pulse yet
  const analyzedUrls = useMemo(() => {
    const set = new Set<string>();
    comp.forEach((c) => {
      try {
        const host = new URL(c.url).hostname.toLowerCase().replace(/^www\./, '');
        set.add(host);
      } catch {
        set.add(c.url.toLowerCase());
      }
    });
    return set;
  }, [comp]);

  const unanalyzedFromDiscovery = useMemo(() => {
    if (!savedCompetitorUrls || savedCompetitorUrls.length === 0) return [];
    return savedCompetitorUrls.filter((url) => {
      try {
        const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
        return !analyzedUrls.has(host);
      } catch {
        return !analyzedUrls.has(url.toLowerCase());
      }
    });
  }, [savedCompetitorUrls, analyzedUrls]);

  const runSuggest = async () => {
    setSuggestState({ loading: true, items: [], selected: new Set(), error: null });
    try {
      const res = await apiFetch(`/api/clients/${clientId}/competitors/suggest`, { method: 'POST' });
      const data = await res.json().catch(() => ({} as { suggestions?: unknown[]; error?: string; code?: string }));
      const items = Array.isArray(data.suggestions) ? data.suggestions : [];
      const selected = new Set<string>();
      items.slice(0, 5).forEach((it: { websiteUrl?: string }) => {
        if (it.websiteUrl) selected.add(it.websiteUrl);
      });
      const errorMsg = typeof data.error === 'string' ? data.error : (!res.ok ? 'Failed to suggest competitors' : null);
      if (errorMsg && data.code === 'AI_NOT_CONFIGURED') {
        notify.error(errorMsg, { description: 'Configure AI keys in API Interface settings.' });
      } else if (errorMsg && !res.ok) {
        notify.error(errorMsg);
      }
      setSuggestState({
        loading: false,
        items,
        selected,
        error: errorMsg,
      });
    } catch {
      notify.error('Network error fetching competitor suggestions');
      setSuggestState({ loading: false, items: [], selected: new Set(), error: 'Request failed' });
    }
  };

  const confirmSuggest = async () => {
    if (!suggestState) return;
    const urls = [...suggestState.selected];
    if (urls.length === 0) {
      notify.error('Select at least one competitor');
      return;
    }
    try {
      let added = 0;
      let skipped = 0;
      for (const url of urls) {
        const res = await apiFetch(`/api/clients/${clientId}/competitors`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url }),
        });
        if (res.status === 409) {
          skipped += 1;
          continue;
        }
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          throw new Error(typeof d?.error === 'string' ? d.error : 'Failed to add competitor');
        }
        added += 1;
      }
      setSuggestState(null);
      onRefresh();
      if (added > 0) {
        notify.success(
          skipped > 0
            ? `Added ${added} competitor${added === 1 ? '' : 's'} (${skipped} already tracked). Running Pulse…`
            : 'Competitors saved. Running Pulse…',
        );
        onRunPulse();
      } else if (skipped > 0) {
        notify.info('Those competitors are already tracked.');
      }
    } catch (e) {
      notify.error(e instanceof Error ? e.message : 'Could not save');
    }
  };

  const marketLabel = inferMarketFromClient(marketClient);

  return (
    <div className="mb-8 p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-amber-50/80 via-white to-orange-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 border border-amber-100/90 dark:border-amber-900/40 shadow-sm transition-all">
      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-2 flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
          </svg>
        </span>
        Competitive landscape
      </h4>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
        From competitor URLs saved in discovery. We crawl public pages for SEO signals, tech hints, linked social profiles, and
        audience estimates where possible.
      </p>

      {/* Show unanalyzed competitors from discovery */}
      {unanalyzedFromDiscovery.length > 0 && (
        <div className="mb-6 p-4 rounded-2xl border border-amber-200/80 dark:border-amber-900/40 bg-gradient-to-r from-amber-50/90 to-orange-50/60 dark:from-amber-950/50 dark:to-orange-950/40 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-400 text-white shadow-md">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-amber-900 dark:text-amber-100">
                {unanalyzedFromDiscovery.length} competitor{unanalyzedFromDiscovery.length === 1 ? '' : 's'} from discovery not yet analyzed
              </p>
              <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                These competitors were added during discovery but haven&apos;t been crawled in the latest Pulse scan.
              </p>
              <div className="flex flex-wrap gap-2 mt-2">
                {unanalyzedFromDiscovery.slice(0, 5).map((url) => {
                  let host = url;
                  try { host = new URL(url).hostname; } catch { /* use full url */ }
                  return (
                    <span key={url} className="text-xs px-2 py-1 rounded-lg bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 truncate max-w-[200px]">
                      {host}
                    </span>
                  );
                })}
                {unanalyzedFromDiscovery.length > 5 && (
                  <span className="text-xs text-amber-600 dark:text-amber-400">+{unanalyzedFromDiscovery.length - 5} more</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => void onRunPulse()}
                className="mt-3 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 shadow-md transition-all"
              >
                Run Pulse to analyze
              </button>
            </div>
          </div>
        </div>
      )}

      {showSuggestCta && (
        <div className="mb-6 p-4 rounded-2xl border border-indigo-200/80 dark:border-indigo-900/40 bg-gradient-to-r from-indigo-50/90 to-violet-50/60 dark:from-indigo-950/50 dark:to-violet-950/40 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex gap-3 min-w-0">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-md">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Discover additional competitors</p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Let AI suggest <strong>new</strong> competitors in your industry and geography that you haven&apos;t tracked yet.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void runSuggest()}
              className="shrink-0 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 shadow-md transition-all"
            >
              Suggest new competitors
            </button>
          </div>
          {suggestState?.loading && (
            <p className="text-xs text-indigo-700 mt-3 animate-pulse">Searching for competitors in {marketLabel}…</p>
          )}
          {suggestState && !suggestState.loading && suggestState.items.length > 0 && (
            <div className="mt-4 space-y-2">
              {suggestState.items.map((it) => (
                <label
                  key={it.websiteUrl}
                  className="flex items-start gap-3 p-3 rounded-xl border border-white/80 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 cursor-pointer hover:border-indigo-200 dark:hover:border-indigo-500 transition-colors"
                >
                  <input
                    type="checkbox"
                    className="mt-1 rounded border-slate-300 dark:border-slate-600 text-indigo-600 dark:bg-slate-800"
                    checked={suggestState.selected.has(it.websiteUrl)}
                    onChange={() => {
                      setSuggestState((prev) => {
                        if (!prev) return prev;
                        const n = new Set(prev.selected);
                        if (n.has(it.websiteUrl)) n.delete(it.websiteUrl);
                        else n.add(it.websiteUrl);
                        return { ...prev, selected: n };
                      });
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{it.name}</p>
                    <p className="text-xs text-indigo-600 truncate">{it.websiteUrl}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{it.reasoning}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                        {it.market}
                      </span>
                      {it.verified && (
                        <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                          Verified
                        </span>
                      )}
                    </div>
                  </div>
                </label>
              ))}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => void confirmSuggest()}
                  className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
                >
                  Add selected &amp; refresh Pulse
                </button>
                <button
                  type="button"
                  onClick={() => setSuggestState(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}
          {suggestState && !suggestState.loading && suggestState.items.length === 0 && suggestState.error && (
            <p className="text-xs text-amber-800 mt-2">{suggestState.error}</p>
          )}
        </div>
      )}

      {comp.length === 0 ? (
        <EmptyState
          embedded
          title="No competitors yet"
          description="Add competitor URLs in discovery or use Discover competitors above."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
            <div className="group rounded-2xl border border-amber-200/80 dark:border-amber-900/40 bg-white/90 dark:bg-slate-900/80 p-4 shadow-sm hover:shadow-md hover:scale-[1.01] transition-all">
              <div className="flex items-center gap-2 mb-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-400 text-white text-xs font-bold">
                  #
                </span>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Analyzed</span>
              </div>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {crawled.length}/{comp.length}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Successful crawls vs listed</p>
            </div>
            <div className="group rounded-2xl border border-emerald-200/80 dark:border-emerald-900/40 bg-white/90 dark:bg-slate-900/80 p-4 shadow-sm hover:shadow-md hover:scale-[1.01] transition-all">
              <div className="flex items-center gap-2 mb-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                  </svg>
                </span>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">You&apos;re winning</span>
              </div>
              <p className="text-2xl font-bold text-emerald-700 tabular-nums">{winCount}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">SEO or follower edges</p>
            </div>
            <div className="group rounded-2xl border border-amber-200/80 dark:border-amber-900/40 bg-white/90 dark:bg-slate-900/80 p-4 shadow-sm hover:shadow-md hover:scale-[1.01] transition-all">
              <div className="flex items-center gap-2 mb-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-rose-400 text-white">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                </span>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Attention needed</span>
              </div>
              <p className="text-2xl font-bold text-rose-600 tabular-nums">{loseCount}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Where rivals lead</p>
            </div>
          </div>

          {radarRows.length > 0 && crawled.length >= 2 && (
            <div className="mb-6 rounded-2xl border border-amber-100 dark:border-amber-900/40 bg-white/80 dark:bg-slate-900/80 p-4">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">Competitive positioning</p>
              <div style={{ height: 320 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarRows} margin={{ top: 8, right: 24, bottom: 8, left: 24 }}>
                    <PolarGrid />
                    <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 11 }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                    <Radar
                      name="You"
                      dataKey="you"
                      stroke="#4f46e5"
                      fill="#4f46e5"
                      fillOpacity={0.15}
                      strokeWidth={2}
                    />
                    {crawled.map((c, idx) => (
                      <Radar
                        key={c.host + idx}
                        name={c.host}
                        dataKey={`c${idx}`}
                        stroke="#64748b"
                        fill="#64748b"
                        fillOpacity={0.12}
                        strokeWidth={2}
                      />
                    ))}
                    <Legend />
                    <Tooltip />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="mb-6 rounded-2xl border border-amber-100 dark:border-amber-900/40 bg-white/80 dark:bg-slate-900/80 p-4">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">SEO head-to-head</p>
            <div style={{ height: Math.min(480, 200 + comp.filter((c) => c.seoScore != null).length * 36) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={seoBarData} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: number) => [`${v}`, 'Score']} />
                  <Bar dataKey="score" radius={[0, 4, 4, 0]} label={{ position: 'right', fontSize: 10 }}>
                    {seoBarData.map((entry, index) => (
                      <Cell key={`bar-${entry.name}-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {hasFollowerData && (
            <div className="mb-6 rounded-2xl border border-amber-100 dark:border-amber-900/40 bg-white/80 dark:bg-slate-900/80 p-4">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Audience by platform</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mb-3">Scroll horizontally to see all platforms →</p>
              <div className="overflow-x-auto pb-2 -mx-2 px-2">
                <div className="min-w-[600px] space-y-2">
                  <div className="grid grid-cols-[140px_repeat(6,minmax(80px,1fr))] gap-2 text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 pb-1 border-b border-slate-100 dark:border-slate-800">
                    <span />
                    {platformOrder.map((p) => (
                      <span key={p} className="text-center capitalize">
                        {p}
                      </span>
                    ))}
                  </div>
                  <div className="grid grid-cols-[140px_repeat(6,minmax(80px,1fr))] gap-2 items-center py-2 rounded-lg bg-indigo-50/80 dark:bg-indigo-950/40">
                    <span className="text-xs font-semibold text-indigo-900 dark:text-indigo-100 pl-2">You</span>
                    {platformOrder.map((pl) => {
                      const v = yourFollowersByPlatform.get(pl) ?? 0;
                      const them = comp
                        .flatMap((c) => c.followerComparison ?? [])
                        .filter((f) => f.platform.toLowerCase() === pl)
                        .map((f) => f.theirs);
                      const maxV = Math.max(v, ...them, 1);
                      const w = Math.round((v / maxV) * 100);
                      return (
                        <div key={pl} className="px-1">
                          <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                            <div className="h-full bg-indigo-600 rounded-full transition-all" style={{ width: `${w}%` }} />
                          </div>
                          <p className="text-[10px] text-center text-slate-600 dark:text-slate-400 mt-1 font-medium">{fmtFollowers(v)}</p>
                        </div>
                      );
                    })}
                  </div>
                  {comp.map((c, ci) => (
                    <div
                      key={`${c.host}-${ci}`}
                      className="grid grid-cols-[140px_repeat(6,minmax(80px,1fr))] gap-2 items-center py-2 rounded-lg bg-slate-50/80 dark:bg-slate-900/80"
                    >
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate pl-2 pr-1" title={c.host}>
                        {c.host}
                      </span>
                      {platformOrder.map((pl) => {
                        const f = c.followerComparison?.find((x) => x.platform.toLowerCase() === pl);
                        const v = f?.theirs ?? 0;
                        const yours = f?.yours ?? 0;
                        const maxV = Math.max(v, yours, 1);
                        const w = Math.round((v / maxV) * 100);
                        const ahead = yours >= v;
                        return (
                          <div key={pl} className="px-1">
                            <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                              <div className="h-full bg-slate-500 dark:bg-slate-400 rounded-full transition-all" style={{ width: `${w}%` }} />
                            </div>
                            <p className="text-[10px] text-center text-slate-600 dark:text-slate-400 mt-1 flex items-center justify-center gap-0.5">
                              <span className="font-medium">{fmtFollowers(v)}</span>
                              {f && v > 0 && (
                                <span className={`font-bold ${ahead ? 'text-emerald-600' : 'text-rose-500'}`}>
                                  {ahead ? '↑' : '↓'}
                                </span>
                              )}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {allTechKeys.length > 0 && (
            <div className="mb-6 rounded-2xl border border-amber-100 dark:border-amber-900/40 bg-white/80 dark:bg-slate-900/80 p-4 overflow-x-auto">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-3">Tech &amp; analytics signals</p>
              <table className="w-full text-xs border-collapse min-w-[400px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700">
                    <th className="text-left py-2 pr-2 text-slate-500 dark:text-slate-400 font-medium">Tool</th>
                    <th className="text-center py-2 px-1 text-slate-700 dark:text-slate-300">You</th>
                    {comp.map((c, i) => (
                      <th key={i} className="text-center py-2 px-1 text-slate-700 dark:text-slate-300 max-w-[100px] truncate">
                        {c.host}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {allTechKeys.map((tech) => (
                    <tr key={tech} className="border-b border-slate-100 dark:border-slate-800">
                      <td className="py-1.5 pr-2 text-slate-700 dark:text-slate-300">{tech}</td>
                      <td className="text-center py-1.5">
                        {yourTech.includes(tech) ? (
                          <span className="text-emerald-600 font-bold">✓</span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      {comp.map((c, ci) => (
                        <td key={ci} className="text-center py-1.5">
                          {c.techStack.includes(tech) ? (
                            <span className="text-emerald-600 font-bold">✓</span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Performance comparison chart */}
          {perfBarData.length > 0 && (
            <div className="mb-6 rounded-2xl border border-blue-100 dark:border-blue-900/40 bg-white/80 dark:bg-slate-900/80 p-4">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">Page performance comparison</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mb-3">Lower is better — response time (seconds) and page size (KB)</p>
              <div style={{ height: Math.min(300, 100 + perfBarData.length * 40) }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={perfBarData} layout="vertical" margin={{ left: 8, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="name" width={80} tick={{ fontSize: 10 }} />
                    <Tooltip
                      formatter={(value: number, name: string) => [
                        name === 'responseTime' ? `${value}s` : `${value} KB`,
                        name === 'responseTime' ? 'Response Time' : 'Page Size',
                      ]}
                    />
                    <Legend />
                    <Bar dataKey="responseTime" name="Response (s)" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="pageSize" name="Size (KB)" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Conversion signals comparison */}
          {conversionData.length > 0 && (
            <div className="mb-6 rounded-2xl border border-emerald-100 dark:border-emerald-900/40 bg-white/80 dark:bg-slate-900/80 p-4 overflow-x-auto">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-3">Conversion signals comparison</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mb-3">Tools and CTAs detected on competitor sites</p>
              <table className="w-full text-xs border-collapse min-w-[400px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700">
                    <th className="text-left py-2 pr-2 text-slate-500 dark:text-slate-400 font-medium">Signal</th>
                    {crawled.map((c, i) => (
                      <th key={i} className="text-center py-2 px-1 text-slate-700 dark:text-slate-300 max-w-[100px] truncate">
                        {c.host}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {conversionData.map((signal) => (
                    <tr key={signal} className="border-b border-slate-100 dark:border-slate-800">
                      <td className="py-1.5 pr-2 text-slate-700 dark:text-slate-300 capitalize">{signal.replace(/-/g, ' ')}</td>
                      {crawled.map((c, ci) => (
                        <td key={ci} className="text-center py-1.5">
                          {c.conversionSignals?.includes(signal) ? (
                            <span className="text-emerald-600 font-bold">✓</span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Market position bubble chart */}
          {bubbleData.length >= 2 && (
            <div className="mb-6 rounded-2xl border border-violet-100 dark:border-violet-900/40 bg-white/80 dark:bg-slate-900/80 p-4">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">Market position map</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mb-3">X = SEO Score, Y = Social Reach (%), Bubble size = Content volume</p>
              
              {/* Color legend */}
              <div className="flex flex-wrap gap-2 mb-3">
                {bubbleData.map((entry, index) => (
                  <div key={`legend-${index}`} className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: entry.fill }} />
                    <span className="text-[10px] text-slate-600 dark:text-slate-400">{entry.name}</span>
                  </div>
                ))}
              </div>
              
              <div style={{ height: 360 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 20, right: 30, bottom: 30, left: 30 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      type="number" 
                      dataKey="seo" 
                      name="SEO" 
                      domain={[0, 100]} 
                      tick={{ fontSize: 10 }} 
                      label={{ value: 'SEO Score', position: 'bottom', fontSize: 11, offset: 0 }} 
                    />
                    <YAxis 
                      type="number" 
                      dataKey="social" 
                      name="Social" 
                      domain={[0, 100]} 
                      tick={{ fontSize: 10 }} 
                      label={{ value: 'Social Reach %', angle: -90, position: 'insideLeft', fontSize: 11 }} 
                    />
                    <ZAxis type="number" dataKey="content" range={[150, 800]} />
                    <Tooltip
                      formatter={(value: number, name: string) => [
                        name === 'seo' ? `${value}/100` : name === 'social' ? `${value}%` : value,
                        name === 'seo' ? 'SEO Score' : name === 'social' ? 'Social Reach' : 'Content',
                      ]}
                      labelFormatter={(_, payload) =>
                        ((payload ?? []) as Array<{ payload?: { name?: string } }>)[0]?.payload?.name ?? ''
                      }
                      contentStyle={{ fontSize: '11px' }}
                    />
                    {bubbleData.map((entry, index) => (
                      <Scatter 
                        key={`scatter-${index}`}
                        name={entry.name} 
                        data={[entry]} 
                        fill={entry.fill}
                        shape="circle"
                      />
                    ))}
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Keyword gaps visualization */}
          {allKeywordGaps.length > 0 && (
            <div className="mb-6 rounded-2xl border border-rose-100 dark:border-rose-900/40 bg-white/80 dark:bg-slate-900/80 p-4">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">Keyword gaps</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mb-3">Keywords competitors emphasize that you don&apos;t — consider adding to your content strategy</p>
              <div className="flex flex-wrap gap-2">
                {allKeywordGaps.map((gap) => (
                  <div
                    key={gap.keyword}
                    className="group relative px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors cursor-help"
                  >
                    <span className="text-xs font-medium text-rose-800 dark:text-rose-200">{gap.keyword}</span>
                    <span className="ml-1.5 text-[10px] text-rose-500 dark:text-rose-400">({gap.competitors.length})</span>
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-slate-900 text-white text-[10px] rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10 pointer-events-none">
                      Used by: {gap.competitors.join(', ')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Competitor trend changes */}
          {trendData.length > 0 && (
            <div className="mb-6 rounded-2xl border border-cyan-100 dark:border-cyan-900/40 bg-white/80 dark:bg-slate-900/80 p-4">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">Competitor movement trends</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mb-3">SEO score and follower changes detected over recent scans</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {trendData.map((t) => {
                  const seoUp = (t.seoChange ?? 0) > 0;
                  const seoDown = (t.seoChange ?? 0) < 0;
                  const followersUp = (t.followerChange ?? 0) > 0;
                  const followersDown = (t.followerChange ?? 0) < 0;
                  return (
                    <div key={t.host} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate mb-2">{t.host}</p>
                      <div className="flex items-center gap-4">
                        <div className="flex-1 text-center">
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">SEO</p>
                          <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{t.latestSeo ?? '—'}</p>
                          {t.seoChange != null && t.seoChange !== 0 && (
                            <p className={`text-[10px] font-semibold ${seoUp ? 'text-emerald-600' : seoDown ? 'text-rose-600' : 'text-slate-500'}`}>
                              {seoUp ? '↑' : '↓'} {Math.abs(t.seoChange)} pts
                            </p>
                          )}
                        </div>
                        <div className="w-px h-10 bg-slate-200 dark:bg-slate-700" />
                        <div className="flex-1 text-center">
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">Followers</p>
                          <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{t.latestFollowers != null ? fmtFollowers(t.latestFollowers) : '—'}</p>
                          {t.followerChange != null && t.followerChange !== 0 && (
                            <p className={`text-[10px] font-semibold ${followersUp ? 'text-emerald-600' : followersDown ? 'text-rose-600' : 'text-slate-500'}`}>
                              {followersUp ? '↑' : '↓'} {fmtFollowers(Math.abs(t.followerChange))}
                            </p>
                          )}
                        </div>
                      </div>
                      <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-2 text-center">{t.dataPoints} data point{t.dataPoints !== 1 ? 's' : ''}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-3">
            {comp.map((c, idx) => {
              const expanded = competitorCardExpanded.has(idx);
              const thumb = c.ogImage;
              const showThumb = thumb && !failedThumbs.has(thumb);
              return (
                <div
                  key={`${c.url}-${idx}`}
                  className="rounded-2xl border border-amber-200/60 dark:border-amber-900/40 bg-white/95 dark:bg-slate-900/90 shadow-sm hover:shadow-md transition-all overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleCompetitorCard(idx)}
                    className="w-full flex items-start gap-3 p-4 text-left"
                  >
                    <div className="h-9 w-9 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 border border-slate-200 dark:border-slate-700">
                      {showThumb ? (
                        <img
                          src={thumb}
                          alt=""
                          className="h-full w-full object-cover"
                          onError={() => onThumbError(thumb!)}
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center text-sm font-bold text-slate-500 dark:text-slate-400">
                          {c.host.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{c.host}</p>
                        {c.market && (
                          <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-100">
                            {c.market}
                          </span>
                        )}
                      </div>
                      <a
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-xs text-indigo-600 hover:underline break-all line-clamp-1"
                      >
                        {c.url}
                      </a>
                    </div>
                    {c.crawlOk && c.seoScore != null && <ScoreRingMini score={c.seoScore} />}
                    <span className="text-slate-400 dark:text-slate-500 shrink-0">{expanded ? '▾' : '▸'}</span>
                  </button>
                  {expanded && (
                    <div className="px-4 pb-4 pt-0 border-t border-amber-100/80 dark:border-amber-900/40 space-y-3 text-xs text-slate-700 dark:text-slate-300">
                      <p>
                        {c.crawlOk ? (
                          <>
                            On-page SEO checklist: <strong>{c.seoScore ?? '—'}/100</strong>
                          </>
                        ) : (
                          <span className="text-rose-700">Could not crawl{c.error ? `: ${c.error}` : ''}</span>
                        )}
                      </p>
                      {c.vsYourWebsite && (
                        <div className="flex flex-wrap gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              c.vsYourWebsite.delta >= 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
                            }`}
                          >
                            SEO: {c.vsYourWebsite.delta >= 0 ? 'You' : 'Them'}{' '}
                            {c.vsYourWebsite.delta >= 0 ? '+' : ''}
                            {c.vsYourWebsite.delta}
                          </span>
                        </div>
                      )}
                      {c.responseTimeMs != null && c.pageSizeKb != null && (
                        <p className="text-slate-600 dark:text-slate-400">
                          Page ~{(c.responseTimeMs / 1000).toFixed(1)}s · {c.pageSizeKb.toFixed(0)} KB
                        </p>
                      )}
                      {c.estimatedContentCount != null && c.estimatedContentCount > 0 && (
                        <p className="text-slate-600 dark:text-slate-400">~{c.estimatedContentCount} content-like blocks detected</p>
                      )}
                      {c.conversionSignals && c.conversionSignals.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {c.conversionSignals.map((s) => (
                            <span
                              key={s}
                              className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-100"
                            >
                              {convLabel(s)}
                            </span>
                          ))}
                        </div>
                      )}
                      {c.keywordGaps && c.keywordGaps.length > 0 && (
                        <p>
                          <span className="font-medium text-slate-800 dark:text-slate-200">Keywords they emphasize that you don&apos;t:</span>{' '}
                          {c.keywordGaps.join(', ')}
                        </p>
                      )}
                      {c.title && <p className="text-slate-500 dark:text-slate-400 line-clamp-2">Title: {c.title}</p>}
                      {c.techStack.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {c.techStack.map((t) => (
                            <span key={t} className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {t}
                            </span>
                          ))}
                        </div>
                      )}
                      {c.followerComparison && c.followerComparison.length > 0 && (
                        <p>
                          <span className="font-medium">Followers: </span>
                          {c.followerComparison.map((f, fi) => (
                            <span key={fi}>
                              {fi > 0 ? ' · ' : ''}
                              <span className="capitalize">{f.platform}</span>: you {fmtFollowers(f.yours)} vs them{' '}
                              {fmtFollowers(f.theirs)}
                            </span>
                          ))}
                        </p>
                      )}
                      {c.socialProfiles && c.socialProfiles.length > 0 && (
                        <ul className="space-y-0.5">
                          {c.socialProfiles.map((s, si) => (
                            <li key={si} className="text-slate-600 dark:text-slate-400">
                              <span className="capitalize">{s.platform}</span> @{s.handle}
                              {s.followers != null && s.followers > 0 && (
                                <span className="text-slate-500 dark:text-slate-400"> — ~{fmtFollowers(s.followers)}</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                      <Link
                        href={`/dashboard/${clientId}/studio`}
                        onClick={() => {
                          const delta = c.vsYourWebsite?.delta ?? 0;
                          const prompt = `Create a social post that highlights our strengths vs competitor ${c.host}. ${
                            delta < 0
                              ? `They lead on SEO by ${Math.abs(delta)} points — address the gap with value-focused messaging.`
                              : 'Emphasize what sets us apart in our market.'
                          }`;
                          try {
                            sessionStorage.setItem('sabuji_studio_prefill_prompt', prompt);
                          } catch {
                            /* ignore */
                          }
                        }}
                        className="inline-flex mt-2 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 transition"
                      >
                        Create response post
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
