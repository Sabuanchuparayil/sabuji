'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { notify } from '@/lib/notify';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { messageFromApi } from '@/lib/errors';
import { CreditCostHint } from '@/components/billing/CreditCostHint';
import { requestCreditTopUp } from '@/lib/billing/credit-topup-events';
import { useCreditCost } from '@/hooks/use-credit-cost';
import { EmptyState } from '@/components/ui/EmptyState';
import { queryKeys } from '@/lib/query-client';

interface VoiceCheckResult {
  score: number;
  verdict: 'on_brand' | 'mostly_on_brand' | 'off_brand';
  issues?: Array<{ area: string; detail: string; suggestion: string }>;
  rewriteSuggestion?: string;
}

interface VoiceDna {
  voiceArchetype: string;
  toneAttributes: string[];
  vocabulary: { preferred: string[]; avoid: string[] };
  writingStyle: { sentenceLength: string; formality: number; emotion: number; technicality: number };
  contentDos: string[];
  contentDonts: string[];
  sampleHeadlines: string[];
  elevatorPitch: string;
}

export function BrandVoiceCard({ clientId, canEdit }: { clientId: string; canEdit: boolean }) {
  const apiFetch = useDashboardFetch();
  const voiceCredit = useCreditCost("brand_voice", 1);
  const queryClient = useQueryClient();
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voiceCheckOpen, setVoiceCheckOpen] = useState(false);
  const [checkText, setCheckText] = useState('');
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<VoiceCheckResult | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);

  const { data: voiceDna, isLoading: loading } = useQuery<VoiceDna | null>({
    queryKey: queryKeys.brandVoice(clientId),
    queryFn: async () => {
      try {
        const r = await apiFetch(`/api/clients/${clientId}/brand-voice`);
        if (!r.ok) return null;
        const d = await r.json();
        return d?.voiceDna ?? null;
      } catch (err) {
        console.error('[BrandVoiceCard] fetch error:', err);
        notify.error('Failed to load brand voice data');
        return null;
      }
    },
  });
  const setVoiceDna = (next: VoiceDna | null) =>
    queryClient.setQueryData(queryKeys.brandVoice(clientId), next);

  const scoreColor = (verdict: VoiceCheckResult['verdict']) => {
    if (verdict === 'on_brand') return 'text-emerald-600';
    if (verdict === 'mostly_on_brand') return 'text-amber-600';
    return 'text-rose-600';
  };

  const runVoiceCheck = async () => {
    if (checkText.trim().length < 5) return;
    setChecking(true);
    setCheckError(null);
    setCheckResult(null);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/voice-check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: checkText.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCheckError(typeof data?.error === 'string' ? data.error : 'Voice check failed');
        return;
      }
      setCheckResult(data as VoiceCheckResult);
    } catch {
      setCheckError('Network error');
    } finally {
      setChecking(false);
    }
  };

  const generate = async () => {
    if (voiceCredit.short) {
      requestCreditTopUp();
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/brand-voice`, { method: 'POST', headers: { 'Content-Type': 'application/json' } });
      if (res.ok) {
        const d = await res.json();
        setVoiceDna(d.voiceDna);
        notify.success('Brand Voice DNA extracted');
      } else {
        const data = await res.json().catch(() => ({} as { error?: string; code?: string }));
        if (res.status === 402) requestCreditTopUp();
        const msg = messageFromApi(res.status, data?.error, { code: data?.code });
        setError(msg);
        if (data?.code === 'AI_NOT_CONFIGURED' || /API|key|configure/i.test(msg)) {
          notify.error(msg, { description: 'Configure AI keys in API Interface settings.' });
        }
      }
    } catch {
      setError('Network error generating Brand Voice DNA');
    } finally { setGenerating(false); }
  };

  if (loading) return <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 animate-pulse h-48" />;

  if (!voiceDna) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-8 text-center space-y-2">
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <CreditCostHint action="brand_voice" />
        <EmptyState
          embedded
          icon={
            <svg className="w-7 h-7 text-violet-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
            </svg>
          }
          title="Brand Voice DNA"
          description="AI-analyze your content to extract a unique voice profile for consistent messaging."
          action={
            canEdit
              ? { label: generating ? 'Analyzing...' : 'Extract Voice DNA', onClick: () => void generate() }
              : undefined
          }
        />
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Brand Voice DNA</h3>
        {canEdit && (
          <div className="flex items-center gap-3">
            <CreditCostHint action="brand_voice" />
            <button onClick={generate} disabled={generating} className="text-xs text-indigo-600 hover:text-indigo-700 font-medium disabled:opacity-50">
              {generating ? 'Regenerating...' : 'Regenerate'}
            </button>
          </div>
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-violet-50 rounded-xl p-4 border border-violet-100">
          <p className="text-xs text-violet-500 font-medium uppercase tracking-wider mb-1">Voice archetype</p>
          <p className="text-lg font-bold text-violet-800">{voiceDna.voiceArchetype}</p>
        </div>
        <div className="bg-indigo-50 rounded-xl p-4 border border-indigo-100">
          <p className="text-xs text-indigo-500 font-medium uppercase tracking-wider mb-1">Elevator pitch</p>
          <p className="text-sm text-indigo-800">{voiceDna.elevatorPitch}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {voiceDna.toneAttributes?.map((t) => (
          <span key={t} className="px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-full text-xs font-medium">{t}</span>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Writing style</p>
          <div className="space-y-2">
            {Object.entries(voiceDna.writingStyle ?? {}).filter(([k]) => k !== 'sentenceLength').map(([key, val]) => (
              <div key={key}>
                <div className="flex justify-between text-xs mb-1"><span className="text-slate-500 dark:text-slate-400 capitalize">{key}</span><span className="text-slate-700 dark:text-slate-300 font-medium">{val}/10</span></div>
                <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5"><div className="h-1.5 rounded-full bg-indigo-500 dark:bg-indigo-400" style={{ width: `${(Number(val) / 10) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Vocabulary</p>
          <div className="space-y-2">
            <div><p className="text-xs text-emerald-600 font-medium mb-1">Preferred</p><div className="flex flex-wrap gap-1">{voiceDna.vocabulary?.preferred?.map((w) => <span key={w} className="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded text-xs">{w}</span>)}</div></div>
            <div><p className="text-xs text-rose-600 font-medium mb-1">Avoid</p><div className="flex flex-wrap gap-1">{voiceDna.vocabulary?.avoid?.map((w) => <span key={w} className="px-2 py-0.5 bg-rose-50 text-rose-700 rounded text-xs">{w}</span>)}</div></div>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100">
          <p className="text-xs text-emerald-600 font-medium mb-2">Do&apos;s</p>
          <ul className="space-y-1">{voiceDna.contentDos?.map((d, i) => <li key={i} className="text-xs text-emerald-800 flex items-start gap-1.5"><svg className="w-3 h-3 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>{d}</li>)}</ul>
        </div>
        <div className="bg-rose-50 rounded-xl p-4 border border-rose-100">
          <p className="text-xs text-rose-600 font-medium mb-2">Don&apos;ts</p>
          <ul className="space-y-1">{voiceDna.contentDonts?.map((d, i) => <li key={i} className="text-xs text-rose-800 flex items-start gap-1.5"><svg className="w-3 h-3 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>{d}</li>)}</ul>
        </div>
      </div>

      {voiceDna.sampleHeadlines?.length > 0 && (
        <div>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Sample headlines</p>
          <div className="space-y-1">{voiceDna.sampleHeadlines.map((h, i) => <p key={i} className="text-sm text-slate-600 dark:text-slate-400 italic">&ldquo;{h}&rdquo;</p>)}</div>
        </div>
      )}

      <div className="mt-6 border-t border-slate-200 dark:border-slate-700 pt-4">
        <button
          type="button"
          onClick={() => setVoiceCheckOpen((o) => !o)}
          className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2"
        >
          <span>Voice Check</span>
          <span className="text-slate-400 dark:text-slate-500 font-normal">{voiceCheckOpen ? '−' : '+'}</span>
        </button>
        {voiceCheckOpen && (
          <div className="mt-3 space-y-3">
            <textarea
              value={checkText}
              onChange={(e) => setCheckText(e.target.value)}
              placeholder="Paste your content here to check brand voice alignment..."
              className="w-full h-24 text-sm border border-slate-300 dark:border-slate-600 rounded-lg p-3 focus:ring-2 focus:ring-violet-500 dark:focus:ring-violet-400 dark:bg-slate-800 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500"
            />
            {checkError && <p className="text-sm text-rose-600">{checkError}</p>}
            <button
              type="button"
              onClick={() => void runVoiceCheck()}
              disabled={checking || checkText.trim().length < 5}
              className="px-4 py-2 bg-violet-600 text-white rounded-lg text-sm font-medium hover:bg-violet-700 disabled:opacity-50"
            >
              {checking ? 'Checking...' : 'Check Voice'}
            </button>
            {checkResult && (
              <div className="mt-3 p-4 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-bold text-slate-900 dark:text-slate-100">{checkResult.score}</span>
                  <span className={`text-sm font-medium ${scoreColor(checkResult.verdict)}`}>
                    {checkResult.verdict.replace(/_/g, ' ')}
                  </span>
                </div>
                {checkResult.issues?.map((issue, i) => (
                  <div key={i} className="mt-2 text-sm text-slate-700 dark:text-slate-300">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{issue.area}:</span> {issue.detail}
                    <p className="text-violet-600 text-xs mt-0.5">→ {issue.suggestion}</p>
                  </div>
                ))}
                {checkResult.rewriteSuggestion && (
                  <div className="mt-3 p-3 bg-violet-50 rounded-lg text-sm border border-violet-100">
                    <p className="font-medium text-violet-800 mb-1">Suggested rewrite:</p>
                    <p className="text-violet-950 whitespace-pre-wrap">{checkResult.rewriteSuggestion}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
