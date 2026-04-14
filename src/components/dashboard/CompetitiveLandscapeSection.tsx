'use client';

import type { Dispatch, SetStateAction } from 'react';
import { useCallback, useMemo, useState } from 'react';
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
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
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
  return map[s] ?? s;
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

  const radarRows = useMemo(() => {
    if (crawled.length < 2) return [];
    const dims = ['SEO', 'Social', 'Content', 'Tech', 'Brand'];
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
      else youVal = yourBrand;
      row.you = youVal;
      crawled.forEach((c, idx) => {
        const socialSum = c.socialProfiles.reduce((s, p) => s + (p.followers ?? 0), 0);
        const contentScore = Math.min(100, Math.round(((c.estimatedContentCount ?? 0) / maxContent) * 100));
        const techScore = Math.min(100, Math.round((c.techStack.length / maxTech) * 100));
        if (dim === 'SEO') row[`c${idx}`] = c.seoScore ?? 0;
        else if (dim === 'Social') row[`c${idx}`] = maxF > 0 ? Math.round((socialSum / maxF) * 100) : 0;
        else if (dim === 'Content') row[`c${idx}`] = contentScore;
        else if (dim === 'Tech') row[`c${idx}`] = techScore;
        else row[`c${idx}`] = 50;
      });
      return row;
    });
  }, [crawled, maxContent, maxTech, yourBrand, yourContent, yourFollowers, yourSeo, yourTech.length]);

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

  const runSuggest = async () => {
    setSuggestState({ loading: true, items: [], selected: new Set(), error: null });
    try {
      const res = await apiFetch(`/api/clients/${clientId}/competitors/suggest`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      const items = Array.isArray(data.suggestions) ? data.suggestions : [];
      const selected = new Set<string>();
      items.slice(0, 5).forEach((it: { websiteUrl?: string }) => {
        if (it.websiteUrl) selected.add(it.websiteUrl);
      });
      setSuggestState({
        loading: false,
        items,
        selected,
        error: typeof data.error === 'string' ? data.error : null,
      });
    } catch {
      setSuggestState({ loading: false, items: [], selected: new Set(), error: 'Request failed' });
    }
  };

  const confirmSuggest = async () => {
    if (!suggestState) return;
    const urls = [...suggestState.selected];
    if (urls.length === 0) {
      toast.error('Select at least one competitor');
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
        toast.success(
          skipped > 0
            ? `Added ${added} competitor${added === 1 ? '' : 's'} (${skipped} already tracked). Running Pulse…`
            : 'Competitors saved. Running Pulse…',
        );
        onRunPulse();
      } else if (skipped > 0) {
        toast.info('Those competitors are already tracked.');
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save');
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
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Find competitors in your market</p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Let Sabuji suggest competitors operating in your industry and geography.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void runSuggest()}
              className="shrink-0 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 shadow-md transition-all"
            >
              Discover competitors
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
        <p className="text-sm text-slate-500 dark:text-slate-400">Add competitor URLs in discovery or use Discover competitors above.</p>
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
            <div className="mb-6 rounded-2xl border border-amber-100 dark:border-amber-900/40 bg-white/80 dark:bg-slate-900/80 p-4 overflow-x-auto">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-3">Audience by platform</p>
              <div className="min-w-[520px] space-y-2">
                <div className="grid grid-cols-[140px_repeat(6,minmax(0,1fr))] gap-2 text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 pb-1 border-b border-slate-100 dark:border-slate-800">
                  <span />
                  {platformOrder.map((p) => (
                    <span key={p} className="text-center capitalize">
                      {p}
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-[140px_repeat(6,minmax(0,1fr))] gap-2 items-center py-2 rounded-lg bg-indigo-50/80">
                  <span className="text-xs font-semibold text-indigo-900 pl-2">You</span>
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
                        <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${w}%` }} />
                        </div>
                        <p className="text-[10px] text-center text-slate-600 dark:text-slate-400 mt-0.5">{fmtFollowers(v)}</p>
                      </div>
                    );
                  })}
                </div>
                {comp.map((c, ci) => (
                  <div
                    key={`${c.host}-${ci}`}
                    className="grid grid-cols-[140px_repeat(6,minmax(0,1fr))] gap-2 items-center py-2 rounded-lg bg-slate-50/80 dark:bg-slate-950/80"
                  >
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate pl-2">{c.host}</span>
                    {platformOrder.map((pl) => {
                      const f = c.followerComparison?.find((x) => x.platform.toLowerCase() === pl);
                      const v = f?.theirs ?? 0;
                      const yours = f?.yours ?? 0;
                      const maxV = Math.max(v, yours, 1);
                      const w = Math.round((v / maxV) * 100);
                      const ahead = yours >= v;
                      return (
                        <div key={pl} className="px-1">
                          <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                            <div className="h-full bg-slate-500 rounded-full" style={{ width: `${w}%` }} />
                          </div>
                          <p className="text-[10px] text-center text-slate-600 dark:text-slate-400 mt-0.5 flex items-center justify-center gap-0.5">
                            {fmtFollowers(v)}
                            {f && (
                              <span className={ahead ? 'text-emerald-600' : 'text-rose-500'}>{ahead ? '↑' : '↓'}</span>
                            )}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                ))}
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
                        // eslint-disable-next-line @next/next/no-img-element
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
