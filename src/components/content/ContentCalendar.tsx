'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { notify } from '@/lib/notify';
import { MediaPicker } from '@/components/cms/MediaPicker';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { parseApiError } from '@/lib/api-error';
import { SocialPostPreview } from '@/components/content/SocialPostPreview';
import { LeanPromptPanel } from '@/components/content/LeanPromptPanel';
import { EmptyState } from '@/components/ui/EmptyState';
import { SafeImg } from '@/components/ui/SafeImg';
import { queryKeys } from '@/lib/query-client';
import { normalizeLanguageCode, resolveLanguageOptions } from '@/lib/language-options';

const GEN_PLATFORMS = ['instagram', 'facebook', 'linkedin', 'twitter', 'tiktok', 'youtube'] as const;

type GenMode = 'recommended' | 'custom';

interface PlatformStrategy {
  tactics?: string[];
  contentTypes?: string[];
  frequency?: string;
  bestTimes?: string;
  postsPerWeek?: number;
}

interface SlotOverride {
  platform: string;
  postsPerWeek: number;
}

function GenerateContentButton({
  clientId,
  onCreated,
  languages,
  defaultLanguage,
  platformStrategies,
  initialPrompt,
}: {
  clientId: string;
  onCreated: () => void;
  languages?: string[];
  defaultLanguage?: string;
  platformStrategies?: Record<string, PlatformStrategy> | null;
  initialPrompt?: string;
}) {
  const apiFetch = useDashboardFetch();
  const [loading, setLoading] = useState(false);
  const [batchLoading, setBatchLoading] = useState(false);
  const [error, setError] = useState('');
  const [platform, setPlatform] = useState<string>('instagram');

  const hasStrategy = !!(platformStrategies && Object.keys(platformStrategies).length > 0);
  const [mode, setMode] = useState<GenMode>(hasStrategy ? 'recommended' : 'custom');
  const [uiMode, setUiMode] = useState<'simple' | 'advanced'>('advanced');
  const [spreadDays, setSpreadDays] = useState<7 | 30>(7);
  /** Opt-in: server generates AI images (~2 credits) or videos (~5 credits) per slot when the assigned format needs media. */
  const [autoGenerateMedia, setAutoGenerateMedia] = useState(false);

  const defaultSlots = useMemo<SlotOverride[]>(() => {
    if (!platformStrategies) return [];
    return Object.entries(platformStrategies)
      .filter(([, v]) => v && typeof v.postsPerWeek === 'number' && v.postsPerWeek > 0)
      .map(([p, v]) => ({ platform: p, postsPerWeek: v.postsPerWeek! }));
  }, [platformStrategies]);

  const [slots, setSlots] = useState<SlotOverride[]>(defaultSlots);
  useEffect(() => { setSlots(defaultSlots); }, [defaultSlots]);

  const totalPosts = useMemo(() => {
    if (mode !== 'recommended') return 0;
    const weeks = Math.max(1, Math.ceil(spreadDays / 7));
    return slots.reduce((sum, s) => sum + s.postsPerWeek * weeks, 0);
  }, [mode, slots, spreadDays]);

  const updateSlotCount = (idx: number, val: number) => {
    setSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, postsPerWeek: Math.max(1, Math.min(14, val)) } : s)));
  };

  const addCustomSlot = () => {
    const used = new Set(slots.map((s) => s.platform));
    const next = GEN_PLATFORMS.find((p) => !used.has(p));
    if (next) setSlots((prev) => [...prev, { platform: next, postsPerWeek: 3 }]);
  };

  const removeSlot = (idx: number) => {
    setSlots((prev) => prev.filter((_, i) => i !== idx));
  };

  const langOptions = useMemo(() => resolveLanguageOptions(languages), [languages]);

  const [language, setLanguage] = useState(
    () => normalizeLanguageCode(defaultLanguage ?? langOptions[0]?.code ?? 'en'),
  );
  useEffect(() => {
    setLanguage(normalizeLanguageCode(defaultLanguage ?? languages?.[0] ?? langOptions[0]?.code ?? 'en'));
  }, [defaultLanguage, languages, langOptions]);

  useEffect(() => {
    apiFetch(`/api/clients/${clientId}/brand-blueprint`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { hasCompiledPreset?: boolean } | null) => {
        if (d?.hasCompiledPreset) setUiMode('simple');
      })
      .catch(() => {});
  }, [apiFetch, clientId]);

  const payloadBase = useMemo(
    () => ({ platform, contentType: 'post' as const, language }),
    [platform, language]
  );

  const handleGenerate = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch(`/api/clients/${clientId}/content`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadBase),
      });
      if (res.ok) {
        onCreated();
        return;
      }
      const data = await res.json().catch(() => ({}));
      setError(parseApiError(res, data));
    } finally {
      setLoading(false);
    }
  };

  const handleBatchGenerate = async (days: number) => {
    setBatchLoading(true);
    setError('');
    try {
      let payload: Record<string, unknown>;
      if (mode === 'recommended' && slots.length > 0) {
        payload = { slots, spreadDays: days, useStrategy: true, language, autoGenerateMedia };
      } else {
        const weeks = Math.max(1, Math.ceil(days / 7));
        payload = { platform, count: 7 * weeks, spreadDays: days, language, autoGenerateMedia };
      }
      const res = await apiFetch(`/api/clients/${clientId}/content/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        onCreated();
        notify.success('Content batch generated');
        try {
          if (!localStorage.getItem('sabuji_referral_prompt_v1')) {
            localStorage.setItem('sabuji_referral_prompt_v1', '1');
            notify.message('Share Sabuji with a colleague', {
              description: 'Earn rewards when teammates join your workspace.',
              action: { label: 'Referrals', onClick: () => { window.location.href = '/dashboard/referrals'; } },
            });
          }
        } catch { /* ignore */ }
        return;
      }
      const data = await res.json().catch(() => ({}));
      setError(parseApiError(res, data));
    } finally {
      setBatchLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/80 p-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide">AI content generation</p>
        <div className="flex rounded-lg border border-slate-300 dark:border-slate-600 text-xs overflow-hidden">
          <button
            type="button"
            onClick={() => setUiMode('simple')}
            className={`px-3 py-1.5 font-medium transition-colors ${uiMode === 'simple' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
          >
            Simple
          </button>
          <button
            type="button"
            onClick={() => setUiMode('advanced')}
            className={`px-3 py-1.5 font-medium transition-colors ${uiMode === 'advanced' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
          >
            Advanced
          </button>
        </div>
        {hasStrategy && (
          <div className="flex rounded-lg border border-slate-300 dark:border-slate-600 text-xs overflow-hidden">
            <button
              type="button"
              onClick={() => setMode('recommended')}
              className={`px-3 py-1.5 font-medium transition-colors ${mode === 'recommended' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
            >
              Recommended
            </button>
            <button
              type="button"
              onClick={() => setMode('custom')}
              className={`px-3 py-1.5 font-medium transition-colors ${mode === 'custom' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
            >
              Custom
            </button>
          </div>
        )}
      </div>

      {uiMode === 'simple' ? (
        <LeanPromptPanel
          clientId={clientId}
          languages={languages}
          defaultLanguage={defaultLanguage}
          initialPrompt={initialPrompt}
          onCreated={onCreated}
        />
      ) : mode === 'recommended' && slots.length > 0 ? (
        <>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Based on your marketing strategy. Adjust posts per week for each platform or switch to Custom mode.
          </p>
          <div className="space-y-2">
            {slots.map((s, i) => (
              <div key={`${s.platform}-${i}`} className="flex items-center gap-3 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2">
                <span className="text-sm font-medium text-slate-800 dark:text-slate-200 capitalize w-24">{s.platform}</span>
                {platformStrategies?.[s.platform]?.frequency && (
                  <span className="text-[11px] text-slate-400 dark:text-slate-500 hidden sm:inline">({platformStrategies[s.platform].frequency})</span>
                )}
                <div className="flex items-center gap-1.5 ml-auto">
                  <button
                    type="button"
                    onClick={() => updateSlotCount(i, s.postsPerWeek - 1)}
                    disabled={s.postsPerWeek <= 1}
                    className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 text-xs font-bold"
                  >−</button>
                  <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 w-8 text-center">{s.postsPerWeek}</span>
                  <button
                    type="button"
                    onClick={() => updateSlotCount(i, s.postsPerWeek + 1)}
                    disabled={s.postsPerWeek >= 14}
                    className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 text-xs font-bold"
                  >+</button>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500">/wk</span>
                </div>
                <button type="button" onClick={() => removeSlot(i)} className="text-slate-400 dark:text-slate-500 hover:text-red-500 text-xs ml-1">✕</button>
              </div>
            ))}
          </div>
          {slots.length < GEN_PLATFORMS.length && (
            <button type="button" onClick={addCustomSlot} className="text-xs text-indigo-600 hover:underline self-start">
              + Add platform
            </button>
          )}
          <div className="flex items-center gap-3 pt-1">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Window</label>
            <div className="flex rounded-lg border border-slate-300 dark:border-slate-600 text-xs overflow-hidden">
              <button
                type="button"
                onClick={() => setSpreadDays(7)}
                className={`px-3 py-1.5 ${spreadDays === 7 ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
              >1 week</button>
              <button
                type="button"
                onClick={() => setSpreadDays(30)}
                className={`px-3 py-1.5 ${spreadDays === 30 ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
              >30 days</button>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 ml-auto">{totalPosts} post{totalPosts !== 1 ? 's' : ''} total</span>
          </div>
          <label className="flex items-start gap-2 cursor-pointer text-xs text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={autoGenerateMedia}
              onChange={(e) => setAutoGenerateMedia(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 dark:focus:ring-indigo-400 bg-white dark:bg-slate-800"
            />
            <span>
              <span className="font-medium">Auto-generate AI media</span>
              <span className="block text-slate-500 dark:text-slate-400 mt-0.5">
                Sabuji assigns formats per platform (e.g. reels on Instagram, video on TikTok/YouTube). When enabled, we also create matching
                images (~2 credits each) or short videos (~5 credits each). Your balance must cover all content credits ({totalPosts}) plus
                estimated media — worst case up to {totalPosts * 5} extra if every slot needs video.
              </span>
            </span>
          </label>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full text-sm border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              {langOptions.map(({ code, label }) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => handleBatchGenerate(spreadDays)}
            disabled={batchLoading || slots.length === 0}
            className="w-full py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {batchLoading ? 'Generating…' : `Generate ${totalPosts} posts across ${slots.length} platform${slots.length !== 1 ? 's' : ''}`}
          </button>
        </>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Platform</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full text-sm border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              >
                {GEN_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full text-sm border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              >
                {langOptions.map(({ code, label }) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>
              {languages?.length ? (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Languages from brand profile / discovery only.</p>
              ) : (
                <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1">No languages set on this brand — defaulting to English. Edit brand profile to add more.</p>
              )}
            </div>
          </div>
          <label className="flex items-start gap-2 cursor-pointer text-xs text-slate-700 dark:text-slate-300 mb-2">
            <input
              type="checkbox"
              checked={autoGenerateMedia}
              onChange={(e) => setAutoGenerateMedia(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 dark:focus:ring-indigo-400 bg-white dark:bg-slate-800"
            />
            <span>
              <span className="font-medium">Auto-generate AI media</span>
              <span className="block text-slate-500 dark:text-slate-400 mt-0.5">
                Adds images/videos for formats that need them. Requires extra credits (see Recommended mode for details). Week/30-day batches
                use smart formats per platform.
              </span>
            </span>
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading || batchLoading}
              className="text-sm text-blue-600 hover:underline disabled:opacity-50"
            >
              {loading ? 'Generating...' : 'Generate 1 post'}
            </button>
            <span className="text-gray-300 dark:text-slate-600">|</span>
            <button
              type="button"
              onClick={() => handleBatchGenerate(7)}
              disabled={loading || batchLoading}
              className="text-sm text-indigo-600 hover:underline disabled:opacity-50 font-medium"
            >
              {batchLoading ? 'Generating week...' : 'Generate week (7 posts)'}
            </button>
            <span className="text-gray-300 dark:text-slate-600">|</span>
            <button
              type="button"
              onClick={() => handleBatchGenerate(30)}
              disabled={loading || batchLoading}
              className="text-sm text-violet-700 hover:underline disabled:opacity-50 font-medium"
            >
              {batchLoading ? 'Generating 30 days...' : 'Generate 30 days'}
            </button>
          </div>
        </>
      )}
      {error && (
        <p className="w-full mt-1 text-sm text-amber-700">
          {error}{' '}
          <a href="/dashboard/usage" className="text-indigo-600 hover:underline font-medium">
            Credits &amp; Plans
          </a>
        </p>
      )}
    </div>
  );
}

export interface ContentItem {
  id: string;
  platform: string;
  contentType: string;
  title: string;
  caption: string;
  scheduledFor: string | null;
  posted: boolean;
  status?: string;
  publishError?: string | null;
  hashtags?: string[];
  imageUrl?: string | null;
  videoUrl?: string | null;
  recurrenceRule?: string | null;
  preferredSocialConnectionId?: string | null;
  campaignRequirementId?: string | null;
}

// ---------------------------------------------------------------------------
// Calendar export utilities
// ---------------------------------------------------------------------------

function escapeCsvField(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

function formatScheduledDate(iso: string | null): string {
  if (!iso) return 'Unscheduled';
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return iso;
  }
}

function formatScheduledTime(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function exportAsCSV(items: ContentItem[], businessName?: string) {
  const sorted = [...items].sort((a, b) => {
    const da = a.scheduledFor ? new Date(a.scheduledFor).getTime() : Infinity;
    const db = b.scheduledFor ? new Date(b.scheduledFor).getTime() : Infinity;
    return da - db;
  });

  const headers = ['Date', 'Time', 'Platform', 'Type', 'Title', 'Caption', 'Hashtags', 'Status', 'Image URL', 'Video URL'];
  const rows = sorted.map((item) => [
    escapeCsvField(formatScheduledDate(item.scheduledFor)),
    escapeCsvField(formatScheduledTime(item.scheduledFor)),
    escapeCsvField(item.platform),
    escapeCsvField(item.contentType),
    escapeCsvField(item.title),
    escapeCsvField(item.caption),
    escapeCsvField((item.hashtags ?? []).join(' ')),
    item.posted ? 'Published' : 'Draft',
    escapeCsvField(item.imageUrl ?? ''),
    escapeCsvField(item.videoUrl ?? ''),
  ]);

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const bom = '\uFEFF';
  const blob = new Blob([bom + csv], { type: 'text/csv;charset=utf-8;' });
  const prefix = businessName ? businessName.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase() : 'calendar';
  triggerDownload(blob, `${prefix}_content_calendar_${new Date().toISOString().slice(0, 10)}.csv`);
}

function exportAsJSON(items: ContentItem[], businessName?: string) {
  const sorted = [...items].sort((a, b) => {
    const da = a.scheduledFor ? new Date(a.scheduledFor).getTime() : Infinity;
    const db = b.scheduledFor ? new Date(b.scheduledFor).getTime() : Infinity;
    return da - db;
  });

  const data = sorted.map((item) => ({
    date: formatScheduledDate(item.scheduledFor),
    time: formatScheduledTime(item.scheduledFor),
    scheduledFor: item.scheduledFor,
    platform: item.platform,
    contentType: item.contentType,
    title: item.title,
    caption: item.caption,
    hashtags: item.hashtags ?? [],
    status: item.posted ? 'published' : 'draft',
    imageUrl: item.imageUrl ?? null,
    videoUrl: item.videoUrl ?? null,
  }));

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const prefix = businessName ? businessName.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase() : 'calendar';
  triggerDownload(blob, `${prefix}_content_calendar_${new Date().toISOString().slice(0, 10)}.json`);
}

function CalendarDownloadMenu({ items, businessName }: { items: ContentItem[]; businessName?: string }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  if (items.length === 0) return null;

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="px-3 py-1 border border-gray-300 dark:border-slate-600 rounded text-sm hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-900 dark:text-slate-100 flex items-center gap-1.5"
        title="Download calendar"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
        </svg>
        Download
      </button>
      {open && (
        <div className="absolute right-0 mt-1 w-52 rounded-xl bg-white dark:bg-slate-800 shadow-xl ring-1 ring-black/10 dark:ring-white/10 z-50 py-1 text-sm">
          <button
            type="button"
            className="w-full text-left px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-slate-700 text-gray-800 dark:text-slate-200 flex items-center gap-2.5"
            onClick={() => { exportAsCSV(items, businessName); setOpen(false); notify.success('CSV downloaded'); }}
          >
            <svg className="w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span>
              <span className="font-medium">CSV spreadsheet</span>
              <span className="block text-xs text-gray-500 dark:text-slate-400">Excel, Google Sheets</span>
            </span>
          </button>
          <button
            type="button"
            className="w-full text-left px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-slate-700 text-gray-800 dark:text-slate-200 flex items-center gap-2.5"
            onClick={() => { exportAsJSON(items, businessName); setOpen(false); notify.success('JSON downloaded'); }}
          >
            <svg className="w-4 h-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
            </svg>
            <span>
              <span className="font-medium">JSON data</span>
              <span className="block text-xs text-gray-500 dark:text-slate-400">Developers, automation</span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

interface ContentCalendarProps {
  clientId: string;
  contentItems: ContentItem[];
  onContentUpdated?: () => void;
  canEdit?: boolean;
  languages?: string[];
  defaultLanguage?: string;
  platformStrategies?: Record<string, PlatformStrategy> | null;
  /** Pre-suggested geography/market lines for AI image generation */
  aiImageBrandHint?: string;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PLATFORM_COLORS: Record<string, string> = {
  instagram: 'bg-pink-100 text-pink-800',
  facebook: 'bg-blue-100 text-blue-800',
  tiktok: 'bg-gray-900 text-white',
  twitter: 'bg-sky-100 text-sky-800',
  linkedin: 'bg-blue-200 text-blue-900',
  youtube: 'bg-red-100 text-red-900',
};

/** Human-readable badge for AI-assigned content formats (ContentItem.contentType). */
function contentFormatBadgeLabel(contentType: string | undefined): string | null {
  if (!contentType || contentType === 'post') return null;
  const map: Record<string, string> = {
    image_post: 'Image',
    reel: 'Reel',
    carousel: 'Carousel',
    story: 'Story',
    text_post: 'Text',
    video: 'Video',
  };
  return map[contentType] ?? contentType.replace(/_/g, ' ');
}

interface BrandVaultDefaultRow {
  id: string;
  type: string;
  name: string | null;
  url: string | null;
}

const VAULT_IMG_TYPES_DEFAULT = new Set(['image', 'logo', 'og-image', 'mood_board', 'style_reference', 'typography_sample', 'color_palette_export']);

function suggestedHeroVaultAsset(a: BrandVaultDefaultRow): boolean {
  if (!a.url?.trim()) return false;
  const t = (a.type ?? '').toLowerCase();
  if (t === 'video' || t === 'document') return false;
  if (VAULT_IMG_TYPES_DEFAULT.has(t)) return true;
  const base = a.url!.split('?')[0].toLowerCase();
  return /\.(png|jpe?g|gif|webp|svg|ico)(\?|$)/i.test(base);
}

function getWeekDates(from: Date): Date[] {
  const start = new Date(from);
  const day = start.getDay();
  start.setDate(start.getDate() - day);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

function getMonthDays(monthStart: Date): Date[] {
  const year = monthStart.getFullYear();
  const month = monthStart.getMonth();
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const startPad = first.getDay();
  const daysInMonth = last.getDate();
  const result: Date[] = [];
  for (let i = 0; i < startPad; i++) {
    const d = new Date(first);
    d.setDate(d.getDate() - (startPad - i));
    result.push(d);
  }
  for (let i = 1; i <= daysInMonth; i++) result.push(new Date(year, month, i));
  const remainder = 42 - result.length;
  for (let i = 1; i <= remainder; i++) result.push(new Date(year, month + 1, i));
  return result;
}

function formatDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATETIME_LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

/**
 * Parse schedule input for API storage.
 * - YYYY-MM-DD → local noon (calendar drag/drop day keys)
 * - YYYY-MM-DDTHH:mm → local wall time (datetime-local; never UTC)
 * - otherwise → ISO string with offset/Z
 */
function parseScheduleInputToDate(value: string): Date | null {
  const v = value.trim();
  if (!v) return null;

  const ymd = DATE_ONLY_RE.exec(v);
  if (ymd) {
    const y = parseInt(ymd[1]!, 10);
    const mo = parseInt(ymd[2]!, 10) - 1;
    const day = parseInt(ymd[3]!, 10);
    if (!y || mo < 0 || day < 1) return null;
    return new Date(y, mo, day, 12, 0, 0, 0);
  }

  const dtl = DATETIME_LOCAL_RE.exec(v);
  if (dtl) {
    const y = parseInt(dtl[1]!, 10);
    const mo = parseInt(dtl[2]!, 10) - 1;
    const day = parseInt(dtl[3]!, 10);
    const h = parseInt(dtl[4]!, 10);
    const min = parseInt(dtl[5]!, 10);
    const sec = dtl[6] != null ? parseInt(dtl[6], 10) : 0;
    if (!y || mo < 0 || day < 1 || h > 23 || min > 59 || sec > 59) return null;
    const d = new Date(y, mo, day, h, min, sec, 0);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const parsed = new Date(v);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Convert ISO or datetime-local value to API ISO string. Date-only keys use local noon. */
function toScheduledForApi(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  const d = parseScheduleInputToDate(value);
  return d ? d.toISOString() : null;
}

/** Format stored ISO for datetime-local input (YYYY-MM-DDTHH:mm). */
function toDatetimeLocalInputValue(iso: string | null | undefined): string {
  if (!iso?.trim()) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day}T${h}:${min}`;
}

function normalizeDatetimeLocalOrIso(scheduledFor: string | undefined): string | undefined {
  const iso = toScheduledForApi(scheduledFor);
  if (iso) return iso;
  if (!scheduledFor?.trim()) return undefined;
  return scheduledFor.trim();
}

interface SocialConnection {
  id: string;
  platform: string;
  accountName: string;
  tokenStatus: string;
}

type ViewMode = 'week' | 'month' | 'agenda';

function useDefaultAgendaOnMobile(): ViewMode {
  // Always start with 'week' so server and client initial render match (no hydration mismatch).
  // After mount, check the real viewport and switch to 'agenda' on narrow screens.
  const [mode, setMode] = useState<ViewMode>('week');
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const on = () => setMode(mq.matches ? 'agenda' : 'week');
    on(); // apply immediately after mount
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return mode;
}
function firstLinePreview(item: ContentItem): string {
  const fromCaption = (item.caption || '').split('\n').map((l) => l.trim()).find(Boolean);
  const raw = fromCaption || item.title || item.contentType || '';
  return raw.length > 40 ? `${raw.slice(0, 40)}…` : raw;
}

export function ContentCalendar({
  clientId,
  contentItems,
  onContentUpdated,
  canEdit = true,
  languages,
  defaultLanguage,
  platformStrategies,
  aiImageBrandHint = "",
}: ContentCalendarProps) {
  const apiFetch = useDashboardFetch();
  const searchParams = useSearchParams();
  const highlightParam = searchParams.get('highlight');
  const campaignParam = searchParams.get('campaign');
  const openedHighlightRef = useRef<string | null>(null);
  const narrowDefault = useDefaultAgendaOnMobile();
  // todayKey is undefined until after hydration to prevent SSR/client date mismatch.
  const [todayKey, setTodayKey] = useState<string | undefined>(undefined);
  useEffect(() => { setTodayKey(formatDayKey(new Date())); }, []);
  const [viewModeUser, setViewModeUser] = useState<ViewMode | null>(null);
  const viewMode = viewModeUser ?? narrowDefault;
  const setViewMode = (v: ViewMode) => setViewModeUser(v);
  const [weekStart, setWeekStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - d.getDay());
    return d;
  });
  const [monthStart, setMonthStart] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d;
  });
  const [previewItem, setPreviewItem] = useState<ContentItem | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [editCaption, setEditCaption] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editVideoUrl, setEditVideoUrl] = useState('');
  const [scheduleDate, setScheduleDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [connections, setConnections] = useState<SocialConnection[]>([]);
  const [connectionsLoading, setConnectionsLoading] = useState(false);
  const [selectedConnectionId, setSelectedConnectionId] = useState('');
  const [needsApproval, setNeedsApproval] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishStatus, setPublishStatus] = useState<string | null>(null);
  const [platformFilter, setPlatformFilter] = useState<string | null>(null);
  const [campaignFilter, setCampaignFilter] = useState<string | null>(null);
  const [campaignNames, setCampaignNames] = useState<Record<string, string>>({});
  const [deletedIds, setDeletedIds] = useState<Set<string>>(new Set());
  const [suggestedImagePrompt, setSuggestedImagePrompt] = useState<string>('');
  const [rewriteBusy, setRewriteBusy] = useState(false);
  const [repurposeOpen, setRepurposeOpen] = useState(false);
  const [repurposeBusy, setRepurposeBusy] = useState(false);
  const [repurposeTargets, setRepurposeTargets] = useState<string[]>(['linkedin', 'twitter']);
  const [versionSummaries, setVersionSummaries] = useState<{ version: number; caption: string }[]>([]);
  const [scheduleRecurrence, setScheduleRecurrence] = useState<string>('none');
  const [studioPrefillPrompt, setStudioPrefillPrompt] = useState<string | undefined>(undefined);

  const { data: brandVaultDefaults = [] } = useQuery<BrandVaultDefaultRow[]>({
    queryKey: queryKeys.brandAssetDefaults(clientId),
    queryFn: async () => {
      const r = await apiFetch(`/api/clients/${clientId}/brand-assets/defaults`);
      if (!r.ok) return [];
      const data: unknown = await r.json().catch(() => []);
      return Array.isArray(data) ? (data as BrandVaultDefaultRow[]) : [];
    },
    enabled: Boolean(canEdit && previewItem && !(editImageUrl ?? '').trim()),
  });

  const usableDefaultVaultImages = useMemo(
    () => brandVaultDefaults.filter((a) => suggestedHeroVaultAsset(a)),
    [brandVaultDefaults],
  );

  // Clear optimistic deletions when the parent refetches and gives us a fresh list.
  useEffect(() => {
    setDeletedIds(new Set());
  }, [contentItems]);

  const filteredItems = useMemo(() => {
    let visible = deletedIds.size > 0 ? contentItems.filter((i) => !deletedIds.has(i.id)) : contentItems;
    if (platformFilter) {
      const pf = platformFilter.toLowerCase();
      visible = visible.filter((i) => i.platform.toLowerCase() === pf);
    }
    if (campaignFilter) {
      visible = visible.filter((i) => i.campaignRequirementId === campaignFilter);
    }
    return visible;
  }, [contentItems, platformFilter, campaignFilter, deletedIds]);

  const uniquePlatforms = useMemo(() => {
    const s = new Set(contentItems.map((i) => i.platform.toLowerCase()));
    return Array.from(s).sort();
  }, [contentItems]);

  const uniqueCampaignIds = useMemo(() => {
    const s = new Set(
      contentItems.map((i) => i.campaignRequirementId).filter((id): id is string => !!id),
    );
    return Array.from(s);
  }, [contentItems]);

  useEffect(() => {
    if (campaignParam) setCampaignFilter(campaignParam);
  }, [campaignParam]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefill =
      sessionStorage.getItem('sabuji_studio_prefill_prompt') ??
      sessionStorage.getItem('sabuji_studio_prefill_prompt_active');
    if (prefill) {
      sessionStorage.removeItem('sabuji_studio_prefill_prompt');
      sessionStorage.removeItem('sabuji_studio_prefill_prompt_active');
      setStudioPrefillPrompt(prefill);
    }
  }, []);

  useEffect(() => {
    if (uniqueCampaignIds.length === 0) return;
    apiFetch(`/api/clients/${clientId}/campaign-requirements`)
      .then(async (r) => {
        if (!r.ok) return;
        const data = await r.json();
        if (!Array.isArray(data)) return;
        const map: Record<string, string> = {};
        for (const c of data as { id: string; name: string }[]) {
          if (c.id && c.name) map[c.id] = c.name;
        }
        setCampaignNames(map);
      })
      .catch(() => {});
  }, [apiFetch, clientId, uniqueCampaignIds.length]);

  useEffect(() => {
    if (!previewItem) return;
    setConnectionsLoading(true);
    apiFetch(`/api/social/connections?clientId=${encodeURIComponent(clientId)}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list: SocialConnection[]) => {
        const usable = list.filter((c) => c.tokenStatus === 'active' || c.tokenStatus === 'expiring_soon');
        setConnections(usable);
        const match = usable.find(
          (c) => c.platform.toLowerCase() === previewItem.platform.toLowerCase(),
        );
        const preferred =
          previewItem.preferredSocialConnectionId &&
          usable.some((c) => c.id === previewItem.preferredSocialConnectionId)
            ? previewItem.preferredSocialConnectionId
            : '';
        const pick = (preferred ? usable.find((c) => c.id === preferred) : null) ?? match ?? usable[0];
        setSelectedConnectionId(pick?.id ?? '');
      })
      .catch(() => setConnections([]))
      .finally(() => setConnectionsLoading(false));
    // Fetch optimized AI image prompt
    apiFetch(`/api/clients/${clientId}/content/${previewItem.id}/suggest-image-prompt`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { suggestedPrompt?: string } | null) => {
        if (data?.suggestedPrompt) setSuggestedImagePrompt(data.suggestedPrompt);
        else setSuggestedImagePrompt('');
      })
      .catch(() => setSuggestedImagePrompt(''));
  }, [clientId, previewItem, apiFetch]);

  const openPreview = (item: ContentItem) => {
    setPreviewItem(item);
    setEditCaption(item.caption);
    setEditTitle(item.title);
    setEditImageUrl(item.imageUrl || '');
    setEditVideoUrl(item.videoUrl || '');
    setScheduleDate(toDatetimeLocalInputValue(item.scheduledFor));
    const rr = item.recurrenceRule?.trim();
    setScheduleRecurrence(rr === 'weekly' || rr === 'biweekly' || rr === 'monthly' ? rr : 'none');
  };

  useEffect(() => {
    if (!highlightParam || contentItems.length === 0) return;
    if (openedHighlightRef.current === highlightParam) return;
    const found = contentItems.find((i) => i.id === highlightParam);
    if (found) {
      openedHighlightRef.current = highlightParam;
      setPreviewItem(found);
      setEditCaption(found.caption);
      setEditTitle(found.title);
      setEditImageUrl(found.imageUrl || '');
      setEditVideoUrl(found.videoUrl || '');
      setScheduleDate(toDatetimeLocalInputValue(found.scheduledFor));
      const rr = found.recurrenceRule?.trim();
      setScheduleRecurrence(rr === 'weekly' || rr === 'biweekly' || rr === 'monthly' ? rr : 'none');
    }
  }, [highlightParam, contentItems]);

  useEffect(() => {
    if (!previewItem?.id) {
      setVersionSummaries([]);
      return;
    }
    let cancelled = false;
    void apiFetch(`/api/clients/${clientId}/content/${previewItem.id}/versions`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { versions?: Array<{ version: number; caption: string }> } | null) => {
        if (cancelled || !d?.versions?.length) {
          if (!cancelled) setVersionSummaries([]);
          return;
        }
        setVersionSummaries(
          [...d.versions]
            .sort((a, b) => b.version - a.version)
            .slice(0, 4)
            .map((v) => ({ version: v.version, caption: v.caption }))
        );
      })
      .catch(() => {
        if (!cancelled) setVersionSummaries([]);
      });
    return () => {
      cancelled = true;
    };
  }, [previewItem?.id, clientId, apiFetch]);

  const handleMoveToDate = async (itemId: string, dateKey: string) => {
    if (!dateKey || !itemId) return;
    try {
      const res = await apiFetch(`/api/clients/${clientId}/content/${itemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scheduledFor: toScheduledForApi(dateKey) }),
      });
      if (res.ok) {
        setScheduleDate(dateKey);
        onContentUpdated?.();
        notify.success('Moved to new date');
      } else {
        const data = await res.json().catch(() => ({}));
        notify.error(parseApiError(res, data));
      }
    } catch {
      notify.error('Failed to move item');
    }
  };

  const saveEdits = async () => {
    if (!previewItem) return;
    setSaving(true);
    try {
      const res = await apiFetch(
        `/api/clients/${clientId}/content/${previewItem.id}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            caption: editCaption,
            title: editTitle,
            imageUrl: editImageUrl.trim() || null,
            videoUrl: editVideoUrl.trim() || null,
            scheduledFor: toScheduledForApi(scheduleDate),
            recurrenceRule: scheduleRecurrence === 'none' ? null : scheduleRecurrence,
            preferredSocialConnectionId: selectedConnectionId.trim()
              ? selectedConnectionId.trim()
              : null,
          }),
        }
      );
      if (res.ok) {
        setPreviewItem(null);
        onContentUpdated?.();
        notify.success('Content saved');
      } else {
        const data = await res.json().catch(() => ({}));
        notify.error(parseApiError(res, data));
      }
    } catch {
      notify.error('Network error saving content');
    } finally {
      setSaving(false);
    }
  };

  const publishItem = async () => {
    if (!previewItem) return;
    setSaving(true);
    try {
      const res = await apiFetch(
        `/api/clients/${clientId}/content/${previewItem.id}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ posted: true }),
        }
      );
      if (res.ok) {
        setPreviewItem(null);
        onContentUpdated?.();
        notify.success('Marked as posted');
      } else {
        const data = await res.json().catch(() => ({}));
        notify.error(parseApiError(res, data));
      }
    } catch {
      notify.error('Network error updating content');
    } finally {
      setSaving(false);
    }
  };

  const rewriteCaption = async (style: 'shorter' | 'punchier' | 'add_cta' | 'localize') => {
    if (!previewItem) return;
    const prev = editCaption;
    setRewriteBusy(true);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/content/${previewItem.id}/rewrite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ style }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify.error(parseApiError(res, data));
        return;
      }
      const nextCaption = typeof data.caption === 'string' ? data.caption : '';
      if (nextCaption) {
        setEditCaption(nextCaption);
        notify.success('Caption updated', {
          action: { label: 'Undo', onClick: () => setEditCaption(prev) },
        });
      } else notify.error('Empty rewrite response');
    } catch {
      notify.error('Rewrite failed');
    } finally {
      setRewriteBusy(false);
    }
  };

  const runRepurpose = async () => {
    if (!previewItem || repurposeTargets.length === 0) return;
    setRepurposeBusy(true);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/content/${previewItem.id}/repurpose`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetPlatforms: repurposeTargets,
          autoCreate: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify.error(parseApiError(res, data));
        return;
      }
      const n =
        typeof data.createdCount === 'number'
          ? data.createdCount
          : typeof data.created === 'number'
            ? data.created
            : Array.isArray(data.items)
              ? data.items.length
              : repurposeTargets.length;
      notify.success(`Created ${n} repurposed variant(s)`);
      setRepurposeOpen(false);
      onContentUpdated?.();
    } catch {
      notify.error('Repurpose failed');
    } finally {
      setRepurposeBusy(false);
    }
  };

  const quickDeleteItem = async (item: ContentItem) => {
    const pid = item.id;
    // Optimistically hide the card immediately.
    setDeletedIds((prev) => new Set([...prev, pid]));
    if (previewItem?.id === pid) setPreviewItem(null);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/content/${pid}`, { method: 'DELETE' });
      if (res.ok) {
        onContentUpdated?.();
        notify.success('Post deleted', {
          duration: 8000,
          action: {
            label: 'Undo',
            onClick: async () => {
              const undo = await apiFetch(`/api/clients/${clientId}/content/${pid}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ restore: true }),
              });
              if (undo.ok) {
                setDeletedIds((prev) => { const n = new Set(prev); n.delete(pid); return n; });
                onContentUpdated?.();
                notify.success('Restored');
              } else {
                notify.error('Could not undo — restore from Settings → Trash');
              }
            },
          },
        });
      } else {
        // Roll back the optimistic removal.
        setDeletedIds((prev) => { const n = new Set(prev); n.delete(pid); return n; });
        const data = await res.json().catch(() => ({}));
        notify.error(parseApiError(res, data));
      }
    } catch {
      setDeletedIds((prev) => { const n = new Set(prev); n.delete(pid); return n; });
      notify.error('Delete failed');
    }
  };

  const softDeleteItem = async () => {
    if (!previewItem) return;
    const pid = previewItem.id;
    setSaving(true);
    setDeletedIds((prev) => new Set([...prev, pid]));
    setPreviewItem(null);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/content/${pid}`, { method: 'DELETE' });
      if (res.ok) {
        onContentUpdated?.();
        notify.success('Post deleted', {
          duration: 8000,
          action: {
            label: 'Undo',
            onClick: async () => {
              const undo = await apiFetch(`/api/clients/${clientId}/content/${pid}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ restore: true }),
              });
              if (undo.ok) {
                setDeletedIds((prev) => { const n = new Set(prev); n.delete(pid); return n; });
                onContentUpdated?.();
                notify.success('Restored');
              } else {
                notify.error('Could not undo — restore from Settings → Trash');
              }
            },
          },
        });
      } else {
        // Roll back optimistic removal.
        setDeletedIds((prev) => { const n = new Set(prev); n.delete(pid); return n; });
        const data = await res.json().catch(() => ({}));
        notify.error(parseApiError(res, data));
      }
    } catch {
      setDeletedIds((prev) => { const n = new Set(prev); n.delete(pid); return n; });
      notify.error('Delete failed');
    } finally {
      setSaving(false);
    }
  };

  const publishToPlatform = async (scheduledFor?: string) => {
    if (!previewItem || !selectedConnectionId) return;
    setPublishing(true);
    setPublishStatus(null);
    const scheduleMs = scheduledFor
      ? new Date(normalizeDatetimeLocalOrIso(scheduledFor) ?? scheduledFor).getTime()
      : 0;
    const isFutureSchedule = !!scheduledFor && scheduleMs > Date.now();
    try {
      const body: { contentItemId: string; connectionId: string; scheduledFor?: string; needsApproval?: boolean } = {
        contentItemId: previewItem.id,
        connectionId: selectedConnectionId,
      };
      if (scheduledFor) body.scheduledFor = normalizeDatetimeLocalOrIso(scheduledFor) ?? scheduledFor;
      if (needsApproval) body.needsApproval = true;
      const res = await apiFetch('/api/social/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const contentStatus =
          typeof data.contentStatus === 'string' ? data.contentStatus.toLowerCase() : null;
        const scheduled =
          contentStatus === 'scheduled' || (contentStatus !== 'publishing' && isFutureSchedule);
        const st = data.status ?? (scheduled ? 'scheduled' : 'queued');
        if (st !== 'awaiting_approval' && !scheduled) {
          await apiFetch(`/api/clients/${clientId}/content/${previewItem.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'publishing', publishError: null }),
          }).catch(() => {});
        }
        setPublishStatus(
          st === 'awaiting_approval'
            ? 'Awaiting client approval'
            : scheduled
              ? 'Scheduled for publish'
              : 'Publishing… check the outbox',
        );
        if (st !== 'awaiting_approval') setTimeout(() => onContentUpdated?.(), 1500);
      } else {
        setPublishStatus(parseApiError(res, data));
      }
    } finally {
      setPublishing(false);
    }
  };

  const weekDates = useMemo(() => getWeekDates(weekStart), [weekStart]);
  const monthDays = useMemo(() => getMonthDays(monthStart), [monthStart]);
  const itemsByDay = useMemo(() => {
    const map: Record<string, ContentItem[]> = {};
    filteredItems.forEach((item) => {
      const key = item.scheduledFor
        ? formatDayKey(new Date(item.scheduledFor))
        : 'unscheduled';
      if (!map[key]) map[key] = [];
      map[key].push(item);
    });
    return map;
  }, [filteredItems]);

  const agendaDays = useMemo(() => {
    const keys = new Set<string>();
    filteredItems.forEach((i) =>
      keys.add(i.scheduledFor ? formatDayKey(new Date(i.scheduledFor)) : 'unscheduled')
    );
    return [...keys]
      .sort((a, b) => {
        if (a === 'unscheduled') return 1;
        if (b === 'unscheduled') return -1;
        return a.localeCompare(b);
      })
      .map((key) => ({ key, items: itemsByDay[key] || [] }));
  }, [filteredItems, itemsByDay]);

  const createBlankPost = async (dateKey: string) => {
    try {
      const res = await apiFetch(`/api/clients/${clientId}/content`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          blankDraft: true,
          platform: platformFilter ?? 'instagram',
          scheduledFor: toScheduledForApi(dateKey),
          title: 'Draft',
          caption: '',
        }),
      });
      if (res.ok) {
        onContentUpdated?.();
        notify.success('Draft created');
      } else {
        const data = await res.json().catch(() => ({}));
        notify.error(parseApiError(res, data));
      }
    } catch {
      notify.error('Failed to create draft');
    }
  };

  const goPrev = () => {
    if (viewMode === 'agenda') return;
    if (viewMode === 'week') {
      const next = new Date(weekStart);
      next.setDate(next.getDate() - 7);
      setWeekStart(next);
    } else {
      const next = new Date(monthStart.getFullYear(), monthStart.getMonth() - 1, 1);
      setMonthStart(next);
    }
  };

  const goNext = () => {
    if (viewMode === 'agenda') return;
    if (viewMode === 'week') {
      const next = new Date(weekStart);
      next.setDate(next.getDate() + 7);
      setWeekStart(next);
    } else {
      const next = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1);
      setMonthStart(next);
    }
  };

  const handleDragStart = (e: React.DragEvent, itemId: string) => {
    setDraggingId(itemId);
    e.dataTransfer.setData('text/plain', itemId);
    e.dataTransfer.effectAllowed = 'move';
  };
  const handleDragEnd = () => setDraggingId(null);
  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; };
  const handleDrop = async (e: React.DragEvent, targetDateKey: string) => {
    e.preventDefault();
    setDraggingId(null);
    const itemId = e.dataTransfer.getData('text/plain');
    if (!itemId || targetDateKey === 'unscheduled') return;
    try {
      const res = await apiFetch(`/api/clients/${clientId}/content/${itemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scheduledFor: toScheduledForApi(targetDateKey) }),
      });
      if (res.ok) {
        onContentUpdated?.();
      } else {
        const data = await res.json().catch(() => ({}));
        notify.error(parseApiError(res, data));
      }
    } catch {
      notify.error('Failed to reschedule content');
    }
  };

  const renderDayCell = (d: Date, items: ContentItem[], isMonthView: boolean) => {
    const key = formatDayKey(d);
    const isToday = todayKey === key;
    const isCurrentMonth = !isMonthView || d.getMonth() === monthStart.getMonth();
    return (
      <div
        key={key}
        onDragOver={handleDragOver}
        onDrop={(e) => handleDrop(e, key)}
        className={`group/cell p-2 border rounded-lg ${isMonthView ? 'min-h-[80px]' : 'min-h-[120px]'} ${
          isToday ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30' : 'border-gray-200 dark:border-slate-700'
        } ${!isCurrentMonth && isMonthView ? 'bg-gray-50 dark:bg-slate-950 opacity-70' : ''}`}
      >
        <div className="flex items-center justify-between gap-1 mb-2">
          <p className="text-xs font-medium text-gray-600 dark:text-slate-400">
            {d.getMonth() + 1}/{d.getDate()}
          </p>
          {canEdit && (
            <button
              type="button"
              title="New draft on this day"
              onClick={(e) => {
                e.stopPropagation();
                void createBlankPost(key);
              }}
              className="min-h-8 min-w-8 flex items-center justify-center rounded-lg text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-lg font-light leading-none opacity-100 md:opacity-0 md:group-hover/cell:opacity-100"
            >
              +
            </button>
          )}
        </div>
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.id} className="relative group/card">
              <button
                type="button"
                draggable
                onDragStart={(e) => handleDragStart(e, item.id)}
                onDragEnd={handleDragEnd}
                onClick={() => openPreview(item)}
                className={`w-full text-left text-xs p-2 rounded truncate cursor-grab active:cursor-grabbing ${
                  PLATFORM_COLORS[item.platform.toLowerCase()] || 'bg-gray-100 text-gray-800 dark:bg-slate-800 dark:text-slate-200'
                } hover:opacity-90 ${draggingId === item.id ? 'opacity-60' : ''}`}
                title={item.title || item.caption}
              >
                <span className="flex items-center gap-1 flex-wrap pr-4">
                  <span className="font-medium capitalize">{item.platform}</span>
                  {contentFormatBadgeLabel(item.contentType) && (
                    <span className="text-[9px] uppercase tracking-wide px-1 py-0.5 rounded bg-white/80 dark:bg-slate-900/90 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700">
                      {contentFormatBadgeLabel(item.contentType)}
                    </span>
                  )}
                </span>
                <span className="block text-[10px] opacity-90 truncate">{firstLinePreview(item)}</span>
                {item.posted && ' ✓'}
              </button>
              {canEdit && !item.posted && (
                <button
                  type="button"
                  title="Delete post"
                  onClick={(e) => { e.stopPropagation(); void quickDeleteItem(item); }}
                  className="absolute top-0.5 right-0.5 opacity-0 group-hover/card:opacity-100 transition-opacity w-4 h-4 flex items-center justify-center rounded bg-black/20 hover:bg-red-500/80 text-white text-[10px] leading-none"
                  aria-label="Delete post"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-lg shadow p-6">
      <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-slate-100">Content calendar</h2>
        <div className="flex gap-2 items-center">
          <span className="text-sm text-gray-500 dark:text-slate-400">View:</span>
          <button
            onClick={() => setViewMode('week')}
            className={`px-3 py-1 rounded text-sm ${viewMode === 'week' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200' : 'border border-gray-300 dark:border-slate-600 hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-900 dark:text-slate-100'}`}
          >
            Week
          </button>
          <button
            onClick={() => setViewMode('month')}
            className={`px-3 py-1 rounded text-sm ${viewMode === 'month' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200' : 'border border-gray-300 dark:border-slate-600 hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-900 dark:text-slate-100'}`}
          >
            Month
          </button>
          <button
            onClick={() => setViewMode('agenda')}
            className={`px-3 py-1 rounded text-sm ${viewMode === 'agenda' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200' : 'border border-gray-300 dark:border-slate-600 hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-900 dark:text-slate-100'}`}
          >
            Agenda
          </button>
          <button
            onClick={goPrev}
            disabled={viewMode === 'agenda'}
            className="px-3 py-1 border border-gray-300 dark:border-slate-600 rounded hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-900 dark:text-slate-100 disabled:opacity-40"
          >
            ← Prev
          </button>
          <button
            onClick={goNext}
            disabled={viewMode === 'agenda'}
            className="px-3 py-1 border border-gray-300 dark:border-slate-600 rounded hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-900 dark:text-slate-100 disabled:opacity-40"
          >
            Next →
          </button>
          <div className="w-px h-5 bg-gray-200 dark:bg-slate-700 mx-0.5" />
          <CalendarDownloadMenu items={filteredItems} />
        </div>
      </div>
      {viewMode === 'agenda' ? (
        <div className="mt-4 space-y-8">
          {agendaDays.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-slate-400">Nothing scheduled.</p>
          ) : (
            agendaDays.map(({ key, items }) => (
              <div key={key}>
                <h3 className="text-sm font-semibold text-gray-900 dark:text-slate-100 mb-3 sticky top-16 bg-white/95 dark:bg-slate-900/95 py-1 z-10">
                  {key === 'unscheduled'
                    ? 'Unscheduled drafts'
                    : new Date(`${key}T12:00:00`).toLocaleDateString(undefined, {
                        weekday: 'long',
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                </h3>
                <ul className="space-y-3">
                  {items.map((item) => (
                    <li key={item.id} className="relative group/agendacard">
                      <button
                        type="button"
                        draggable={viewMode !== 'agenda'}
                        onDragStart={(e) => handleDragStart(e, item.id)}
                        onDragEnd={handleDragEnd}
                        onClick={() => openPreview(item)}
                        className={`w-full text-left rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm pr-10 ${
                          PLATFORM_COLORS[item.platform.toLowerCase()] ||
                          'bg-white dark:bg-slate-900 text-gray-800 dark:text-slate-200'
                        }`}
                      >
                        <span className="font-medium capitalize">{item.platform}</span>
                        {item.posted && <span className="text-emerald-700 dark:text-emerald-400 text-xs ml-2">posted</span>}
                        <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                          {firstLinePreview(item)}
                        </span>
                        {(item.publishError ?? item.status) && (
                          <span className="block text-[10px] mt-2 text-red-700 dark:text-red-400 truncate">
                            {item.publishError || item.status}
                          </span>
                        )}
                      </button>
                      {canEdit && !item.posted && (
                        <button
                          type="button"
                          title="Delete post"
                          onClick={(e) => { e.stopPropagation(); void quickDeleteItem(item); }}
                          className="absolute top-3 right-3 opacity-0 group-hover/agendacard:opacity-100 transition-opacity w-6 h-6 flex items-center justify-center rounded-lg bg-black/10 hover:bg-red-500/80 text-current hover:text-white text-xs"
                          aria-label="Delete post"
                        >
                          ✕
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      ) : (
      <div className="grid grid-cols-7 gap-2">
        {DAYS.map((day) => (
          <div key={day} className="text-center text-sm font-medium text-gray-500 dark:text-slate-400 py-2">
            {day}
          </div>
        ))}
        {viewMode === 'week'
          ? weekDates.map((d) => renderDayCell(d, itemsByDay[formatDayKey(d)] || [], false))
          : monthDays.map((d) => renderDayCell(d, itemsByDay[formatDayKey(d)] || [], true))}
      </div>
      )}

      {(uniquePlatforms.length > 1 || uniqueCampaignIds.length > 0) && (
        <div className="flex flex-col gap-2 mt-3">
          {uniquePlatforms.length > 1 && (
            <div className="flex flex-wrap gap-1.5 items-center">
              <span className="text-xs font-medium text-gray-500 dark:text-slate-400">Platform:</span>
              <button
                type="button"
                onClick={() => setPlatformFilter(null)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  platformFilter === null ? 'bg-indigo-100 text-indigo-800 ring-1 ring-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-200 dark:ring-indigo-800' : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                All
              </button>
              {uniquePlatforms.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPlatformFilter(p)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-colors ${
                    platformFilter === p
                      ? `${PLATFORM_COLORS[p] ?? 'bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-slate-100'} ring-1 ring-slate-300 dark:ring-slate-600`
                      : `${PLATFORM_COLORS[p] ?? 'bg-gray-100 text-gray-800 dark:bg-slate-800 dark:text-slate-200'} opacity-80 hover:opacity-100`
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
          {uniqueCampaignIds.length > 0 && (
            <div className="flex flex-wrap gap-1.5 items-center">
              <span className="text-xs font-medium text-gray-500 dark:text-slate-400">Campaign:</span>
              <button
                type="button"
                onClick={() => setCampaignFilter(null)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  campaignFilter === null ? 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:ring-emerald-800' : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                All
              </button>
              {uniqueCampaignIds.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCampaignFilter(id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors max-w-[200px] truncate ${
                    campaignFilter === id
                      ? 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:ring-emerald-800'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                  title={campaignNames[id] ?? id}
                >
                  {campaignNames[id] ?? 'Campaign'}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {(itemsByDay['unscheduled'] ?? []).length > 0 && (
        <div className="mt-4 p-4 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-700">
          <h4 className="text-sm font-medium text-slate-800 dark:text-slate-200 mb-2">
            Unscheduled ({(itemsByDay['unscheduled'] ?? []).length})
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">Drag onto a day or click to edit.</p>
          <div className="flex flex-wrap gap-2">
            {(itemsByDay['unscheduled'] ?? []).map((item) => (
              <div key={item.id} className="relative group/unsched">
                <button
                  type="button"
                  draggable
                  onDragStart={(e) => handleDragStart(e, item.id)}
                  onDragEnd={handleDragEnd}
                  onClick={() => openPreview(item)}
                  className={`text-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 max-w-[220px] text-left truncate pr-6 ${
                    PLATFORM_COLORS[item.platform.toLowerCase()] || 'bg-white dark:bg-slate-900 text-gray-800 dark:text-slate-200'
                  }`}
                >
                  <span className="font-medium capitalize">{item.platform}</span>: {item.title || firstLinePreview(item)}
                </button>
                {canEdit && (
                  <button
                    type="button"
                    title="Delete post"
                    onClick={(e) => { e.stopPropagation(); void quickDeleteItem(item); }}
                    className="absolute top-0.5 right-0.5 opacity-0 group-hover/unsched:opacity-100 transition-opacity w-4 h-4 flex items-center justify-center rounded bg-black/20 hover:bg-red-500/80 text-white text-[10px] leading-none"
                    aria-label="Delete post"
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {contentItems.length === 0 ? (
        <div className="mt-6 p-6 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-700">
          <EmptyState
            embedded
            title="No content yet"
            description={
              canEdit
                ? 'Generate your first post or a week of content to get started.'
                : 'No scheduled content yet for this brand.'
            }
          />
          {canEdit && (
            <div className="flex flex-wrap justify-center gap-3 mt-4">
              <GenerateContentButton
                clientId={clientId}
                onCreated={() => onContentUpdated?.()}
                languages={languages}
                defaultLanguage={defaultLanguage}
                platformStrategies={platformStrategies}
                initialPrompt={studioPrefillPrompt}
              />
            </div>
          )}
        </div>
      ) : (
        <div className="mt-4 flex items-center gap-4">
          <p className="text-sm text-gray-500 dark:text-slate-400">
            {contentItems.length} item(s). {canEdit ? 'Generate more content from the strategy.' : 'View only.'}
          </p>
          {canEdit && (
            <GenerateContentButton
              clientId={clientId}
              onCreated={() => onContentUpdated?.()}
              languages={languages}
              defaultLanguage={defaultLanguage}
              platformStrategies={platformStrategies}
              initialPrompt={studioPrefillPrompt}
            />
          )}
        </div>
      )}

      {previewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2" onClick={() => setPreviewItem(null)}>
          <div
            className="bg-white dark:bg-slate-900 rounded-lg shadow-xl max-w-4xl w-full mx-2 max-h-[92vh] overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-gray-900 dark:text-slate-100 mb-2">Preview &amp; edit</h3>
            <p className="text-xs text-gray-500 dark:text-slate-400 mb-1 capitalize">
              {previewItem.platform}
              {contentFormatBadgeLabel(previewItem.contentType)
                ? ` · ${contentFormatBadgeLabel(previewItem.contentType)}`
                : previewItem.contentType && previewItem.contentType !== 'post'
                  ? ` · ${previewItem.contentType.replace(/_/g, ' ')}`
                  : ''}
            </p>
            {canEdit && ['reel', 'video'].includes(previewItem.contentType) && (
              <p className="text-xs text-violet-800 bg-violet-50 border border-violet-100 rounded-lg px-2 py-1.5 mb-4">
                This slot is planned as <strong>video</strong>. Add or generate a clip in &quot;Video URL&quot; below — short-form platforms need motion, not only a static image.
              </p>
            )}
            {canEdit && ['image_post', 'carousel'].includes(previewItem.contentType) && (
              <p className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-lg px-2 py-1.5 mb-4">
                This slot is planned as <strong>image / carousel</strong>. Attach a hero image or use AI image generation in the Image section.
              </p>
            )}
            {canEdit && previewItem.contentType === 'story' && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-2 py-1.5 mb-4">
                Story format — keep copy short; vertical imagery works best.
              </p>
            )}
            {canEdit && previewItem.contentType === 'text_post' && (
              <p className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-lg px-2 py-1.5 mb-4">
                Text-first post — optional image for engagement.
              </p>
            )}

            <div className="flex flex-col lg:flex-row gap-6 mb-4">
              <div className="flex-1 min-w-0 flex justify-center lg:justify-start">
                <SocialPostPreview
                  platform={previewItem.platform}
                  title={editTitle}
                  caption={editCaption}
                  hashtags={previewItem.hashtags}
                  imageUrl={editImageUrl || undefined}
                  videoUrl={editVideoUrl || undefined}
                  accountName={
                    connections.find((c) => c.id === selectedConnectionId)?.accountName ||
                    connections.find((c) => c.platform.toLowerCase() === previewItem.platform.toLowerCase())?.accountName
                  }
                />
              </div>
              <div className="flex-1 min-w-0 space-y-3">
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mt-2">Title</label>
            <input
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              readOnly={!canEdit}
              className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded mb-2 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
            />
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Caption</label>
              <textarea
                value={editCaption}
                onChange={(e) => setEditCaption(e.target.value)}
                readOnly={!canEdit}
                rows={4}
                placeholder="Write your post caption..."
                className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-blue-500 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500"
              />
              {canEdit && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {(
                    [
                      ['shorter', 'Shorter'],
                      ['punchier', 'Punchier'],
                      ['add_cta', 'Add CTA'],
                      ['localize', 'Localize'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      disabled={rewriteBusy}
                      onClick={() => void rewriteCaption(key)}
                      className="text-xs px-3 py-1.5 rounded-full border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100 disabled:opacity-50"
                    >
                      {rewriteBusy ? '…' : label}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={rewriteBusy}
                    onClick={() => setRepurposeOpen(true)}
                    className="text-xs px-3 py-1.5 rounded-full border border-violet-200 dark:border-violet-900 bg-violet-50 dark:bg-violet-950/60 text-violet-900 dark:text-violet-100 hover:bg-violet-100 disabled:opacity-50"
                  >
                    Repurpose
                  </button>
                </div>
              )}
              {canEdit && versionSummaries.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Versions</span>
                  <select
                    className="text-xs border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 bg-white dark:bg-slate-950"
                    defaultValue=""
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      const row = versionSummaries.find((x) => x.version === v);
                      if (row) setEditCaption(row.caption);
                      e.target.value = '';
                    }}
                  >
                    <option value="" disabled>
                      Restore previous…
                    </option>
                    {versionSummaries.map((v) => (
                      <option key={v.version} value={v.version}>
                        v{v.version}{' '}
                        {v.caption.slice(0, 52)}
                        {v.caption.length > 52 ? '…' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <p className="text-xs text-[var(--text-secondary)] mt-2">{editCaption.length} characters</p>
            </div>
            {canEdit && (
            <>
            {usableDefaultVaultImages.length > 0 && !(editImageUrl ?? '').trim() && (
              <div className="mb-4 p-3 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/35">
                <p className="text-sm font-medium text-emerald-900 dark:text-emerald-100 mb-1">Brand vault defaults available</p>
                <p className="text-xs text-emerald-800/85 dark:text-emerald-200/90 mb-2">
                  You marked these as default creatives. Click one to attach as the hero image (you can still change or remove it below).
                </p>
                <div className="flex flex-wrap gap-2 items-center">
                  {usableDefaultVaultImages.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => a.url && setEditImageUrl(a.url)}
                      title={a.name ?? a.type}
                      className="flex items-center gap-2 rounded-lg border border-emerald-300 dark:border-emerald-800 px-2 py-1 bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 text-xs text-emerald-900 dark:text-emerald-100"
                    >
                      {a.url?.match(/\.(png|jpe?g|gif|webp)/i) || VAULT_IMG_TYPES_DEFAULT.has(a.type?.toLowerCase() ?? '') ? (
                        <SafeImg src={a.url!} alt="" className="h-10 w-10 rounded object-cover border border-emerald-200 dark:border-emerald-800" />
                      ) : (
                        <span className="h-10 w-10 rounded bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center">{a.type}</span>
                      )}
                      Attach
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="mb-4">
              <MediaPicker
                clientId={clientId}
                value={editImageUrl}
                onChange={setEditImageUrl}
                accept="image"
                label="Image (optional)"
                placeholder="Select from library or paste URL"
                enableAiGenerate={canEdit}
                aiContextHint={suggestedImagePrompt || [editTitle, editCaption].filter(Boolean).join("\n")}
                aiBrandHint={aiImageBrandHint}
              />
            </div>
            <div className="mb-4">
              <MediaPicker
                clientId={clientId}
                value={editVideoUrl}
                onChange={setEditVideoUrl}
                accept="video"
                label="Video URL (optional)"
                placeholder="Select from library or paste URL"
                enableAiVideoGenerate={canEdit}
                aiContextHint={suggestedImagePrompt || [editTitle, editCaption].filter(Boolean).join("\n")}
                aiBrandHint={aiImageBrandHint}
                postPlatform={previewItem.platform}
              />
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Schedule date &amp; time</label>
              <p className="text-xs text-gray-500 dark:text-slate-400 mb-1">
                Calendar placement and platform publish time use this single datetime.
              </p>
              <input
                type="datetime-local"
                value={scheduleDate}
                onChange={(e) => setScheduleDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
              />
            </div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mt-1">Repeat (optional)</label>
            <select
              value={scheduleRecurrence}
              onChange={(e) => setScheduleRecurrence(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded mb-4 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 text-sm"
            >
              <option value="none">Does not repeat</option>
              <option value="weekly">Weekly</option>
              <option value="biweekly">Biweekly</option>
              <option value="monthly">Monthly</option>
            </select>
            </>
            )}
            {canEdit && !previewItem.posted && (
              <div className="border-t border-gray-200 dark:border-slate-700 pt-4 mt-4">
                <h4 className="text-sm font-medium text-gray-900 dark:text-slate-100 mb-2">Publish to platform</h4>
                {connectionsLoading ? (
                  <p className="text-sm text-gray-500 dark:text-slate-400">Loading connections…</p>
                ) : connections.length === 0 ? (
                  <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 px-3 py-2.5 text-sm text-amber-900 dark:text-amber-200">
                    No active social connection for this brand. Connect{' '}
                    <span className="font-medium">{previewItem.platform}</span>{' '}
                    (or refresh an expired token) in{' '}
                    <Link
                      href={`/dashboard/${encodeURIComponent(clientId)}/channels`}
                      className="underline font-medium hover:no-underline"
                    >
                      Channels → Connected Platforms
                    </Link>
                    , then retry publishing here.
                  </div>
                ) : (
                <>
                <p className="text-xs text-gray-500 dark:text-slate-400 mb-2">Schedule uses your browser timezone. For agency timezone, set it in Settings.</p>
                <label className="flex items-center gap-2 mb-2">
                  <input
                    type="checkbox"
                    checked={needsApproval}
                    onChange={(e) => setNeedsApproval(e.target.checked)}
                    className="rounded border-gray-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 dark:focus:ring-indigo-400 bg-white dark:bg-slate-800"
                  />
                  <span className="text-sm text-gray-700 dark:text-slate-300">Request client approval before publishing</span>
                </label>
                <select
                  value={selectedConnectionId}
                  onChange={(e) => setSelectedConnectionId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded mb-2 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
                >
                  {connections.map((c) => (
                    <option key={c.id} value={c.id}>{c.platform} · {c.accountName}</option>
                  ))}
                </select>
                <div className="flex flex-wrap gap-2 mb-2">
                  <button
                    type="button"
                    onClick={() => publishToPlatform()}
                    disabled={publishing}
                    className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
                  >
                    {publishing ? 'Queuing...' : 'Publish now'}
                  </button>
                  <button
                    type="button"
                    onClick={() => scheduleDate && publishToPlatform(scheduleDate)}
                    disabled={publishing || !scheduleDate}
                    className="px-3 py-1.5 text-sm border border-gray-300 dark:border-slate-600 rounded hover:bg-gray-50 dark:hover:bg-slate-800 disabled:opacity-50 text-gray-900 dark:text-slate-100"
                  >
                    Schedule publish
                  </button>
                </div>
                {publishStatus && <p className="text-sm text-gray-600 dark:text-slate-400">{publishStatus}</p>}
                </>
                )}
              </div>
            )}
            <div className="flex gap-2 justify-between flex-wrap mt-4">
              {canEdit && !previewItem.posted ? (
                <button
                  type="button"
                  onClick={() => void softDeleteItem()}
                  disabled={saving}
                  className="px-4 py-2 text-sm rounded border border-red-300 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40 disabled:opacity-50"
                >
                  Delete
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2 flex-wrap justify-end">
              <button type="button" onClick={() => setPreviewItem(null)} className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-900 dark:text-slate-100">
                Cancel
              </button>
              {canEdit && (
              <>
              <button type="button" onClick={saveEdits} disabled={saving} className="px-4 py-2 bg-gray-700 text-white rounded hover:bg-gray-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 disabled:opacity-50">
                {saving ? 'Saving...' : 'Save & schedule'}
              </button>
              {!previewItem.posted && (
                <button type="button" onClick={publishItem} disabled={saving} className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 dark:bg-slate-600 dark:hover:bg-slate-500 disabled:opacity-50" title="Mark as posted without sending to a platform">
                  {saving ? '...' : 'Mark as posted'}
                </button>
              )}
              </>
              )}
              </div>
            </div>
            {repurposeOpen && (
              <div
                className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
                onClick={() => {
                  if (!repurposeBusy) setRepurposeOpen(false);
                }}
              >
                <div
                  className="bg-white dark:bg-slate-900 rounded-xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-700 shadow-xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <h4 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">Repurpose caption</h4>
                  <p className="text-sm text-[var(--text-secondary)] mb-4">
                    AI will create fresh drafts per platform (~1 credit each).
                  </p>
                  <div className="flex flex-wrap gap-2 mb-4">
                    {['instagram', 'facebook', 'linkedin', 'twitter', 'tiktok', 'youtube'].map((p) => {
                      const checked = repurposeTargets.includes(p);
                      return (
                        <label
                          key={p}
                          className={`flex items-center gap-1.5 text-xs capitalize rounded-lg border px-2 py-1 cursor-pointer border-slate-200 dark:border-slate-700 ${
                            checked ? 'bg-indigo-50 dark:bg-indigo-950/50' : 'bg-transparent'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={repurposeBusy}
                            onChange={(ev) => {
                              setRepurposeTargets((prev) => {
                                if (ev.target.checked) return [...new Set([...prev, p])];
                                return prev.filter((x) => x !== p);
                              });
                            }}
                          />
                          {p}
                        </label>
                      );
                    })}
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg"
                      disabled={repurposeBusy}
                      onClick={() => setRepurposeOpen(false)}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="px-3 py-2 text-sm bg-violet-600 text-white rounded-lg disabled:opacity-50"
                      disabled={repurposeBusy || repurposeTargets.length === 0}
                      onClick={() => void runRepurpose()}
                    >
                      {repurposeBusy ? 'Working…' : 'Generate drafts'}
                    </button>
                  </div>
                </div>
              </div>
            )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
