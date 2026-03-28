'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { parseApiError, toastApiError } from '@/lib/errors';

interface StrategyDisplayProps {
  clientId: string;
  canEdit?: boolean;
  autoGenerate?: boolean;
  strategy: {
    id: string;
    strategyTitle: string;
    executiveSummary: string;
    competitorAnalysis?: string;
    targetAudienceProfile?: string;
    contentThemes: string[];
    contentPillars?: Array<{ name: string; allocationPercent: number; description: string }>;
    keyMessages: string[];
    platformStrategies: Record<string, unknown>;
    budgetAllocation: Record<string, unknown>;
    expectedResults: Record<string, unknown>;
    implementationTimeline: string;
    keyMilestones: string[];
    predictions?: Array<{
      predictionType: string;
      timeframe: string;
      predictedValue: number;
      confidence: number;
    }>;
  } | null | undefined;
  onRegenerate?: () => void;
}

export function StrategyDisplay({
  clientId,
  strategy,
  onRegenerate,
  canEdit = true,
  autoGenerate = false,
}: StrategyDisplayProps) {
  const apiFetch = useDashboardFetch();
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState('');
  const [shareId, setShareId] = useState<string | null>(null);
  const [shareLoading, setShareLoading] = useState(false);
  const [autoTriggered, setAutoTriggered] = useState(false);

  useEffect(() => {
    if (!strategy?.id) return;
    apiFetch(`/api/clients/${clientId}/shares`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list: { id: string; resourceType: string; resourceId: string }[]) => {
        const s = list.find((x) => x.resourceType === 'strategy' && x.resourceId === strategy.id);
        setShareId(s ? s.id : null);
      })
      .catch((err) => {
        console.error('[StrategyDisplay] shares fetch error:', err);
        setShareId(null);
      });
  }, [clientId, strategy?.id, apiFetch]);

  const handleShareWithClient = async () => {
    if (!strategy?.id) return;
    setShareLoading(true);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/shares`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resourceType: 'strategy', resourceId: strategy.id, title: strategy.strategyTitle }),
      });
      if (res.ok) {
        const created = await res.json();
        setShareId(created.id);
        toast.success('Strategy shared with brand');
      } else {
        const data = await res.json().catch(() => ({}));
        toastApiError(res.status, data?.error);
      }
    } catch {
      toast.error('Network error while sharing strategy');
    } finally {
      setShareLoading(false);
    }
  };

  const handleUnshare = async () => {
    if (!shareId) return;
    setShareLoading(true);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/shares/${shareId}`, { method: 'DELETE' });
      if (res.ok) {
        setShareId(null);
        toast.success('Strategy unshared');
      } else {
        const data = await res.json().catch(() => ({}));
        toastApiError(res.status, data?.error);
      }
    } catch {
      toast.error('Network error while unsharing strategy');
    } finally {
      setShareLoading(false);
    }
  };

  const handleRegenerate = async () => {
    setRegenerating(true);
    setError('');
    try {
      const res = await apiFetch(`/api/clients/${clientId}/strategy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const msg = parseApiError(res, data);
        setError(msg);
        toast.error(msg);
        return;
      }
      onRegenerate?.();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to regenerate strategy';
      setError(msg);
      toast.error(msg);
    } finally {
      setRegenerating(false);
    }
  };

  useEffect(() => {
    if (autoGenerate && !strategy && canEdit && !autoTriggered && !regenerating) {
      setAutoTriggered(true);
      handleRegenerate();
    }
  }, [autoGenerate, strategy, canEdit, autoTriggered]);

  if (!strategy) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        {regenerating ? (
          <div className="text-center py-6">
            <div className="inline-flex items-center gap-3 text-indigo-600 mb-3">
              <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
              <span className="font-medium">Generating your 90-day strategy...</span>
            </div>
            <p className="text-sm text-slate-500">This typically takes 1–2 minutes. AI is analyzing your brand data and building a custom plan.</p>
          </div>
        ) : (
          <p className="text-gray-500 mb-4">
            No strategy generated yet. Generate one from existing brand data, or run discovery to answer questions again.
          </p>
        )}
        {error && (
          <div className="mb-4 p-4 bg-amber-50 text-amber-800 rounded-lg text-sm flex items-center justify-between flex-wrap gap-2">
            <span>{error}</span>
            <Link href="/dashboard/usage" className="text-indigo-600 hover:underline font-medium">Credits &amp; Plans</Link>
          </div>
        )}
        {canEdit && !regenerating && (
        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleRegenerate}
            disabled={regenerating}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium text-sm"
          >
            Generate strategy
          </button>
          <Link
            href={`/dashboard/clients/new?clientId=${clientId}`}
            prefetch={false}
            className="px-4 py-2 text-blue-600 hover:underline font-medium text-sm"
          >
            Run discovery →
          </Link>
        </div>
        )}
      </div>
    );
  }

  const platformStrategies =
    strategy.platformStrategies && typeof strategy.platformStrategies === 'object'
      ? (strategy.platformStrategies as Record<string, { tactics?: string[]; contentTypes?: string[]; frequency?: string; bestTimes?: string; postsPerWeek?: number }>)
      : {};
  const budgetAllocation =
    strategy.budgetAllocation && typeof strategy.budgetAllocation === 'object'
      ? (strategy.budgetAllocation as Record<string, unknown>)
      : {};
  const expectedResults =
    strategy.expectedResults && typeof strategy.expectedResults === 'object'
      ? (strategy.expectedResults as Record<string, unknown>)
      : {};

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-4 bg-amber-50 text-amber-800 rounded-lg text-sm flex items-center justify-between flex-wrap gap-2">
          <span>{error}</span>
          <Link href="/dashboard/usage" className="text-indigo-600 hover:underline font-medium">Credits &amp; Plans</Link>
        </div>
      )}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-start gap-3 flex-wrap mb-4">
          <h2 className="text-xl font-semibold text-gray-900">{strategy.strategyTitle}</h2>
          {canEdit && (
          <div className="flex items-center gap-2 flex-wrap">
            {shareId ? (
              <>
                <span className="px-2 py-0.5 text-xs font-medium bg-emerald-100 text-emerald-800 rounded">Visible to brand</span>
                <button
                  type="button"
                  onClick={handleUnshare}
                  disabled={shareLoading}
                  className="px-3 py-1 text-sm text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded disabled:opacity-50"
                >
                  {shareLoading ? '…' : 'Unshare'}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleShareWithClient}
                disabled={shareLoading}
                className="px-3 py-1 text-sm bg-indigo-100 text-indigo-700 rounded hover:bg-indigo-200 disabled:opacity-50"
              >
                {shareLoading ? '…' : 'Share with brand'}
              </button>
            )}
            {onRegenerate && (
              <button
                onClick={handleRegenerate}
                disabled={regenerating}
                className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200 disabled:opacity-50"
              >
                {regenerating ? 'Regenerating...' : 'Regenerate'}
              </button>
            )}
          </div>
          )}
        </div>
        <div className="prose prose-sm max-w-none text-gray-700">
          <section className="mb-6">
            <h3 className="text-lg font-medium text-gray-900 mb-2">Executive Summary</h3>
            <p className="whitespace-pre-wrap">{strategy.executiveSummary}</p>
          </section>
          <section className="mb-6">
            <h3 className="text-lg font-medium text-gray-900 mb-2">Target Audience</h3>
            <p className="whitespace-pre-wrap">{strategy.targetAudienceProfile ?? ""}</p>
          </section>
          <section className="mb-6">
            <h3 className="text-lg font-medium text-gray-900 mb-2">Competitor Analysis</h3>
            <p className="whitespace-pre-wrap">{strategy.competitorAnalysis ?? ""}</p>
          </section>
          <section className="mb-6">
            <h3 className="text-lg font-medium text-gray-900 mb-2">Content Themes</h3>
            <ul className="list-disc pl-6">
              {(strategy.contentThemes ?? []).filter(Boolean).map((theme, i) => (
                <li key={i}>{typeof theme === 'string' ? theme : String(theme ?? '')}</li>
              ))}
            </ul>
          </section>
          {strategy.contentPillars && strategy.contentPillars.length > 0 && (
            <section className="mb-6">
              <h3 className="text-lg font-medium text-gray-900 mb-2">Content Pillars</h3>
              <div className="space-y-3">
                {strategy.contentPillars.filter((p): p is NonNullable<typeof p> => p != null).map((p, i) => (
                  <div key={i} className="p-4 bg-slate-50 rounded-lg border border-slate-100">
                    <div className="flex justify-between items-start">
                      <h4 className="font-medium text-gray-900">{p?.name ?? ''}</h4>
                      <span className="text-sm font-semibold text-indigo-600">{p?.allocationPercent ?? 0}%</span>
                    </div>
                    <p className="text-sm text-gray-600 mt-1">{p?.description ?? ''}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
          <section className="mb-6">
            <h3 className="text-lg font-medium text-gray-900 mb-2">Key Messages</h3>
            <ul className="list-disc pl-6">
              {(strategy.keyMessages ?? []).filter(Boolean).map((msg, i) => (
                <li key={i}>{typeof msg === 'string' ? msg : String(msg ?? '')}</li>
              ))}
            </ul>
          </section>
          {Object.keys(platformStrategies).length > 0 && (
            <section className="mb-6">
              <h3 className="text-lg font-medium text-gray-900 mb-2">Platform Strategies</h3>
              <div className="space-y-4">
                {Object.entries(platformStrategies).map(([platform, data]) => (
                  <div key={platform} className="p-4 bg-gray-50 rounded-lg">
                    <h4 className="font-medium text-gray-900 capitalize">{platform}</h4>
                    {data?.tactics && (
                      <p className="text-sm text-gray-600">
                        Tactics: {data.tactics.join(', ')}
                      </p>
                    )}
                    {data?.contentTypes && (
                      <p className="text-sm text-gray-600">
                        Content: {data.contentTypes.join(', ')}
                      </p>
                    )}
                    {data?.frequency && (
                      <p className="text-sm text-gray-600">Frequency: {data.frequency}</p>
                    )}
                    {typeof data?.postsPerWeek === 'number' && data.postsPerWeek > 0 && (
                      <p className="text-sm text-indigo-600 font-medium">{data.postsPerWeek} post{data.postsPerWeek !== 1 ? 's' : ''}/week</p>
                    )}
                    {data?.bestTimes && (
                      <p className="text-sm text-gray-600">Best times: {data.bestTimes}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
          {Object.keys(budgetAllocation).length > 0 && (
            <section className="mb-6">
              <h3 className="text-lg font-medium text-gray-900 mb-2">Budget Allocation</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Object.entries(budgetAllocation).map(([key, val]) => (
                  <div key={key} className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">{key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim()}</p>
                    <p className="text-sm font-semibold text-gray-900">{typeof val === 'object' && val !== null ? Object.entries(val as Record<string, unknown>).map(([k, v]) => `${k}: ${v}`).join(', ') : String(val)}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
          {Object.keys(expectedResults).length > 0 && (
            <section className="mb-6">
              <h3 className="text-lg font-medium text-gray-900 mb-2">Expected Results</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {Object.entries(expectedResults).map(([key, val]) => (
                  <div key={key} className="bg-emerald-50 rounded-xl p-4 border border-emerald-100">
                    <p className="text-xs font-medium text-emerald-700 uppercase tracking-wider mb-1">{key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim()}</p>
                    <p className="text-sm font-semibold text-gray-900">{typeof val === 'object' && val !== null ? Object.entries(val as Record<string, unknown>).map(([k, v]) => `${k}: ${v}`).join(', ') : String(val)}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
          <section className="mb-6">
            <h3 className="text-lg font-medium text-gray-900 mb-2">Implementation Timeline</h3>
            <p className="whitespace-pre-wrap">{strategy.implementationTimeline}</p>
          </section>
          {strategy.keyMilestones && strategy.keyMilestones.length > 0 && (
            <section className="mb-6">
              <h3 className="text-lg font-medium text-gray-900 mb-2">Key Milestones</h3>
              <ul className="list-disc pl-6">
                {strategy.keyMilestones.filter(Boolean).map((m, i) => (
                  <li key={i}>{typeof m === 'string' ? m : String(m ?? '')}</li>
                ))}
              </ul>
            </section>
          )}
          {strategy.predictions && strategy.predictions.length > 0 && (
            <section>
              <h3 className="text-lg font-medium text-gray-900 mb-2">Predictions</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {strategy.predictions.filter((p): p is NonNullable<typeof p> => p != null).map((p, i) => (
                  <div key={i} className="p-4 bg-gray-50 rounded-lg">
                    <p className="text-sm text-gray-500 capitalize">{p?.predictionType ?? ''}</p>
                    <p className="text-xl font-semibold">{p?.predictedValue ?? ''}</p>
                    <p className="text-xs text-gray-500">{p?.timeframe ?? ''} · {p?.confidence ?? 0}% confidence</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
