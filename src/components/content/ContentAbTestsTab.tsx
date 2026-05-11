'use client';

import { useCallback, useEffect, useState } from 'react';
import { notify } from '@/lib/notify';
import { EmptyState } from '@/components/ui/EmptyState';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';

const PLATFORMS = ['instagram', 'facebook', 'linkedin', 'twitter', 'tiktok'] as const;

type Variation = {
  id: string;
  variantIndex: number;
  caption: string;
  platform: string;
  contentTheme: string;
  decision: string;
  contentItemId: string | null;
  createdAt?: string;
};

type TestSummary = {
  testId: string;
  variantCount: number;
  platform?: string;
  contentTheme?: string;
  createdAt?: string;
  variants: Variation[];
};

type ResultsPayload = {
  testId: string;
  significantWinner: string | null;
  comparisonZ: number | null;
  hasEnoughData: boolean;
  minTrials: number;
  note: string;
  variants: Array<{
    variantId: string;
    variantIndex: number;
    caption: string;
    decision: string;
    totalImpressions: number;
    totalReach: number;
    totalEngagements: number;
    trials: number;
    engagementRate: number;
    ctr: number;
    hasData: boolean;
  }>;
};

export function ContentAbTestsTab({
  clientId,
  canEdit,
  contentItems,
  onRefresh,
}: {
  clientId: string;
  canEdit: boolean;
  contentItems: Array<{ id: string; title: string; platform: string; caption: string }>;
  onRefresh: () => void;
}) {
  const apiFetch = useDashboardFetch();
  const [activeTests, setActiveTests] = useState<TestSummary[]>([]);
  const [completedTests, setCompletedTests] = useState<TestSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [results, setResults] = useState<ResultsPayload | null>(null);
  const [resultsLoading, setResultsLoading] = useState(false);

  const [platform, setPlatform] = useState<string>('instagram');
  const [seedContentId, setSeedContentId] = useState<string>('');
  const [captions, setCaptions] = useState<string[]>(['', '']);
  const [creating, setCreating] = useState(false);
  const [autoPublish, setAutoPublish] = useState(true);
  const [pickingWinner, setPickingWinner] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/ab-tests`);
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error || res.statusText);
      }
      const data = (await res.json()) as {
        tests: TestSummary[];
        completedTests?: TestSummary[];
      };
      setActiveTests(data.tests ?? []);
      setCompletedTests(data.completedTests ?? []);
    } catch (e) {
      notify.error(e instanceof Error ? e.message : 'Failed to load A/B tests');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, clientId]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadResults = useCallback(
    async (testId: string) => {
      setResultsLoading(true);
      setResults(null);
      try {
        const res = await apiFetch(`/api/clients/${clientId}/ab-tests/${encodeURIComponent(testId)}/results`);
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          throw new Error((j as { error?: string }).error || res.statusText);
        }
        setResults((await res.json()) as ResultsPayload);
      } catch (e) {
        notify.error(e instanceof Error ? e.message : 'Failed to load results');
      } finally {
        setResultsLoading(false);
      }
    },
    [apiFetch, clientId]
  );

  useEffect(() => {
    if (!selectedId) {
      setResults(null);
      return;
    }
    void loadResults(selectedId);
  }, [selectedId, loadResults]);

  const addCaptionSlot = () => {
    if (captions.length >= 4) return;
    setCaptions((c) => [...c, '']);
  };

  const removeCaptionSlot = (i: number) => {
    if (captions.length <= 2) return;
    setCaptions((c) => c.filter((_, j) => j !== i));
  };

  const createTest = async () => {
    const variantCaptions = captions.map((c) => c.trim()).filter(Boolean);
    if (variantCaptions.length < 2) {
      notify.error('Enter at least two non-empty captions.');
      return;
    }
    setCreating(true);
    try {
      const body: Record<string, unknown> = { platform, variantCaptions };
      if (seedContentId.trim()) body.contentItemId = seedContentId.trim();
      const res = await apiFetch(`/api/clients/${clientId}/ab-tests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((j as { error?: string }).error || res.statusText);
      notify.success('A/B test created. Each variant has a draft post in the calendar — publish each to collect metrics.');
      setCaptions(['', '']);
      setSeedContentId('');
      await load();
      onRefresh();
      const tid = (j as { testId?: string }).testId;
      if (tid) setSelectedId(tid);
    } catch (e) {
      notify.error(e instanceof Error ? e.message : 'Create failed');
    } finally {
      setCreating(false);
    }
  };

  const pickWinner = async (testId: string, variantId: string) => {
    setPickingWinner(variantId);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/ab-tests/${encodeURIComponent(testId)}/winner`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variantId, autoPublish }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((j as { error?: string }).error || res.statusText);
      notify.success(autoPublish ? 'Winner chosen and moved to approved for publishing.' : 'Winner recorded.');
      await load();
      onRefresh();
      if (selectedId === testId) void loadResults(testId);
    } catch (e) {
      notify.error(e instanceof Error ? e.message : 'Could not set winner');
    } finally {
      setPickingWinner(null);
    }
  };

  const selectedTest = [...activeTests, ...completedTests].find((t) => t.testId === selectedId);

  return (
    <div className="space-y-8">
      <div className="rounded-xl border border-indigo-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900 mb-1">Content A/B tests</h2>
        <p className="text-sm text-slate-600 mb-4">
          Create 2–4 caption variants. Each becomes its own <strong>draft</strong> calendar item so platform metrics can attach per variant after you publish.
          Use <strong>Results</strong> for a simple statistical readout, then pick a winner.
        </p>

        {canEdit && (
          <div className="space-y-4 border-t border-slate-100 pt-4">
            <p className="text-sm font-medium text-slate-800">New test</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs text-slate-500">
                Platform
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs text-slate-500">
                Copy from calendar item (optional)
                <select
                  value={seedContentId}
                  onChange={(e) => setSeedContentId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                >
                  <option value="">— None —</option>
                  {contentItems.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.title.slice(0, 48)}
                      {it.title.length > 48 ? '…' : ''} · {it.platform}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="space-y-2">
              {captions.map((cap, i) => (
                <div key={i} className="flex gap-2 items-start">
                  <label className="flex-1 text-xs text-slate-500">
                    Variant {i + 1}
                    <textarea
                      value={cap}
                      onChange={(e) =>
                        setCaptions((prev) => prev.map((p, j) => (j === i ? e.target.value : p)))
                      }
                      rows={3}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                      placeholder="Caption copy…"
                    />
                  </label>
                  {captions.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeCaptionSlot(i)}
                      className="mt-6 text-xs text-rose-600 hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {captions.length < 4 && (
                <button
                  type="button"
                  onClick={addCaptionSlot}
                  className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  Add variant
                </button>
              )}
              <button
                type="button"
                disabled={creating}
                onClick={() => void createTest()}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {creating ? 'Creating…' : 'Create test'}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Tests</h3>
          {loading ? (
            <p className="text-sm text-slate-500">Loading…</p>
          ) : activeTests.length === 0 && completedTests.length === 0 ? (
            <EmptyState embedded title="No A/B tests yet" description="Create a test from the Studio tab when you have content variations." />
          ) : (
            <ul className="space-y-2 max-h-[420px] overflow-y-auto">
              {activeTests.map((t) => (
                <li key={t.testId}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(t.testId)}
                    className={`w-full text-left rounded-lg border px-3 py-2 text-sm transition-colors ${
                      selectedId === t.testId
                        ? 'border-indigo-300 bg-indigo-50 text-indigo-900'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <span className="font-medium">{t.contentTheme || 'A/B Test'}</span>
                    <span className="block text-xs text-slate-500">
                      {t.platform} · {t.variantCount} variants · active
                    </span>
                  </button>
                </li>
              ))}
              {completedTests.length > 0 && (
                <li className="pt-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Completed</li>
              )}
              {completedTests.map((t) => (
                <li key={t.testId}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(t.testId)}
                    className={`w-full text-left rounded-lg border px-3 py-2 text-sm transition-colors ${
                      selectedId === t.testId
                        ? 'border-indigo-300 bg-indigo-50 text-indigo-900'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span className="font-medium">{t.contentTheme || 'A/B Test'}</span>
                    <span className="block text-xs text-slate-500">
                      {t.platform} · {t.variantCount} variants · completed
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm min-h-[200px]">
          {!selectedId || !selectedTest ? (
            <p className="text-sm text-slate-500">Select a test to view variants, metrics summary, and actions.</p>
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{selectedTest.contentTheme}</h3>
                <p className="text-xs text-slate-500">{selectedTest.platform}</p>
              </div>

              <ul className="space-y-3">
                {selectedTest.variants
                  .slice()
                  .sort((a, b) => a.variantIndex - b.variantIndex)
                  .map((v) => (
                    <li
                      key={v.id}
                      className="rounded-lg border border-slate-100 bg-slate-50/80 p-3 text-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <span className="font-medium text-slate-800">Variant {v.variantIndex + 1}</span>
                        <span
                          className={`text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full ${
                            v.decision === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : v.decision === 'rejected'
                                ? 'bg-slate-200 text-slate-600'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {v.decision}
                        </span>
                      </div>
                      <p className="text-slate-600 text-xs whitespace-pre-wrap line-clamp-4">{v.caption}</p>
                      {v.contentItemId && (
                        <p className="text-[11px] text-slate-400 mt-2">
                          Draft / post ID: <code className="bg-white px-1 rounded">{v.contentItemId}</code>
                        </p>
                      )}
                      {canEdit &&
                        selectedTest.variants.every((x) => x.decision === 'pending') && (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <label className="flex items-center gap-1.5 text-xs text-slate-600">
                              <input
                                type="checkbox"
                                checked={autoPublish}
                                onChange={(e) => setAutoPublish(e.target.checked)}
                              />
                              Approve winner for publish
                            </label>
                            <button
                              type="button"
                              disabled={pickingWinner === v.id}
                              onClick={() => void pickWinner(selectedTest.testId, v.id)}
                              className="px-3 py-1 text-xs font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                            >
                              {pickingWinner === v.id ? 'Saving…' : 'Pick winner'}
                            </button>
                          </div>
                        )}
                    </li>
                  ))}
              </ul>

              <div className="border-t border-slate-100 pt-3">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                  Results & significance
                </h4>
                {resultsLoading ? (
                  <p className="text-sm text-slate-500">Loading results…</p>
                ) : results ? (
                  <div className="space-y-2 text-sm">
                    <p className="text-slate-600 text-xs leading-relaxed">{results.note}</p>
                    {results.significantWinner && (
                      <p className="text-emerald-700 text-xs font-medium">
                        Suggested leader (metrics):{' '}
                        {(() => {
                          const lead = results.variants.find((r) => r.variantId === results.significantWinner);
                          return lead ? `Variant ${lead.variantIndex + 1}` : results.significantWinner;
                        })()}
                      </p>
                    )}
                    <ul className="text-xs text-slate-600 space-y-1">
                      {results.variants.map((r) => (
                        <li key={r.variantId}>
                          V{r.variantIndex + 1}: {r.totalEngagements} eng. / {r.trials} reach·imp. trials ·{' '}
                          {r.engagementRate}% ER · {r.totalImpressions} impressions
                          {results.significantWinner === r.variantId ? ' ★' : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
