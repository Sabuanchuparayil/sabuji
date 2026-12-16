'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { CANONICAL_SITE_ORIGIN } from '@sabuji/shared';
import { notify } from '@/lib/notify';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { parseApiError, toastApiError } from '@/lib/errors';
import { CreditCostHint } from '@/components/billing/CreditCostHint';
import { requestCreditTopUp } from '@/lib/billing/credit-topup-events';
import { useCreditCost } from '@/hooks/use-credit-cost';
import { EmptyState } from '@/components/ui/EmptyState';
import { CollapsibleSection } from '@/components/ui/CollapsibleSection';
import { buildStrategyPrintHtml } from '@/lib/strategy-report-print';
import { escapeHtml } from '@/lib/pulse-report-print';
import { formatImplementationTimeline, formatStrategyFieldValue, parseBudgetAllocation, formatBudgetPercent, formatBudgetAllocationValue } from '@/lib/strategy-field-format';

interface StrategyDisplayProps {
  clientId: string;
  businessName?: string;
  canEdit?: boolean;
  autoGenerate?: boolean;
  isEnterprise?: boolean;
  agencyName?: string;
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
  businessName = 'Brand',
  strategy,
  onRegenerate,
  canEdit = true,
  autoGenerate = false,
  isEnterprise = false,
  agencyName,
}: StrategyDisplayProps) {
  const apiFetch = useDashboardFetch();
  const strategyCredit = useCreditCost("strategy", 1);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState('');
  const [shareId, setShareId] = useState<string | null>(null);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [shareLinkCopied, setShareLinkCopied] = useState(false);
  /** Prevents duplicate auto-generate in same mount; sessionStorage catches React Strict Mode remounts (refs reset). */
  const autoTriggeredRef = useRef(false);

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
        notify.success('Strategy shared with brand');
      } else {
        const data = await res.json().catch(() => ({}));
        toastApiError(res.status, data?.error);
      }
    } catch {
      notify.error('Network error while sharing strategy');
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
        notify.success('Strategy unshared');
      } else {
        const data = await res.json().catch(() => ({}));
        toastApiError(res.status, data?.error);
      }
    } catch {
      notify.error('Network error while unsharing strategy');
    } finally {
      setShareLoading(false);
    }
  };

  const handleRegenerate = useCallback(async () => {
    if (strategyCredit.short) {
      requestCreditTopUp();
      return;
    }
    setRegenerating(true);
    setError('');
    const pollIntervalMs = 3000;
    const maxPolls = 200;
    try {
      const res = await apiFetch(`/api/clients/${clientId}/strategy/generate-async`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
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
        const fullMsg = hint ? `${msg} (${hint})` : msg;
        setError(fullMsg);
        notify.error(msg, { description: hint || undefined });
        return;
      }
      if (!enqueue.jobId) {
        setError('Could not queue strategy generation. Please try again.');
        notify.error('Could not queue strategy generation');
        return;
      }

      for (let polls = 0; polls < maxPolls; polls += 1) {
        const jobRes = await apiFetch(`/api/clients/${clientId}/strategy/jobs/${enqueue.jobId}`);
        const job = (await jobRes.json().catch(() => ({}))) as {
          status?: string;
          errorMessage?: string | null;
          errorCode?: string | null;
        };
        if (!jobRes.ok) {
          const msg = parseApiError(jobRes, job as { error?: string });
          setError(msg);
          notify.error(msg);
          return;
        }
        const st = job.status ?? '';
        if (st === 'failed') {
          const msg = job.errorMessage?.trim() || 'Strategy generation failed';
          setError(msg);
          notify.error(msg);
          return;
        }
        if (st === 'completed') {
          onRegenerate?.();
          notify.success('Strategy ready');
          return;
        }
        await new Promise((r) => setTimeout(r, pollIntervalMs));
      }
      setError('Strategy generation is taking longer than expected. Refresh this page in a minute.');
      notify.error('Strategy generation is still running', {
        description: 'Refresh the page shortly to see your strategy.',
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to regenerate strategy';
      setError(msg);
      notify.error(msg);
    } finally {
      setRegenerating(false);
    }
  }, [apiFetch, clientId, onRegenerate, strategyCredit.short]);

  const autoGenStorageKey = `sabuji_strategy_autogen_${clientId}`;

  useEffect(() => {
    if (strategy) {
      try {
        sessionStorage.removeItem(autoGenStorageKey);
      } catch {
        /* ignore */
      }
      autoTriggeredRef.current = false;
    }
  }, [strategy, autoGenStorageKey]);

  useEffect(() => {
    if (!autoGenerate || strategy || !canEdit || regenerating) return;
    if (autoTriggeredRef.current) return;
    let alreadySent = false;
    try {
      alreadySent = sessionStorage.getItem(autoGenStorageKey) === '1';
    } catch {
      /* ignore */
    }
    if (alreadySent) return;
    autoTriggeredRef.current = true;
    try {
      sessionStorage.setItem(autoGenStorageKey, '1');
    } catch {
      /* ignore */
    }
    void handleRegenerate();
  }, [autoGenerate, strategy, canEdit, regenerating, handleRegenerate, autoGenStorageKey]);

  if (!strategy) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-lg shadow p-6">
        {regenerating ? (
          <div className="text-center py-6">
            <div className="inline-flex items-center gap-3 text-indigo-600 mb-3">
              <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
              <span className="font-medium">Generating your 90-day strategy...</span>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400">This typically takes 1–2 minutes. AI is analyzing your brand data and building a custom plan.</p>
          </div>
        ) : (
          <>
            <EmptyState
              embedded
              title="No strategy yet"
              description="Generate one from existing brand data, or run discovery to answer questions again."
              action={
                canEdit ? { label: 'Generate strategy', onClick: () => void handleRegenerate() } : undefined
              }
            />
            {canEdit ? <CreditCostHint action="strategy" /> : null}
            {canEdit && (
              <div className="mt-4 text-center">
                <Link
                  href={`/dashboard/clients/new?clientId=${clientId}&step=discovery`}
                  prefetch={false}
                  className="text-sm font-medium text-blue-600 hover:underline"
                >
                  Run discovery →
                </Link>
              </div>
            )}
          </>
        )}
        {error && (
          <div className="mb-4 p-4 bg-amber-50 text-amber-800 rounded-lg text-sm flex items-center justify-between flex-wrap gap-2">
            <span>{error}</span>
            <Link href="/dashboard/usage" className="text-indigo-600 hover:underline font-medium">Subscription &amp; Billing</Link>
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
  const budgetEntries = parseBudgetAllocation(budgetAllocation);
  const budgetBarColors = ['bg-indigo-500', 'bg-violet-500', 'bg-sky-500', 'bg-amber-500', 'bg-emerald-500', 'bg-rose-500'];
  const expectedResults =
    strategy.expectedResults && typeof strategy.expectedResults === 'object'
      ? (strategy.expectedResults as Record<string, unknown>)
      : {};
  const timelineText = formatImplementationTimeline(
    strategy.implementationTimeline,
    strategy.keyMilestones ?? [],
  );

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-4 bg-amber-50 text-amber-800 rounded-lg text-sm flex items-center justify-between flex-wrap gap-2">
          <span>{error}</span>
          <Link href="/dashboard/usage" className="text-indigo-600 hover:underline font-medium">Subscription &amp; Billing</Link>
        </div>
      )}
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-md shadow-slate-200/60 border border-slate-200/90 dark:border-slate-700 overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500" aria-hidden />
        <div className="p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-5 mb-6">
          <div className="space-y-2">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-indigo-600/90">90-Day Strategy</p>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">{strategy.strategyTitle}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {/* Download PDF */}
            <button
              type="button"
              onClick={() => {
                const html = buildStrategyPrintHtml(businessName, strategy);
                const timestamp = new Date().toLocaleString();
                const safeName = escapeHtml(businessName);
                const safeAgency = escapeHtml(agencyName ?? '');
                const footerBy = agencyName
                  ? `Strategy Generated by ${safeAgency} · ${escapeHtml(timestamp)}`
                  : `Strategy generated by sabujipro.com · ${escapeHtml(timestamp)}`;
                const fullHtml = `
                  <!DOCTYPE html>
                  <html>
                  <head>
                    <title>Strategy - ${safeName}</title>
                    <link href="https://fonts.googleapis.com/css2?family=Amaranth:wght@400;700&display=swap" rel="stylesheet" />
                    <style>
                      body { font-family: system-ui, -apple-system, sans-serif; padding: 2rem 2rem 3rem; max-width: 800px; margin: 0 auto; color: #334155; font-size: 14px; position: relative; }
                      h1 { font-size: 1.5rem; color: #0f172a; margin-bottom: 0.5rem; }
                      h2 { font-size: 1.1rem; margin: 1.5rem 0 0.75rem; border-bottom: 1px solid #e2e8f0; padding-bottom: 0.25rem; break-after: avoid; }
                      h3 { font-size: 0.95rem; color: #475569; margin: 1rem 0 0.5rem; break-after: avoid; }
                      p, li { font-size: 0.9rem; line-height: 1.5; margin: 0.25rem 0; }
                      ul { margin: 0.25rem 0; padding-left: 1.25rem; }
                      .card { break-inside: avoid; }
                      .watermark { position: fixed; top: 0; left: 0; right: 0; bottom: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 9999; }
                      .watermark span { font-family: 'Amaranth', sans-serif; font-size: 6rem; font-weight: 700; color: #94a3b8; opacity: 0.18; transform: rotate(-30deg); letter-spacing: 0.3rem; white-space: nowrap; text-transform: uppercase; }
                      .report-footer { position: fixed; bottom: 0; left: 0; right: 0; padding: 0.5rem 2rem; font-size: 0.75rem; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; background: #fff; z-index: 9998; }
                      @media print {
                        .watermark span { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                        h2, h3 { break-after: avoid; }
                        .card { break-inside: avoid; }
                        ul { break-inside: avoid; }
                        body { padding-bottom: 3rem; }
                      }
                    </style>
                  </head>
                  <body>
                    ${isEnterprise ? '' : '<div class="watermark" aria-hidden="true"><span>sabujipro.com</span></div>'}
                    <div class="report-footer">${footerBy}</div>
                    ${html}
                  </body>
                  </html>
                `;
                const iframe = document.createElement('iframe');
                iframe.setAttribute('aria-hidden', 'true');
                iframe.style.position = 'fixed';
                iframe.style.right = '0';
                iframe.style.bottom = '0';
                iframe.style.width = '0';
                iframe.style.height = '0';
                iframe.style.border = '0';
                document.body.appendChild(iframe);
                const doc = iframe.contentDocument;
                if (!doc) {
                  document.body.removeChild(iframe);
                  return;
                }
                doc.open();
                doc.write(fullHtml);
                doc.close();
                iframe.contentWindow?.focus();
                iframe.contentWindow?.print();
                const cleanup = () => {
                  try { document.body.removeChild(iframe); } catch { /* ignore */ }
                };
                try {
                  iframe.contentWindow?.addEventListener('afterprint', cleanup);
                } catch {
                  /* cross-origin fallback */
                }
                setTimeout(cleanup, 60_000);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-gradient-to-br from-slate-800 to-slate-900 text-white rounded-xl shadow-lg shadow-slate-900/25 hover:from-slate-700 hover:to-slate-800 dark:from-slate-100 dark:to-slate-200 dark:text-slate-900 dark:hover:from-slate-200 dark:hover:to-slate-300 transition-all ring-1 ring-white/10"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
              Download (PDF)
            </button>
            {/* Share dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShareMenuOpen(!shareMenuOpen)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-gradient-to-br from-indigo-600 to-violet-600 text-white rounded-xl shadow-lg shadow-indigo-500/25 hover:from-indigo-500 hover:to-violet-500 transition-all ring-1 ring-white/10"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" /></svg>
                Share
              </button>
              {shareMenuOpen && (
                <>
                <div className="fixed inset-0 z-40" onClick={() => setShareMenuOpen(false)} aria-hidden />
                <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl z-50 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      const shareUrl = `${CANONICAL_SITE_ORIGIN}/strategy/${clientId}`;
                      const text = `Check out the 90-Day Marketing Strategy for ${businessName} — "${strategy.strategyTitle}"`;
                      window.open(`https://wa.me/?text=${encodeURIComponent(text + '\n' + shareUrl)}`, '_blank');
                      setShareMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
                  >
                    <svg className="w-4 h-4 text-emerald-600 shrink-0" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.832-1.438A9.955 9.955 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2zm0 18a7.96 7.96 0 01-4.11-1.14l-.29-.175-3.01.79.8-2.93-.19-.3A7.96 7.96 0 014 12c0-4.411 3.589-8 8-8s8 3.589 8 8-3.589 8-8 8z"/></svg>
                    Share via WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const shareUrl = `${CANONICAL_SITE_ORIGIN}/strategy/${clientId}`;
                      const subject = `90-Day Strategy — ${businessName}`;
                      const body = `Here's the 90-Day Marketing Strategy for ${businessName}.\n\n"${strategy.strategyTitle}"\n\nView strategy: ${shareUrl}`;
                      window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, '_blank');
                      setShareMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors border-t border-slate-100 dark:border-slate-800"
                  >
                    <svg className="w-4 h-4 text-blue-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                    Share via Email
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const shareUrl = `${CANONICAL_SITE_ORIGIN}/strategy/${clientId}`;
                      navigator.clipboard.writeText(shareUrl).catch(() => {});
                      setShareLinkCopied(true);
                      setTimeout(() => setShareLinkCopied(false), 2000);
                      setShareMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors border-t border-slate-100 dark:border-slate-800"
                  >
                    <svg className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                    {shareLinkCopied ? 'Link copied!' : 'Copy link'}
                  </button>
                </div>
                </>
              )}
            </div>
            {/* Share with brand / Regenerate */}
            {canEdit && (
            <div className="flex items-center gap-2">
              {shareId ? (
                <>
                  <span className="px-2.5 py-1 text-xs font-medium bg-emerald-100 text-emerald-800 rounded-lg">Visible to brand</span>
                  <button
                    type="button"
                    onClick={handleUnshare}
                    disabled={shareLoading}
                    className="px-3 py-1.5 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg disabled:opacity-50 transition-colors"
                  >
                    {shareLoading ? '…' : 'Unshare'}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleShareWithClient}
                  disabled={shareLoading}
                  className="px-3 py-1.5 text-sm bg-indigo-100 text-indigo-700 rounded-lg hover:bg-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/40 disabled:opacity-50 transition-colors"
                >
                  {shareLoading ? '…' : 'Share with brand'}
                </button>
              )}
              {onRegenerate && (
                <div className="flex items-center gap-2">
                <CreditCostHint action="strategy" />
                <button
                  onClick={handleRegenerate}
                  disabled={regenerating}
                  className="px-3 py-1.5 text-sm bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors"
                >
                  {regenerating ? 'Regenerating...' : 'Regenerate'}
                </button>
                </div>
              )}
              <Link
                href={`/dashboard/clients/new?clientId=${clientId}&step=discovery`}
                prefetch={false}
                className="px-3 py-1.5 text-sm text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg transition-colors"
              >
                Re-run discovery
              </Link>
            </div>
            )}
          </div>
        </div>
        <div className="space-y-3 text-gray-700 dark:text-slate-300">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-sm">
            <h3 className="text-base font-semibold text-gray-900 dark:text-slate-100 mb-2">Executive Summary</h3>
            <p className="text-sm whitespace-pre-wrap leading-relaxed">{strategy.executiveSummary}</p>
          </div>
          {strategy.targetAudienceProfile && (
            <CollapsibleSection title="Target Audience">
              <p className="text-sm whitespace-pre-wrap leading-relaxed">{strategy.targetAudienceProfile}</p>
            </CollapsibleSection>
          )}
          {strategy.competitorAnalysis && (
            <CollapsibleSection title="Competitor Analysis">
              <p className="text-sm whitespace-pre-wrap leading-relaxed">{strategy.competitorAnalysis}</p>
            </CollapsibleSection>
          )}
          {(strategy.contentThemes ?? []).filter(Boolean).length > 0 && (
            <CollapsibleSection title="Content Themes">
              <ul className="list-disc pl-6 text-sm space-y-1">
                {(strategy.contentThemes ?? []).filter(Boolean).map((theme, i) => (
                  <li key={i}>{typeof theme === 'string' ? theme : String(theme ?? '')}</li>
                ))}
              </ul>
            </CollapsibleSection>
          )}
          {strategy.contentPillars && strategy.contentPillars.length > 0 && (
            <CollapsibleSection title="Content Pillars">
              <div className="space-y-3">
                {strategy.contentPillars.filter((p): p is NonNullable<typeof p> => p != null).map((p, i) => (
                  <div key={i} className="p-4 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-100 dark:border-slate-800">
                    <div className="flex justify-between items-start">
                      <h4 className="font-medium text-gray-900 dark:text-slate-100">{p?.name ?? ''}</h4>
                      <span className="text-sm font-semibold text-indigo-600">{p?.allocationPercent ?? 0}%</span>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-slate-400 mt-1">{p?.description ?? ''}</p>
                  </div>
                ))}
              </div>
            </CollapsibleSection>
          )}
          {(strategy.keyMessages ?? []).filter(Boolean).length > 0 && (
            <CollapsibleSection title="Key Messages">
              <ul className="list-disc pl-6 text-sm space-y-1">
                {(strategy.keyMessages ?? []).filter(Boolean).map((msg, i) => (
                  <li key={i}>{typeof msg === 'string' ? msg : String(msg ?? '')}</li>
                ))}
              </ul>
            </CollapsibleSection>
          )}
          {Object.keys(platformStrategies).length > 0 && (
            <CollapsibleSection title="Platform Strategies">
              <div className="space-y-4">
                {Object.entries(platformStrategies).map(([platform, data]) => (
                  <div key={platform} className="p-4 bg-gray-50 dark:bg-slate-950 rounded-lg">
                    <h4 className="font-medium text-gray-900 dark:text-slate-100 capitalize">{platform}</h4>
                    {Array.isArray(data?.tactics) && data.tactics.length > 0 && (
                      <p className="text-sm text-gray-600 dark:text-slate-400">
                        Tactics: {data.tactics.join(', ')}
                      </p>
                    )}
                    {Array.isArray(data?.contentTypes) && data.contentTypes.length > 0 && (
                      <p className="text-sm text-gray-600 dark:text-slate-400">
                        Content: {data.contentTypes.join(', ')}
                      </p>
                    )}
                    {data?.frequency && (
                      <p className="text-sm text-gray-600 dark:text-slate-400">Frequency: {data.frequency}</p>
                    )}
                    {typeof data?.postsPerWeek === 'number' && data.postsPerWeek > 0 && (
                      <p className="text-sm text-indigo-600 font-medium">{data.postsPerWeek} post{data.postsPerWeek !== 1 ? 's' : ''}/week</p>
                    )}
                    {data?.bestTimes && (
                      <p className="text-sm text-gray-600 dark:text-slate-400">Best times: {data.bestTimes}</p>
                    )}
                  </div>
                ))}
              </div>
            </CollapsibleSection>
          )}
          {budgetEntries.length > 0 && (
            <CollapsibleSection title="Budget Allocation" subtitle="Recommended split of your monthly marketing budget">
              <div className="space-y-5">
                {budgetEntries.some((e) => e.percent != null) && (
                  <div>
                    <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      {budgetEntries.filter((e) => e.percent != null).map((entry, i) => (
                        <div
                          key={entry.key}
                          className={`${budgetBarColors[i % budgetBarColors.length]} transition-all`}
                          style={{ width: `${Math.max(0, Math.min(100, entry.percent ?? 0))}%` }}
                          title={`${entry.label}: ${formatBudgetPercent(entry.percent ?? 0)}`}
                        />
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Percentages show how to divide your monthly budget across categories.</p>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {budgetEntries.map((entry, i) => (
                    <div key={entry.key} className="rounded-xl border border-gray-100 dark:border-slate-800 bg-gray-50 dark:bg-slate-950 p-4">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <p className="text-sm font-medium text-gray-900 dark:text-slate-100">{entry.label}</p>
                        <p className="text-lg font-bold tabular-nums text-indigo-600 dark:text-indigo-400 shrink-0">
                          {entry.percent != null ? formatBudgetPercent(entry.percent) : formatBudgetAllocationValue(entry) || '—'}
                        </p>
                      </div>
                      {entry.percent != null && (
                        <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${budgetBarColors[i % budgetBarColors.length]}`}
                            style={{ width: `${Math.max(0, Math.min(100, entry.percent))}%` }}
                          />
                        </div>
                      )}
                      {entry.monthlyAmount != null && entry.percent == null && (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">${entry.monthlyAmount.toLocaleString()}/mo</p>
                      )}
                      {entry.detail && (
                        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{entry.detail}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </CollapsibleSection>
          )}
          {Object.keys(expectedResults).length > 0 && (
            <CollapsibleSection title="Expected Results">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {Object.entries(expectedResults).map(([key, val]) => (
                  <div key={key} className="bg-emerald-50 rounded-xl p-4 border border-emerald-100">
                    <p className="text-xs font-medium text-emerald-700 uppercase tracking-wider mb-1">{key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim()}</p>
                    <p className="text-sm font-semibold text-gray-900 dark:text-slate-100 whitespace-pre-wrap">{formatStrategyFieldValue(val)}</p>
                  </div>
                ))}
              </div>
            </CollapsibleSection>
          )}
          <CollapsibleSection title="Implementation Timeline">
            {timelineText ? (
              <p className="text-sm whitespace-pre-wrap">{timelineText}</p>
            ) : (
              <p className="text-sm text-gray-500 dark:text-slate-400">No timeline generated yet. Regenerate strategy to refresh this section.</p>
            )}
          </CollapsibleSection>
          {strategy.keyMilestones && strategy.keyMilestones.length > 0 && (
            <CollapsibleSection title="Key Milestones">
              <ul className="list-disc pl-6 text-sm space-y-1">
                {strategy.keyMilestones.filter(Boolean).map((m, i) => (
                  <li key={i}>{typeof m === 'string' ? m : String(m ?? '')}</li>
                ))}
              </ul>
            </CollapsibleSection>
          )}
          {strategy.predictions && strategy.predictions.length > 0 && (
            <CollapsibleSection title="Predictions">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {strategy.predictions.filter((p): p is NonNullable<typeof p> => p != null).map((p, i) => (
                  <div key={i} className="p-4 bg-gray-50 dark:bg-slate-950 rounded-lg">
                    <p className="text-sm text-gray-500 dark:text-slate-400 capitalize">{p?.predictionType ?? ''}</p>
                    <p className="text-xl font-semibold dark:text-slate-100">{p?.predictedValue ?? ''}</p>
                    <p className="text-xs text-gray-500 dark:text-slate-400">{p?.timeframe ?? ''} · {p?.confidence ?? 0}% confidence</p>
                  </div>
                ))}
              </div>
            </CollapsibleSection>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}
