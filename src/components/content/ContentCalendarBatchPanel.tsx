'use client';

import { useState, useMemo, useEffect } from 'react';
import { notify } from '@/lib/notify';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { parseApiError } from '@/lib/api-error';
import { LeanPromptPanel } from '@/components/content/LeanPromptPanel';
import { CreditCostHint } from '@/components/billing/CreditCostHint';
import { requestCreditTopUp } from '@/lib/billing/credit-topup-events';
import { useCreditCost } from '@/hooks/use-credit-cost';
import { normalizeLanguageCode, resolveLanguageOptions } from '@/lib/language-options';

const GEN_PLATFORMS = ['instagram', 'facebook', 'linkedin', 'twitter', 'tiktok', 'youtube'] as const;

type GenMode = 'recommended' | 'custom';

export interface PlatformStrategy {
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

export interface ContentCalendarBatchPanelProps {
  clientId: string;
  onCreated: () => void;
  languages?: string[];
  defaultLanguage?: string;
  platformStrategies?: Record<string, PlatformStrategy> | null;
  initialPrompt?: string;
}

export function ContentCalendarBatchPanel({
  clientId,
  onCreated,
  languages,
  defaultLanguage,
  platformStrategies,
  initialPrompt,
}: ContentCalendarBatchPanelProps) {
  const apiFetch = useDashboardFetch();
  const [loading, setLoading] = useState(false);
  const [batchLoading, setBatchLoading] = useState(false);
  const [error, setError] = useState('');
  const [platform, setPlatform] = useState<string>('instagram');

  const hasStrategy = !!(platformStrategies && Object.keys(platformStrategies).length > 0);
  const [mode, setMode] = useState<GenMode>(hasStrategy ? 'recommended' : 'custom');
  const [uiMode, setUiMode] = useState<'simple' | 'advanced'>('advanced');
  const [spreadDays, setSpreadDays] = useState<7 | 30>(7);
  const [autoGenerateMedia, setAutoGenerateMedia] = useState(false);

  const defaultSlots = useMemo<SlotOverride[]>(() => {
    if (!platformStrategies) return [];
    return Object.entries(platformStrategies)
      .filter(([, v]) => v && typeof v.postsPerWeek === 'number' && v.postsPerWeek > 0)
      .map(([p, v]) => ({ platform: p, postsPerWeek: v.postsPerWeek! }));
  }, [platformStrategies]);

  const [slots, setSlots] = useState<SlotOverride[]>(defaultSlots);
  useEffect(() => { setSlots(defaultSlots); }, [defaultSlots]);

  const singleCredit = useCreditCost("content", 1);
  const totalPosts = useMemo(() => {
    if (mode !== 'recommended') return 0;
    const weeks = Math.max(1, Math.ceil(spreadDays / 7));
    return slots.reduce((sum, s) => sum + s.postsPerWeek * weeks, 0);
  }, [mode, slots, spreadDays]);

  const postsForDays = (days: number) => {
    const weeks = Math.max(1, Math.ceil(days / 7));
    if (mode === "recommended" && slots.length > 0) {
      return Math.max(1, slots.reduce((sum, s) => sum + s.postsPerWeek * weeks, 0));
    }
    return 7 * weeks;
  };
  const weekCredit = useCreditCost("content", postsForDays(7));
  const monthCredit = useCreditCost("content", postsForDays(30));
  const recommendedCredit = useCreditCost("content", Math.max(1, totalPosts));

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
      .catch(() => {
        notify.error('Could not load brand blueprint');
      });
  }, [apiFetch, clientId]);

  const payloadBase = useMemo(
    () => ({ platform, contentType: 'post' as const, language }),
    [platform, language]
  );

  const handleGenerate = async () => {
    if (singleCredit.short) {
      requestCreditTopUp();
      return;
    }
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
      if (res.status === 402) requestCreditTopUp();
      const data = await res.json().catch(() => ({}));
      setError(parseApiError(res, data));
    } finally {
      setLoading(false);
    }
  };

  const handleBatchGenerate = async (days: number) => {
    const batchCredit =
      mode === "recommended" && slots.length > 0
        ? recommendedCredit
        : days <= 7
          ? weekCredit
          : monthCredit;
    if (batchCredit.short) {
      requestCreditTopUp();
      return;
    }
    setBatchLoading(true);
    setError('');
    const pollIntervalMs = 3000;
    const maxPolls = 400; // up to ~20 minutes for large batches
    try {
      let payload: Record<string, unknown>;
      if (mode === 'recommended' && slots.length > 0) {
        payload = { slots, spreadDays: days, useStrategy: true, language, autoGenerateMedia };
      } else {
        const weeks = Math.max(1, Math.ceil(days / 7));
        payload = { platform, count: 7 * weeks, spreadDays: days, language, autoGenerateMedia };
      }
      const res = await apiFetch(`/api/clients/${clientId}/content/batch-async`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const enqueue = (await res.json().catch(() => ({}))) as {
        jobId?: string;
        status?: string;
        error?: string;
        hint?: string;
      };
      if (!res.ok) {
        if (res.status === 402) requestCreditTopUp();
        const msg = parseApiError(res, enqueue);
        const hint = typeof enqueue?.hint === 'string' ? enqueue.hint : '';
        setError(hint ? `${msg} (${hint})` : msg);
        return;
      }
      if (!enqueue.jobId) {
        setError('Could not queue content generation. Please try again.');
        return;
      }

      for (let polls = 0; polls < maxPolls; polls += 1) {
        const jobRes = await apiFetch(`/api/clients/${clientId}/content/jobs/${enqueue.jobId}`);
        const job = (await jobRes.json().catch(() => ({}))) as {
          status?: string;
          createdCount?: number;
          errorMessage?: string | null;
        };
        if (!jobRes.ok) {
          setError(parseApiError(jobRes, job as { error?: string }));
          return;
        }
        const st = job.status ?? '';
        if (st === 'failed') {
          setError(job.errorMessage?.trim() || 'Content generation failed');
          return;
        }
        if (st === 'completed') {
          onCreated();
          const count = typeof job.createdCount === 'number' ? job.createdCount : totalPosts || undefined;
          notify.success(count ? `${count} posts generated` : 'Content batch generated');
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
        await new Promise((r) => setTimeout(r, pollIntervalMs));
      }
      setError(
        'Generation is still in progress and is taking longer than expected. Refresh the calendar in a few minutes — new posts will appear when the job finishes.',
      );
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
          <CreditCostHint action="content" count={Math.max(1, totalPosts)} />
          <button
            type="button"
            onClick={() => handleBatchGenerate(spreadDays)}
            disabled={batchLoading || slots.length === 0}
            className="w-full py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {batchLoading ? 'Generating… (may take several minutes)' : `Generate ${totalPosts} posts across ${slots.length} platform${slots.length !== 1 ? 's' : ''}`}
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
          <CreditCostHint action="content" count={1} />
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
