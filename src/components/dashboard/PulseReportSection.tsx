'use client';

import { useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import Link from 'next/link';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CANONICAL_SITE_ORIGIN } from '@sabuji/shared';
import { CollapsibleSection } from '@/components/ui/CollapsibleSection';
import { CompetitiveLandscapeSection } from '@/components/dashboard/CompetitiveLandscapeSection';
import { EmptyState } from '@/components/ui/EmptyState';
import { FootprintChannelCards } from '@/components/dashboard/FootprintChannelCards';
import { ScoreRing } from '@/components/dashboard/ScoreRing';
import {
  pulseBreakdownEntries,
  labelForPulseDimension,
  guidanceForPulseDimension,
} from '@/lib/presence-dimension-copy';
import { buildPulseReportPrintHtml } from '@/lib/pulse-report-print';
import { launchOfferSignupUrl } from '@/lib/launch-offer';
import { fmtFollowers, groupPulseFootprintChannels } from '@/lib/client-detail-helpers';
import type { Client, PulseFootprintChannel } from '@/types/client-detail';

export type PulseSuggestState = {
  loading: boolean;
  items: Array<{ name: string; websiteUrl: string; reasoning: string; market: string; verified: boolean }>;
  selected: Set<string>;
  error: string | null;
} | null;

export type PulseReportSectionProps = {
  clientId: string;
  client: Client;
  brandLabel: string;
  isEnterprise?: boolean;
  /** Agency name shown in downloaded Pulse PDF footer & header */
  agencyName?: string;
  canEdit: boolean;
  pulseAllowed: boolean;
  handleRunPulse: () => void | Promise<void>;
  runningPulse: boolean;
  pulseError: string | null;
  setPulseError: (v: string | null) => void;
  discoveryBannerDismissed: boolean;
  setDiscoveryBannerDismissed: (v: boolean) => void;
  showFullReport: boolean;
  setShowFullReport: (v: boolean) => void;
  pulseHistoryRows: Array<{ snapshotMonth: string; score: number }>;
  pulseDelta: {
    deltaVsPrevious: number | null;
    deltaVs3MonthsAgo: number | null;
    currentScore: number | null;
  } | null;
  benchmarkMedianLine: number | null;
  competitorCardExpanded: Set<number>;
  toggleCompetitorCard: (idx: number) => void;
  suggestState: PulseSuggestState;
  setSuggestState: Dispatch<SetStateAction<PulseSuggestState>>;
  refetchClient: () => void;
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  goToChannels: () => void;
  onOpenEditModal: () => void;
};

export function PulseReportSection({
  clientId,
  client,
  brandLabel: _brandLabel,
  isEnterprise = false,
  agencyName,
  canEdit,
  pulseAllowed,
  handleRunPulse,
  runningPulse,
  pulseError,
  setPulseError,
  discoveryBannerDismissed,
  setDiscoveryBannerDismissed,
  showFullReport,
  setShowFullReport,
  pulseHistoryRows,
  pulseDelta,
  benchmarkMedianLine,
  competitorCardExpanded,
  toggleCompetitorCard,
  suggestState,
  setSuggestState,
  refetchClient,
  apiFetch,
  goToChannels,
  onOpenEditModal,
}: PulseReportSectionProps) {
  const score = client.presenceScore ?? 0;
  const breakdown = client.presenceBreakdown ?? {};
  const breakdownEntries = pulseBreakdownEntries((breakdown ?? {}) as Record<string, unknown>);
  const insights = client.insights ?? [];
  const gaps = insights.filter((i) => ['seo_gap', 'social_gap', 'brand_gap'].includes(i.insightType));
  const wins = insights.filter((i) => ['brand_asset_found', 'social_discovered'].includes(i.insightType));
  const socialGaps = gaps.filter((i) => i.insightType === 'social_gap' && i.platform !== 'website');
  const isProceeding = !!client.marketingStrategy || ['discovery', 'active'].includes(client.onboardingStatus ?? '');
  const showSocialPrompt = canEdit && socialGaps.length > 0 && isProceeding;
  const scanCov = client.pulseReport?.scanCoverage ?? [];
  const failedScanItems = scanCov.filter((s) => !s.completed);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          href={`/dashboard/${clientId}/listening`}
          className="group flex items-center gap-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-sm hover:border-indigo-200 dark:hover:border-indigo-500 hover:shadow-md transition-all"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-400 dark:group-hover:bg-indigo-950/70">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
            </svg>
          </div>
          <div className="min-w-0 text-left">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Listening</p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Mentions, sentiment &amp; crisis alerts</p>
          </div>
          <svg className="h-5 w-5 shrink-0 text-slate-400 group-hover:text-indigo-500 ml-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </Link>
        <Link
          href={`/dashboard/${clientId}/pulse-benchmark`}
          className="group flex items-center gap-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-sm hover:border-indigo-200 dark:hover:border-indigo-500 hover:shadow-md transition-all"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 group-hover:bg-violet-100 dark:bg-violet-950/50 dark:text-violet-400 dark:group-hover:bg-violet-950/70">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <div className="min-w-0 text-left">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Benchmark</p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Compare vs industry &amp; embed badge</p>
          </div>
          <svg className="h-5 w-5 shrink-0 text-slate-400 group-hover:text-indigo-500 ml-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </Link>
      </div>
      {/* Discovery banner — shown after pulse when discovery is still pending */}
      {client.pulseReport && !discoveryBannerDismissed && ['pulse_ready', 'discovery_skipped'].includes(client.onboardingStatus ?? '') && !client.marketingStrategy && (
        <div className="p-5 bg-gradient-to-r from-indigo-50 via-violet-50 to-purple-50 dark:from-indigo-950/50 dark:via-violet-950/50 dark:to-purple-950/50 rounded-2xl border border-indigo-200/80 dark:border-indigo-900/40 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex gap-3 min-w-0">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-md">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Your Pulse is ready — now power up your strategy</p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Answer a few AI-guided questions to generate a tailored 90-day marketing strategy based on your Pulse results.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href={`/dashboard/clients/new?clientId=${clientId}&step=discovery`}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 shadow-md transition-all"
              >
                Start discovery
              </Link>
              <button
                type="button"
                onClick={() => setDiscoveryBannerDismissed(true)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 p-1.5 rounded-lg hover:bg-white/60 dark:hover:bg-slate-800/60 transition-colors"
                aria-label="Dismiss"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      {client.pulseReport && (
        <div className="p-5 bg-gradient-to-r from-violet-50 to-indigo-50 dark:from-violet-950/40 dark:to-indigo-950/40 rounded-2xl border border-indigo-100 dark:border-indigo-900/40 shadow-sm">
          <h3 className="text-sm font-semibold text-indigo-900 dark:text-indigo-200 mb-3 flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            Quick Wins
          </h3>
          <div className="space-y-2">
            {(!client.socialHandles || client.socialHandles.length === 0) && (
              <Link
                href={`/dashboard/${clientId}/edit`}
                className="flex items-center justify-between p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-500 transition-colors group"
              >
                <div>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">Connect social accounts</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Add Instagram, YouTube, etc. for better scoring</p>
                </div>
                <span className="text-indigo-500 group-hover:translate-x-0.5 transition-transform">&rarr;</span>
              </Link>
            )}
            {(!client.competitorWebsites || client.competitorWebsites.length === 0) && (
              <Link
                href={`/dashboard/${clientId}/edit`}
                className="flex items-center justify-between p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-500 transition-colors group"
              >
                <div>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">Add competitors</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">See how you compare in your market</p>
                </div>
                <span className="text-indigo-500 group-hover:translate-x-0.5 transition-transform">&rarr;</span>
              </Link>
            )}
            {!client.marketingStrategy && (
              <Link
                href={`/dashboard/${clientId}/strategy`}
                className="flex items-center justify-between p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-500 transition-colors group"
              >
                <div>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">Generate a strategy</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">AI creates a 90-day plan from your Pulse data</p>
                </div>
                <span className="text-indigo-500 group-hover:translate-x-0.5 transition-transform">&rarr;</span>
              </Link>
            )}
            {!client.websiteUrl && (
              <Link
                href={`/dashboard/${clientId}/edit`}
                className="flex items-center justify-between p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-500 transition-colors group"
              >
                <div>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">Add your website URL</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Enables SEO analysis and online footprint scanning</p>
                </div>
                <span className="text-indigo-500 group-hover:translate-x-0.5 transition-transform">&rarr;</span>
              </Link>
            )}
          </div>
        </div>
      )}
      {/* Presence Score */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="h-1 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500" aria-hidden />
        <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-indigo-600/80 mb-1">Digital presence</p>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Presence Score</h2>
            {client.pulseGeneratedAt && <p className="text-sm text-slate-400 mt-0.5">Last scan: {new Date(client.pulseGeneratedAt).toLocaleDateString()}</p>}
          </div>
          {canEdit && (
            <button
              onClick={handleRunPulse}
              disabled={runningPulse || !pulseAllowed}
              title={!pulseAllowed ? 'Add a website or social handle first' : undefined}
              className="px-5 py-2.5 text-sm font-semibold bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl hover:from-indigo-700 hover:to-violet-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-indigo-500/20 ring-1 ring-white/10"
            >
              {runningPulse ? (
                <span className="inline-flex items-center gap-2">
                  <span className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Scanning...
                </span>
              ) : score > 0 ? 'Refresh Pulse' : 'Run Pulse Check'}
            </button>
          )}
        </div>
        {!pulseAllowed && canEdit && (
          <div className="flex items-start gap-3 text-sm text-amber-800 bg-amber-50 border border-amber-100 rounded-xl px-4 py-3 mt-3">
            <svg className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
            <span>Add a <strong>website URL</strong> (Edit Profile) or at least one <strong>social handle</strong> / connected account (Channels) before running Pulse.</span>
          </div>
        )}
        {pulseError && (
          <div className="mb-4 p-3 bg-rose-50 text-rose-600 text-sm rounded-xl border border-rose-200 flex items-center justify-between gap-2">
            <span>{pulseError}</span>
            <button type="button" onClick={() => setPulseError(null)} className="text-rose-500 hover:text-rose-700 font-medium shrink-0">Dismiss</button>
          </div>
        )}
        {score > 0 ? (
          <div className="flex flex-col md:flex-row items-center gap-8">
            <div className="flex flex-col items-center gap-2 shrink-0">
              <ScoreRing score={score} size={140} />
            </div>
            <div className="flex-1 w-full space-y-3">
              {breakdownEntries.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 text-center md:text-left py-2">
                  Run <strong>Refresh Pulse</strong> to refresh dimension scores and guidance. If this persists, the stored breakdown may need a new scan.
                </p>
              ) : null}
              {breakdownEntries.map(({ key, val }) => {
                const { finding, recommendation } = guidanceForPulseDimension(key, val);
                const barGrad = val >= 70 ? 'from-emerald-400 to-emerald-500' : val >= 50 ? 'from-amber-400 to-amber-500' : 'from-rose-400 to-rose-500';
                return (
                  <div
                    key={key}
                    className="grid md:grid-cols-2 gap-3 p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 hover:bg-slate-50 dark:hover:bg-slate-900 hover:border-slate-200/80 dark:hover:border-slate-700 transition-colors group"
                  >
                    <div>
                      <div className="flex justify-between items-baseline gap-2 mb-2">
                        <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">{labelForPulseDimension(key)}</span>
                        <span className="text-sm font-bold tabular-nums" style={{ color: val >= 70 ? '#10b981' : val >= 50 ? '#f59e0b' : '#f43f5e' }}>{val}</span>
                      </div>
                      <div className="w-full bg-slate-200/60 dark:bg-slate-700/60 rounded-full h-2 overflow-hidden">
                        <div
                          className={`h-2 rounded-full bg-gradient-to-r ${barGrad}`}
                          style={{ width: `${val}%`, transition: 'width 0.6s ease' }}
                        />
                      </div>
                    </div>
                    <div className="text-sm text-slate-600 dark:text-slate-400 space-y-2 border-t border-slate-200/80 dark:border-slate-700/80 pt-3 md:border-t-0 md:border-s md:pt-0 md:ps-4 leading-relaxed">
                      <p>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">Finding: </span>
                        {finding}
                      </p>
                      <p>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">Recommendation: </span>
                        {recommendation}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <EmptyState
            embedded
            icon={
              <svg className="w-10 h-10 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
              </svg>
            }
            title="No Pulse data yet"
            description="Run a Pulse Check to analyze this brand's digital presence across website, social media, and brand assets."
            action={
              canEdit && pulseAllowed
                ? {
                    label: 'Run Pulse Check',
                    onClick: () => {
                      if (!runningPulse) void handleRunPulse();
                    },
                  }
                : undefined
            }
          />
        )}
        </div>
      </div>

      {pulseHistoryRows.length >= 2 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-5">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400 shrink-0 mt-0.5">
                <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>
              </span>
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Pulse Trend</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Monthly snapshots; dashed line is industry median when available.</p>
              </div>
            </div>
            <Link
              href={`/dashboard/${clientId}/pulse-benchmark`}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/40 px-3.5 py-1.5 rounded-lg transition-colors shrink-0"
            >
              Benchmark details
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
            </Link>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={pulseHistoryRows
                  .slice()
                  .sort((a, b) => a.snapshotMonth.localeCompare(b.snapshotMonth))
                  .map((r) => ({ label: r.snapshotMonth, score: r.score }))}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} stroke="#94a3b8" />
                <Tooltip />
                {benchmarkMedianLine != null && (
                  <ReferenceLine
                    y={benchmarkMedianLine}
                    stroke="#6366f1"
                    strokeDasharray="5 5"
                    label={{ value: "Industry median", fill: "#6366f1", fontSize: 11, position: "insideTopRight" }}
                  />
                )}
                <Line type="monotone" dataKey="score" stroke="#4f46e5" strokeWidth={2} dot={{ r: 4 }} name="Your score" />
              </LineChart>
            </ResponsiveContainer>
          </div>
          {pulseDelta && (
            <div className="flex flex-wrap gap-3 mt-4">
              {pulseDelta.deltaVsPrevious != null && (
                <span
                  className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ${
                    pulseDelta.deltaVsPrevious >= 0 ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                  }`}
                >
                  {pulseDelta.deltaVsPrevious >= 0 ? "+" : ""}
                  {pulseDelta.deltaVsPrevious} vs last month
                </span>
              )}
              {pulseDelta.deltaVs3MonthsAgo != null && (
                <span
                  className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ${
                    pulseDelta.deltaVs3MonthsAgo >= 0 ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                  }`}
                >
                  {pulseDelta.deltaVs3MonthsAgo >= 0 ? "+" : ""}
                  {pulseDelta.deltaVs3MonthsAgo} vs 3 months ago
                </span>
              )}
            </div>
          )}
        </div>
        </div>
      )}

      {/* Pulse Report — elaborative with strengths, weaknesses, improvements + downloadable */}
      {client.pulseReport && (
        <div
          className="relative bg-white dark:bg-slate-900 rounded-2xl shadow-md shadow-slate-200/60 border border-slate-200/90 dark:border-slate-700 overflow-hidden pulse-report-print"
          id="pulse-report-content"
        >
          <div
            className="h-1.5 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500"
            aria-hidden
          />
          <div className="p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-5 mb-8">
            <div className="space-y-2">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-indigo-600/90">Brand intelligence</p>
              <h3 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Pulse Report</h3>
              {client.pulseReport.generatedAt && (
                <p className="inline-flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 bg-slate-100/90 dark:bg-slate-800/90 px-3 py-1.5 rounded-full border border-slate-200/80 dark:border-slate-700">
                  <svg className="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Generated {new Date(client.pulseReport.generatedAt).toLocaleString()}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                void (async () => {
                  const printWindow = window.open('', '_blank');
                  if (!printWindow) return;
                  let qrDataUri: string | undefined;
                  try {
                    const QRCode = (await import('qrcode')).default;
                    const signupUrl = `${window.location.origin}${launchOfferSignupUrl()}`;
                    qrDataUri = await QRCode.toDataURL(signupUrl, { width: 140, margin: 1 });
                  } catch {
                    /* QR optional */
                  }
                  const html = buildPulseReportPrintHtml(client, score, breakdown, {
                    agencyName,
                    qrDataUri,
                    baseUrl: typeof window !== 'undefined' ? window.location.origin : CANONICAL_SITE_ORIGIN,
                  });
                  const timestamp = client.pulseReport?.generatedAt
                    ? new Date(client.pulseReport.generatedAt).toLocaleString()
                    : new Date().toLocaleString();
                  const esc = (s: string) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
                  const safeBizName = esc(client.businessName);
                  const footerBy = `Generated by Sabuji Pro — sabujipro.com · ${esc(timestamp)}`;
                  printWindow.document.write(`
                  <!DOCTYPE html>
                  <html>
                  <head>
                    <title>Pulse Report - ${safeBizName}</title>
                    <link href="https://fonts.googleapis.com/css2?family=Amaranth:wght@400;700&display=swap" rel="stylesheet" />
                    <style>
                      @page { margin: 1.8cm 1.5cm 2.4cm; }
                      body { font-family: system-ui, -apple-system, sans-serif; padding: 0; max-width: 800px; margin: 0 auto; color: #334155; font-size: 14px; }
                      h1 { font-size: 1.5rem; color: #0f172a; margin-bottom: 0.5rem; }
                      h2 { font-size: 1.1rem; margin: 1.5rem 0 0.75rem; border-bottom: 1px solid #e2e8f0; padding-bottom: 0.25rem; break-after: avoid; page-break-after: avoid; }
                      h3 { font-size: 0.95rem; color: #475569; margin: 1rem 0 0.5rem; break-after: avoid; page-break-after: avoid; }
                      p, li { font-size: 0.9rem; line-height: 1.5; margin: 0.25rem 0; orphans: 3; widows: 3; }
                      ul { margin: 0.25rem 0; padding-left: 1.25rem; }
                      .card, .improvement { break-inside: avoid; page-break-inside: avoid; margin-bottom: 0.5rem; }
                      .section-block { break-inside: avoid; page-break-inside: avoid; }
                      .watermark { position: fixed; top: 0; left: 0; right: 0; bottom: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 9999; }
                      .watermark span { font-family: 'Amaranth', sans-serif; font-size: 6rem; font-weight: 700; color: #94a3b8; opacity: 0.18; transform: rotate(-30deg); letter-spacing: 0.3rem; white-space: nowrap; text-transform: uppercase; }
                      .report-header { position: fixed; top: 0; left: 0; right: 0; padding: 0.25rem 2rem; font-size: 0.7rem; color: #94a3b8; text-align: right; border-bottom: 1px solid #f1f5f9; background: #fff; z-index: 9998; }
                      .report-footer { position: fixed; bottom: 0; left: 0; right: 0; padding: 0.35rem 2rem; font-size: 0.7rem; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; background: #fff; z-index: 9998; }
                      @media print {
                        .watermark span { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                        h2, h3 { break-after: avoid; page-break-after: avoid; }
                        .card, .improvement { break-inside: avoid; page-break-inside: avoid; }
                        .section-block { break-inside: avoid; page-break-inside: avoid; }
                        ul { break-inside: avoid; page-break-inside: avoid; }
                        tr { break-inside: avoid; page-break-inside: avoid; }
                      }
                    </style>
                  </head>
                  <body>
                    ${isEnterprise ? '' : '<div class="watermark" aria-hidden="true"><span>sabujipro.com</span></div>'}
                    <div class="report-header">Pulse Report - ${safeBizName}</div>
                    <div class="report-footer">${footerBy}</div>
                    ${html}
                  </body>
                  </html>
                `);
                printWindow.document.close();
                printWindow.focus();
                setTimeout(() => { printWindow.print(); printWindow.close(); }, 500);
                })();
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-gradient-to-br from-slate-800 to-slate-900 text-white rounded-xl shadow-lg shadow-slate-900/25 hover:from-slate-700 hover:to-slate-800 dark:from-slate-100 dark:to-slate-200 dark:text-slate-900 dark:hover:from-slate-200 dark:hover:to-slate-300 transition-all no-print ring-1 ring-white/10"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
              Download report (PDF)
            </button>
            <div className="relative no-print">
              <button
                type="button"
                onClick={() => setShareOpen(!shareOpen)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-gradient-to-br from-indigo-600 to-violet-600 text-white rounded-xl shadow-lg shadow-indigo-500/25 hover:from-indigo-500 hover:to-violet-500 transition-all ring-1 ring-white/10"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" /></svg>
                Share
              </button>
              {shareOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl z-50 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      const shareUrl = `${CANONICAL_SITE_ORIGIN}/pulse/${clientId}`;
                      const text = `Check out the Pulse Report for ${client.businessName} — Score: ${client.pulseReport?.score ?? score}/100`;
                      window.open(`https://wa.me/?text=${encodeURIComponent(text + '\n' + shareUrl)}`, '_blank');
                      setShareOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
                  >
                    <svg className="w-4 h-4 text-emerald-600 shrink-0" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.832-1.438A9.955 9.955 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2zm0 18a7.96 7.96 0 01-4.11-1.14l-.29-.175-3.01.79.8-2.93-.19-.3A7.96 7.96 0 014 12c0-4.411 3.589-8 8-8s8 3.589 8 8-3.589 8-8 8z"/></svg>
                    Share via WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const shareUrl = `${CANONICAL_SITE_ORIGIN}/pulse/${clientId}`;
                      const subject = `Pulse Report — ${client.businessName}`;
                      const body = `Here's the Pulse Report for ${client.businessName}.\n\nScore: ${client.pulseReport?.score ?? score}/100\n\nView full report: ${shareUrl}`;
                      window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, '_blank');
                      setShareOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors border-t border-slate-100 dark:border-slate-800"
                  >
                    <svg className="w-4 h-4 text-blue-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                    Share via Email
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const shareUrl = `${CANONICAL_SITE_ORIGIN}/pulse/${clientId}`;
                      navigator.clipboard.writeText(shareUrl).catch(() => {});
                      setShareCopied(true);
                      setTimeout(() => setShareCopied(false), 2000);
                      setShareOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors border-t border-slate-100 dark:border-slate-800"
                  >
                    <svg className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                    {shareCopied ? 'Link copied!' : 'Copy link'}
                  </button>
                </div>
              )}
            </div>
            </div>
          </div>

          {/* Summary */}
          <div className="mb-8 rounded-2xl overflow-hidden shadow-md shadow-indigo-500/8 border border-slate-200/60">
            <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950 px-6 sm:px-8 py-6 text-white relative">
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(99,102,241,0.15),transparent_60%)]" aria-hidden />
              <div className="relative flex flex-col sm:flex-row sm:items-center gap-5">
                <div className="flex items-center gap-5">
                  <div
                    className="relative flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-2xl bg-white/10 backdrop-blur-sm ring-2 ring-white/20 shadow-lg"
                    aria-hidden
                  >
                    <div className="text-center leading-none">
                      <span className="block text-2xl font-bold tabular-nums text-white">{client.pulseReport.score ?? score}</span>
                      <span className="text-sm font-semibold uppercase tracking-widest text-white/60">/ 100</span>
                    </div>
                  </div>
                  <div>
                    <p className="text-lg font-semibold text-white leading-tight">
                      {client.pulseReport.clientName ?? client.businessName}
                    </p>
                    {client.pulseReport.websiteUrl && (
                      <p className="text-sm text-indigo-300/90 truncate max-w-md mt-0.5">{client.pulseReport.websiteUrl}</p>
                    )}
                    {client.pulseReport.scoreLabel && (
                      <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full text-sm font-bold uppercase tracking-wide bg-white/10 text-white/80 border border-white/10">
                        {client.pulseReport.scoreLabel}
                      </span>
                    )}
                  </div>
                </div>
                {client.pulseReport.breakdown && (
                  <div className="flex flex-wrap gap-2 sm:ml-auto">
                    {(() => {
                      const rd = client.pulseReport.rawDimensions ?? (breakdown as Record<string, unknown>).rawDimensions ?? {};
                      const dims = typeof rd === 'object' && rd ? rd as Record<string, unknown> : {};
                      return [
                        { label: 'Website', val: typeof dims.website === 'number' ? dims.website : 0 },
                        { label: 'Social', val: typeof dims.social === 'number' ? dims.social : 0 },
                        { label: 'Brand', val: typeof dims.brand === 'number' ? dims.brand : 0 },
                      ];
                    })().map((row) => (
                      <div
                        key={row.label}
                        className={`flex items-center gap-2.5 rounded-xl bg-white/[0.08] backdrop-blur-sm border ${(() => { const v = row.val; return v < 40 ? 'border-rose-400/30' : v < 60 ? 'border-amber-300/30' : 'border-emerald-300/30'; })()} px-3.5 py-2 min-w-[140px]`}
                      >
                        <div className="flex flex-col gap-1 flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-white/60">{row.label}</span>
                            <span className="text-sm font-bold tabular-nums text-white">{row.val}</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${row.val < 40 ? 'bg-rose-500' : row.val < 60 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                              style={{ width: `${Math.min(row.val, 100)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Narrative Executive Summary */}
          {client.pulseReport.narrative && (
            <div className="mb-8 p-5 sm:p-6 bg-gradient-to-br from-sky-50 via-blue-50/80 to-indigo-50/60 dark:from-slate-900/80 dark:via-slate-900/80 dark:to-slate-900/80 rounded-2xl border border-blue-100/90 dark:border-blue-900/40 shadow-sm ring-1 ring-blue-100/50 dark:ring-blue-900/30">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-white/90 dark:bg-slate-800/90 shadow-sm rounded-xl flex items-center justify-center shrink-0 mt-0.5 ring-1 ring-blue-100 dark:ring-slate-600">
                  <svg className="w-5 h-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold uppercase tracking-wider text-blue-700/90 mb-2">Executive summary</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{client.pulseReport.narrative}</p>
                </div>
              </div>
            </div>
          )}

          {client.pulseReport.improvements && (() => {
            const imp = client.pulseReport.improvements as {
              website?: unknown[];
              social?: unknown[];
              brand?: unknown[];
            };
            const isObj = (x: unknown): x is { area?: string; recommendation?: string } =>
              x != null && typeof x === 'object' && 'recommendation' in (x as object);
            const web = Array.isArray(imp.website) ? imp.website : [];
            const soc = Array.isArray(imp.social) ? imp.social : [];
            const br = Array.isArray(imp.brand) ? imp.brand : [];
            const allItems = [...web, ...soc, ...br].slice(0, 3);
            if (allItems.length === 0) return null;

            const featureMap = (text: string): string => {
              const mappings: Array<{ p: RegExp; f: string }> = [
                { p: /og:image|open.?graph|share.?image|social.?preview/i, f: "AI Content Studio auto-generates branded social share images optimized for every platform." },
                { p: /whatsapp|wa\.me/i, f: "Content Studio — generate WhatsApp Business posts and calendars in Arabic and English in under 5 minutes." },
                { p: /google.?business|gmb|local.?seo|google.?map/i, f: "Local SEO Tools — optimize and automate your Google Business presence." },
                { p: /instagram|facebook|social.?media|posting|schedule/i, f: "Social Scheduler — plan, create, and auto-publish across all platforms from one calendar." },
                { p: /seo|meta.?desc|title.?tag|keyword|search.?engine/i, f: "SEO Audit & Tools — fix technical SEO issues and track keyword rankings." },
                { p: /brand|logo|identity|consistency/i, f: "Brand Vault — store brand assets, tone-of-voice, and ensure consistency across all content." },
                { p: /content|caption|copy/i, f: "Content Swipe — batch-generate 20 variations and approve the best in seconds." },
              ];
              for (const { p, f } of mappings) {
                if (p.test(text)) return f;
              }
              return "Sabuji Pro — run Pulse monthly, generate content, and publish from one workspace.";
            };

            return (
              <div className="mt-6 p-5 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/20 rounded-2xl border border-amber-200 dark:border-amber-800/40">
                <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-200 mb-3">Top actions to improve your score</h3>
                <ol className="space-y-3">
                  {allItems.map((item, i) => {
                    const text = typeof item === 'string' ? item : isObj(item) ? (item.recommendation ?? item.area ?? '') : '';
                    const area = typeof item === 'string' ? item : isObj(item) ? item.area ?? '' : '';
                    const rec = typeof item !== 'string' && isObj(item) ? item.recommendation : null;
                    return (
                      <li key={i} className="flex items-start gap-2">
                        <span className="flex-shrink-0 w-5 h-5 bg-amber-200 dark:bg-amber-800 text-amber-800 dark:text-amber-200 rounded-full flex items-center justify-center text-sm font-bold mt-0.5">
                          {i + 1}
                        </span>
                        <div>
                          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{area}</p>
                          {rec && <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">{rec}</p>}
                          <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-1 pl-2 border-l-2 border-indigo-300 dark:border-indigo-700">
                            <strong>→ Sabuji Pro fixes this:</strong> {featureMap(text)}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })()}

          <button
            type="button"
            onClick={() => setShowFullReport(!showFullReport)}
            className="mt-4 w-full py-2.5 text-sm font-medium text-indigo-600 dark:text-indigo-300 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/40 rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            {showFullReport ? 'Hide full report' : 'Explore full report'}
            <svg
              className={`w-4 h-4 transition-transform ${showFullReport ? 'rotate-180' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {showFullReport && (
            <>
          {/* Scan coverage — sources included in this pulse */}
          {client.pulseReport.scanCoverage && client.pulseReport.scanCoverage.length > 0 && (
            <div className={`mb-8 p-5 rounded-2xl bg-white dark:bg-slate-900 border shadow-sm border-l-4 ${failedScanItems.length > 0 ? 'border-slate-200/90 dark:border-slate-700 border-l-amber-400' : 'border-slate-200/90 dark:border-slate-700 border-l-emerald-400'}`}>
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <span className={`flex h-8 w-8 items-center justify-center rounded-lg ring-1 ${failedScanItems.length > 0 ? 'bg-amber-50 text-amber-600 ring-amber-100' : 'bg-emerald-50 text-emerald-600 ring-emerald-100'}`}>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
                  </span>
                  Scan coverage
                  {failedScanItems.length > 0 && (
                    <span className="text-sm font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                      {failedScanItems.length} incomplete
                    </span>
                  )}
                </h4>
                {canEdit && failedScanItems.length > 0 && (
                  <button
                    type="button"
                    onClick={handleRunPulse}
                    disabled={runningPulse}
                    className="px-3 py-1.5 text-sm font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg disabled:opacity-50 transition-colors"
                  >
                    {runningPulse ? 'Scanning...' : 'Re-scan'}
                  </button>
                )}
              </div>
              <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
                {client.pulseReport.scanCoverage.map((step) => (
                  <li key={step.id} className="flex gap-2">
                    <span className={step.completed ? 'text-emerald-600 shrink-0' : 'text-amber-500 shrink-0'}>{step.completed ? '✓' : '○'}</span>
                    <span>
                      <span className={`font-medium ${step.completed ? 'text-slate-800 dark:text-slate-200' : 'text-amber-800'}`}>{step.label}</span>
                      {step.detail && <span className={step.completed ? 'text-slate-500 dark:text-slate-400' : 'text-amber-600'}> — {step.detail}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Online footprint / mention index (Phase 2+3: grouped by provider) */}
          {client.pulseReport.onlineFootprint?.channels && client.pulseReport.onlineFootprint.channels.length > 0 && (() => {
            const fpChannels = client.pulseReport.onlineFootprint.channels as PulseFootprintChannel[];
            const integ = client.pulseReport.onlineFootprint.activeIntegrations;
            const groups = groupPulseFootprintChannels(fpChannels);
            const showNewsAttribution = fpChannels.some((c) => c.provider === 'newsapi' && c.status === 'ok');
            return (
            <div className="mb-8 p-5 sm:p-6 rounded-2xl bg-gradient-to-b from-indigo-50/40 to-white dark:from-indigo-950/40 dark:to-slate-900/80 border border-indigo-100/80 dark:border-indigo-900/40 shadow-sm">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-2 flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                </span>
                Online footprint & mentions
              </h4>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
                Multi-source scan across public databases, web search, news, and video platforms. Counts are estimates — not every mention on the internet.
              </p>
              {integ && (
                <div className="flex flex-wrap gap-2 mb-4">
                  <span className={`text-sm font-medium px-2 py-0.5 rounded-full border ${integ.wikipedia ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'}`}>Wikipedia</span>
                  <span className={`text-sm font-medium px-2 py-0.5 rounded-full border ${integ.webSearch ? 'bg-violet-50 text-violet-800 border-violet-200' : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'}`}>Web Search</span>
                  <span className={`text-sm font-medium px-2 py-0.5 rounded-full border ${integ.newsApi ? 'bg-sky-50 text-sky-800 border-sky-200' : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'}`}>News</span>
                  <span className={`text-sm font-medium px-2 py-0.5 rounded-full border ${integ.youtubeDataApi ? 'bg-red-50 text-red-800 border-red-200' : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'}`}>YouTube</span>
                </div>
              )}
              <div className="space-y-5">
                {groups.free.length > 0 && (
                  <div>
                    <h5 className="text-sm font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide mb-2">Free sources</h5>
                    <FootprintChannelCards channels={groups.free} accentClass="bg-slate-50/90 border-slate-200 dark:bg-slate-950/90 dark:border-slate-700" />
                  </div>
                )}
                {groups.google.length > 0 && (
                  <div>
                    <h5 className="text-sm font-semibold text-violet-700 uppercase tracking-wide mb-2">Google Web Search</h5>
                    <FootprintChannelCards channels={groups.google} accentClass="bg-violet-50/80 border-violet-100" />
                  </div>
                )}
                {groups.newsapi.length > 0 && (
                  <div>
                    <h5 className="text-sm font-semibold text-sky-700 uppercase tracking-wide mb-2">News Coverage</h5>
                    <FootprintChannelCards channels={groups.newsapi} accentClass="bg-sky-50/80 border-sky-100" />
                  </div>
                )}
                {groups.youtube.length > 0 && (
                  <div>
                    <h5 className="text-sm font-semibold text-red-700 uppercase tracking-wide mb-2">YouTube</h5>
                    <FootprintChannelCards channels={groups.youtube} accentClass="bg-red-50/60 border-red-100" />
                  </div>
                )}
                {groups.other.length > 0 && (
                  <div>
                    <h5 className="text-sm font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide mb-2">Other</h5>
                    <FootprintChannelCards channels={groups.other} accentClass="bg-indigo-50/80 border-indigo-100" />
                  </div>
                )}
              </div>
              {showNewsAttribution && (
                <p className="text-sm text-slate-400 dark:text-slate-500 mt-3">
                  News article data provided by third-party sources. Coverage may vary by region and plan.
                </p>
              )}
            </div>
            );
          })()}

          {/* Competitive landscape */}
          {client.pulseReport && (
            <CompetitiveLandscapeSection
              clientId={clientId}
              competitorAnalysis={client.pulseReport.competitorAnalysis ?? []}
              breakdown={{
                ...(client.pulseReport.breakdown ?? {}),
                ...(client.presenceBreakdown ?? {}),
              } as Record<string, number>}
              totalFollowers={client.pulseReport.totalFollowers}
              siteAnalyses={client.siteAnalyses}
              socialHandles={client.socialHandles}
              marketClient={{
                businessLocation: client.businessLocation,
                targetGeographies: client.targetGeographies ?? undefined,
              }}
              canEdit={canEdit}
              competitorCardExpanded={competitorCardExpanded}
              toggleCompetitorCard={toggleCompetitorCard}
              suggestState={suggestState}
              setSuggestState={setSuggestState}
              onRefresh={refetchClient}
              onRunPulse={handleRunPulse}
              apiFetch={apiFetch}
              savedCompetitorUrls={client.competitorWebsites}
            />
          )}

          {/* Social Reach Summary */}
          {Array.isArray(client.pulseReport.socialProfiles) && client.pulseReport.socialProfiles.some((p) => p.followers && p.followers > 0) && (
            <div className="mb-8 p-5 sm:p-6 rounded-2xl border border-violet-100 dark:border-violet-900/40 bg-gradient-to-br from-violet-50/40 to-white dark:from-violet-950/30 dark:to-slate-900/80 shadow-sm">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                </span>
                Social Reach
                {client.pulseReport.totalFollowers != null && client.pulseReport.totalFollowers > 0 && (
                  <span className="text-sm font-medium text-violet-600 bg-violet-50 px-2 py-0.5 rounded-full">{fmtFollowers(client.pulseReport.totalFollowers)} total</span>
                )}
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {client.pulseReport.socialProfiles.filter((p) => p.followers && p.followers > 0).map((p, i) => (
                  <div key={i} className="bg-white dark:bg-slate-900 rounded-xl p-3 text-center border border-violet-100/80 dark:border-violet-900/40 shadow-sm hover:border-violet-200 dark:hover:border-violet-700 transition-colors">
                    <p className="text-sm text-slate-500 dark:text-slate-400 capitalize mb-1">{p.platform}</p>
                    <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{fmtFollowers(p.followers)}</p>
                    {p.handle && <p className="text-sm text-slate-400 dark:text-slate-500">@{p.handle}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Content Flaws Checklist */}
          {client.pulseReport.contentFlaws && client.pulseReport.contentFlaws.length > 0 && (
            <div className="mb-8 p-5 sm:p-6 rounded-2xl border border-rose-100 dark:border-rose-900/40 bg-gradient-to-br from-rose-50/50 to-white dark:from-rose-950/30 dark:to-slate-900/80 shadow-sm">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
                </span>
                Content flaws ({client.pulseReport.contentFlaws.length})
              </h4>
              <div className="space-y-2">
                {client.pulseReport.contentFlaws.map((flaw, i) => (
                  <div key={i} className="p-3 bg-rose-50 rounded-xl border border-rose-100">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2">
                          {flaw.area}
                          <span className={`text-sm font-semibold px-1.5 py-0.5 rounded-full ${
                            flaw.severity === 'high' ? 'bg-rose-200 text-rose-800' :
                            flaw.severity === 'medium' ? 'bg-amber-200 text-amber-800' :
                            'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                          }`}>{flaw.severity}</span>
                        </p>
                        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">{flaw.issue}</p>
                        <p className="text-sm text-rose-700 mt-1.5 pt-1.5 border-t border-rose-100"><strong>Fix:</strong> {flaw.fix}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Areas to Strengthen */}
          {client.pulseReport.areasToStrengthen && client.pulseReport.areasToStrengthen.length > 0 && (
            <div className="mb-8 p-5 sm:p-6 rounded-2xl border border-violet-100 dark:border-violet-900/40 bg-gradient-to-br from-violet-50/40 to-white dark:from-violet-950/30 dark:to-slate-900/80 shadow-sm">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>
                </span>
                Areas to strengthen ({client.pulseReport.areasToStrengthen.length})
              </h4>
              <div className="grid gap-3 sm:grid-cols-2">
                {client.pulseReport.areasToStrengthen.map((area, i) => (
                  <div key={i} className="p-4 bg-violet-50 rounded-xl border border-violet-100">
                    <div className="flex items-center gap-2 mb-1.5">
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{area.area}</p>
                      <span className={`text-sm font-semibold px-1.5 py-0.5 rounded-full ${
                        area.impact === 'high' ? 'bg-violet-200 text-violet-800' :
                        area.impact === 'medium' ? 'bg-purple-100 text-purple-700' :
                        'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-400'
                      }`}>{area.impact} impact</span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mb-2">{area.description}</p>
                    <div className="bg-white dark:bg-slate-900 rounded-lg p-2.5 border border-violet-100 dark:border-violet-900/40">
                      <p className="text-sm text-violet-700"><strong>Example:</strong> {area.example}</p>
                      {area.before && (
                        <p className="text-sm mt-1"><span className="text-rose-600 font-medium">Before:</span> <span className="text-slate-600 dark:text-slate-400">{area.before}</span></p>
                      )}
                      {area.after && (
                        <p className="text-sm mt-0.5"><span className="text-emerald-600 font-medium">After:</span> <span className="text-slate-600 dark:text-slate-400">{area.after}</span></p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid lg:grid-cols-3 gap-5 lg:gap-6">
            {/* Strengths */}
            <div className="rounded-2xl border border-emerald-100/80 dark:border-emerald-900/40 bg-gradient-to-b from-emerald-50/40 to-white dark:from-emerald-950/30 dark:to-slate-900/80 p-5 lg:p-6 shadow-sm ring-1 ring-emerald-50 dark:ring-emerald-950/30">
              <h4 className="text-sm font-bold text-emerald-900 mb-4 pb-3 border-b border-emerald-100/80 flex items-center gap-2">
                <span className="w-2.5 h-2.5 bg-emerald-400 rounded-full shadow-sm shadow-emerald-300/50" /> Strengths
              </h4>
              <div className="space-y-4">
                {(client.pulseReport.strengths?.website?.length ?? client.pulseReport.inPlace?.website?.length) ? (
                  <div>
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400 uppercase mb-1">Website</p>
                    <ul className="text-sm text-slate-700 dark:text-slate-300 space-y-1.5">
                      {(client.pulseReport.strengths?.website ?? client.pulseReport.inPlace?.website ?? []).filter(Boolean).map((item, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-emerald-500 shrink-0">✓</span>
                          <span>{typeof item === 'string' ? item : (item && typeof item === 'object' && 'title' in item ? (item as { title: string; description?: string }).title : String(item ?? ''))} {item != null && typeof item === 'object' && 'description' in item && (item as { description?: string }).description && <span className="text-slate-500 dark:text-slate-400">— {(item as { description: string }).description}</span>}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {(client.pulseReport.strengths?.social?.length ?? client.pulseReport.inPlace?.social?.length) ? (
                  <div>
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400 uppercase mb-1">Social media</p>
                    <ul className="text-sm text-slate-700 dark:text-slate-300 space-y-1.5">
                      {(client.pulseReport.strengths?.social ?? client.pulseReport.inPlace?.social ?? []).filter(Boolean).map((item, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-emerald-500 shrink-0">✓</span>
                          <span>{typeof item === 'string' ? item : (item != null && typeof item === 'object' && 'title' in item ? (item as { title: string; description?: string }).title : String(item ?? ''))} {item != null && typeof item === 'object' && 'description' in item && (item as { description?: string }).description && <span className="text-slate-500 dark:text-slate-400">— {(item as { description: string }).description}</span>}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {(client.pulseReport.strengths?.brand?.length ?? client.pulseReport.inPlace?.brand?.length) ? (
                  <div>
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400 uppercase mb-1">Brand</p>
                    <ul className="text-sm text-slate-700 dark:text-slate-300 space-y-1.5">
                      {(client.pulseReport.strengths?.brand ?? client.pulseReport.inPlace?.brand ?? []).filter(Boolean).map((item, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-emerald-500 shrink-0">✓</span>
                          <span>{typeof item === 'string' ? item : (item != null && typeof item === 'object' && 'title' in item ? (item as { title: string; description?: string }).title : String(item ?? ''))} {item != null && typeof item === 'object' && 'description' in item && (item as { description?: string }).description && <span className="text-slate-500 dark:text-slate-400">— {(item as { description: string }).description}</span>}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {(!(client.pulseReport.strengths ?? client.pulseReport.inPlace)?.website?.length && !(client.pulseReport.strengths ?? client.pulseReport.inPlace)?.social?.length && !(client.pulseReport.strengths ?? client.pulseReport.inPlace)?.brand?.length) && (
                  <p className="text-sm text-slate-500 dark:text-slate-400">Run a Pulse Check to see strengths.</p>
                )}
              </div>
            </div>

            {/* Weaknesses */}
            <div className="rounded-2xl border border-rose-100/80 dark:border-rose-900/40 bg-gradient-to-b from-rose-50/40 to-white dark:from-rose-950/30 dark:to-slate-900/80 p-5 lg:p-6 shadow-sm ring-1 ring-rose-50 dark:ring-rose-950/30">
              <h4 className="text-sm font-bold text-rose-900 mb-4 pb-3 border-b border-rose-100/80 flex items-center gap-2">
                <span className="w-2.5 h-2.5 bg-rose-400 rounded-full shadow-sm shadow-rose-300/50" /> Weaknesses
              </h4>
              <div className="space-y-4">
                {client.pulseReport.weaknesses?.website && client.pulseReport.weaknesses.website.length > 0 && (
                  <div>
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400 uppercase mb-1">Website</p>
                    <ul className="text-sm text-slate-700 dark:text-slate-300 space-y-1.5">
                      {client.pulseReport.weaknesses.website.filter((item): item is NonNullable<typeof item> => item != null).map((item, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-rose-500 shrink-0">•</span>
                          <span><strong>{item?.title ?? ''}</strong> — {item?.description ?? ''}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {client.pulseReport.weaknesses?.social && client.pulseReport.weaknesses.social.length > 0 && (
                  <div>
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400 uppercase mb-1">Social media</p>
                    <ul className="text-sm text-slate-700 dark:text-slate-300 space-y-1.5">
                      {client.pulseReport.weaknesses.social.filter((item): item is NonNullable<typeof item> => item != null).map((item, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-rose-500 shrink-0">•</span>
                          <span>{item?.platform && <strong>[{item.platform}] </strong>}{item?.title ?? ''} — {item?.description ?? ''}</span>
                        </li>
                      ))}
                    </ul>
                    {showSocialPrompt && (
                      <button onClick={goToChannels} className="mt-2 text-sm font-medium text-indigo-600 hover:text-indigo-700 hover:underline">Connect missing platforms →</button>
                    )}
                  </div>
                )}
                {client.pulseReport.weaknesses?.brand && client.pulseReport.weaknesses.brand.length > 0 && (
                  <div>
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400 uppercase mb-1">Brand</p>
                    <ul className="text-sm text-slate-700 dark:text-slate-300 space-y-1.5">
                      {client.pulseReport.weaknesses.brand.filter((item): item is NonNullable<typeof item> => item != null).map((item, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-rose-500 shrink-0">•</span>
                          <span><strong>{item?.title ?? ''}</strong> — {item?.description ?? ''}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {(!client.pulseReport.weaknesses?.website?.length && !client.pulseReport.weaknesses?.social?.length && !client.pulseReport.weaknesses?.brand?.length) && (
                  <p className="text-sm text-slate-500 dark:text-slate-400">No weaknesses identified.</p>
                )}
              </div>
            </div>

            {/* Areas of improvement with recommendations */}
            <div className="rounded-2xl border border-amber-100/80 dark:border-amber-900/40 bg-gradient-to-b from-amber-50/50 to-white dark:from-amber-950/30 dark:to-slate-900/80 p-5 lg:p-6 shadow-sm ring-1 ring-amber-50 dark:ring-amber-950/30">
              <h4 className="text-sm font-bold text-amber-950 mb-4 pb-3 border-b border-amber-100/80 flex items-center gap-2">
                <span className="w-2.5 h-2.5 bg-amber-400 rounded-full shadow-sm shadow-amber-300/50" /> Areas of improvement & recommendations
              </h4>
              <div className="space-y-4">
                {(() => {
                  const imp = client.pulseReport.improvements;
                  const isNewFormat = imp && typeof imp.website?.[0] === 'object' && imp.website?.[0] != null && 'recommendation' in (imp.website[0] as object);
                  const websiteItems = isNewFormat ? (imp.website as Array<{ area: string; detail: string; recommendation: string; priority?: string }>) : (client.pulseReport.improvementsLegacy?.website ?? (imp?.website as string[] | undefined) ?? []);
                  const socialItems = isNewFormat ? (imp.social as Array<{ area: string; detail: string; recommendation: string; platform?: string; priority?: string }>) : (client.pulseReport.improvementsLegacy?.social ?? (imp?.social as string[] | undefined) ?? []);
                  const brandItems = isNewFormat ? (imp.brand as Array<{ area: string; detail: string; recommendation: string; priority?: string }>) : (client.pulseReport.improvementsLegacy?.brand ?? (imp?.brand as string[] | undefined) ?? []);
                  return (
                    <>
                      {websiteItems.length > 0 && (
                        <div>
                          <p className="text-sm font-medium text-slate-500 dark:text-slate-400 uppercase mb-1">Website</p>
                          <div className="space-y-3">
                            {websiteItems.map((item, i) => {
                              const obj = typeof item === 'object' && item !== null ? (item as { area?: string; detail?: string; recommendation?: string; priority?: string }) : null;
                              return (
                              <div key={i} className="p-3 bg-amber-50 rounded-xl border border-amber-100">
                                {obj ? (
                                  <>
                                    <p className="font-medium text-slate-800">{obj.area ?? ''}</p>
                                    <p className="text-sm text-slate-600 mt-0.5">{obj.detail ?? ''}</p>
                                    <p className="text-sm text-amber-800 mt-2 border-t border-amber-200 pt-2"><strong>Recommendation:</strong> {obj.recommendation ?? ''}</p>
                                    {obj.priority ? <span className="inline-block mt-1 text-sm px-2 py-0.5 rounded bg-amber-200 text-amber-900">{String(obj.priority)} priority</span> : null}
                                  </>
                                ) : (
                                  <p className="text-sm text-slate-700">{typeof item === 'string' ? item : ''}</p>
                                )}
                              </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      {socialItems.length > 0 && (
                        <div>
                          <p className="text-sm font-medium text-slate-500 dark:text-slate-400 uppercase mb-1">Social media</p>
                          <div className="space-y-3">
                            {socialItems.map((item, i) => {
                              const obj = typeof item === 'object' && item !== null ? (item as { area?: string; detail?: string; recommendation?: string; platform?: string; priority?: string }) : null;
                              return (
                              <div key={i} className="p-3 bg-amber-50 rounded-xl border border-amber-100">
                                {obj ? (
                                  <>
                                    <p className="font-medium text-slate-800">{obj.platform ? `[${obj.platform}] ` : ''}{obj.area ?? ''}</p>
                                    <p className="text-sm text-slate-600 mt-0.5">{obj.detail ?? ''}</p>
                                    <p className="text-sm text-amber-800 mt-2 border-t border-amber-200 pt-2"><strong>Recommendation:</strong> {obj.recommendation ?? ''}</p>
                                    {obj.priority ? <span className="inline-block mt-1 text-sm px-2 py-0.5 rounded bg-amber-200 text-amber-900">{String(obj.priority)} priority</span> : null}
                                  </>
                                ) : (
                                  <p className="text-sm text-slate-700">{typeof item === 'string' ? item : ''}</p>
                                )}
                              </div>
                              );
                            })}
                          </div>
                          {showSocialPrompt && <button onClick={goToChannels} className="mt-2 text-sm font-medium text-indigo-600 hover:text-indigo-700 hover:underline">Connect missing platforms →</button>}
                        </div>
                      )}
                      {brandItems.length > 0 && (
                        <div>
                          <p className="text-sm font-medium text-slate-500 dark:text-slate-400 uppercase mb-1">Brand</p>
                          <div className="space-y-3">
                            {brandItems.map((item, i) => {
                              const obj = typeof item === 'object' && item !== null ? (item as { area?: string; detail?: string; recommendation?: string; priority?: string }) : null;
                              return (
                              <div key={i} className="p-3 bg-amber-50 rounded-xl border border-amber-100">
                                {obj ? (
                                  <>
                                    <p className="font-medium text-slate-800">{obj.area ?? ''}</p>
                                    <p className="text-sm text-slate-600 mt-0.5">{obj.detail ?? ''}</p>
                                    <p className="text-sm text-amber-800 mt-2 border-t border-amber-200 pt-2"><strong>Recommendation:</strong> {obj.recommendation ?? ''}</p>
                                    {obj.priority ? <span className="inline-block mt-1 text-sm px-2 py-0.5 rounded bg-amber-200 text-amber-900">{String(obj.priority)} priority</span> : null}
                                  </>
                                ) : (
                                  <p className="text-sm text-slate-700">{typeof item === 'string' ? item : ''}</p>
                                )}
                              </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      {websiteItems.length === 0 && socialItems.length === 0 && brandItems.length === 0 && (
                        <p className="text-sm text-slate-500 dark:text-slate-400">No improvement areas identified.</p>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          </div>

            </>
          )}
          </div>
        </div>
      )}

      {/* Attention + Wins side by side */}
      <CollapsibleSection
        title="Insights & Actions"
        subtitle={`${gaps.length} areas need attention, ${wins.length} discoveries`}
        defaultOpen={gaps.length > 0 || wins.length > 0}
      >
      <div className="grid md:grid-cols-2 gap-6">
        {gaps.length > 0 && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <span className="w-2 h-2 bg-amber-400 rounded-full" /> Needs attention ({gaps.length})
              </h3>
              {canEdit && (
                <button onClick={() => onOpenEditModal()}
                  className="text-sm font-medium text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 px-3 py-1.5 rounded-lg transition-colors">
                  Update website & profile
                </button>
              )}
            </div>
            <div className="space-y-2">
              {gaps.filter((g): g is NonNullable<typeof g> => g != null).slice(0, 6).map((g, i) => (
                <div key={i} className="p-3 bg-amber-50 rounded-xl border border-amber-100">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{g?.title ?? ''}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">{g?.description ?? ''}</p>
                </div>
              ))}
            </div>
            {showSocialPrompt && (
              <div className="mt-4 p-4 bg-indigo-50 rounded-xl border border-indigo-200">
                <p className="text-sm font-medium text-indigo-900 mb-1">Add missing social platforms</p>
                <p className="text-sm text-indigo-700 mb-3">Connect accounts to schedule and publish content for this brand.</p>
                <button onClick={goToChannels}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
                  Go to Channels → Connect platforms
                </button>
              </div>
            )}
          </div>
        )}
        {wins.length > 0 && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-2">
              <span className="w-2 h-2 bg-emerald-400 rounded-full" /> Discoveries ({wins.length})
            </h3>
            <div className="space-y-2">
              {wins.filter((w): w is NonNullable<typeof w> => w != null).map((w, i) => (
                <div key={i} className="p-3 bg-emerald-50 rounded-xl border border-emerald-100">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{w?.title ?? ''}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">{w?.description ?? ''}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      </CollapsibleSection>

      {/* About + KYC */}
      <CollapsibleSection title="Business Profile & Status" defaultOpen={false}>
      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-slate-50 dark:bg-slate-950 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Business profile</h3>
            {canEdit && (
              <button onClick={() => onOpenEditModal()}
                className="text-sm font-medium text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 px-3 py-1.5 rounded-lg transition-colors">
                Edit profile
              </button>
            )}
          </div>
          <dl className="space-y-2 text-sm">
            <div><dt className="text-slate-400 dark:text-slate-500">Website</dt><dd className="text-slate-700 dark:text-slate-300 mt-0.5 break-all">{client.websiteUrl ? <a href={client.websiteUrl} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">{client.websiteUrl}</a> : '—'}</dd></div>
            <div><dt className="text-slate-400 dark:text-slate-500">Description</dt><dd className="text-slate-700 dark:text-slate-300 mt-0.5">{client.businessDescription || '—'}</dd></div>
            {client.businessLocation && <div><dt className="text-slate-400 dark:text-slate-500">Location</dt><dd className="text-slate-700 dark:text-slate-300 mt-0.5">{client.businessLocation}</dd></div>}
            {client.legalName && <div><dt className="text-slate-400 dark:text-slate-500">Legal name</dt><dd className="text-slate-700 dark:text-slate-300 mt-0.5">{client.legalName}</dd></div>}
            {client.contactName && <div><dt className="text-slate-400 dark:text-slate-500">Contact</dt><dd className="text-slate-700 dark:text-slate-300 mt-0.5">{client.contactName}{client.contactEmail ? ` (${client.contactEmail})` : ''}</dd></div>}
          </dl>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">Quick status</h3>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Content', value: client._count?.contentCalendar ?? 0 },
              { label: 'Campaigns', value: client._count?.campaigns ?? 0 },
              { label: 'Creatives', value: client._count?.creatives ?? 0 },
              { label: 'Brand assets', value: client._count?.brandAssets ?? 0 },
            ].map((s) => (
              <div key={s.label} className="bg-slate-50 dark:bg-slate-950 rounded-xl p-3 text-center">
                <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{s.value}</p>
                <p className="text-sm text-slate-500 dark:text-slate-400">{s.label}</p>
              </div>
            ))}
          </div>
          {!client.marketingStrategy && canEdit && (
            <Link href={`/dashboard/clients/new?clientId=${clientId}&step=discovery`} prefetch={false}
              className="mt-4 block text-center py-2.5 bg-violet-50 text-violet-600 rounded-xl text-sm font-medium hover:bg-violet-100 transition-colors border border-violet-200">
              Start 90-day discovery
            </Link>
          )}
          {client.marketingStrategy && (
            <div className="mt-4 p-3 bg-emerald-50 rounded-xl border border-emerald-200">
              <p className="text-sm font-medium text-emerald-800">Strategy active</p>
              <p className="text-sm text-emerald-600">{client.marketingStrategy.strategyTitle}</p>
            </div>
          )}
        </div>
      </div>

      {/* Site analyses */}
      {(client.siteAnalyses?.length ?? 0) > 0 && (
        <div className="bg-slate-50 dark:bg-slate-950 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">Site analyses</h3>
          <div className="space-y-2">
            {client.siteAnalyses!.filter((a): a is NonNullable<typeof a> => a != null).slice(0, 5).map((a) => (
              <div key={a.id} className="flex items-center justify-between p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800">
                <div>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate max-w-xs">{a?.title ?? a?.url ?? ''}</p>
                  <p className="text-sm text-slate-400 dark:text-slate-500">{a.type} &middot; {new Date(a.crawledAt).toLocaleDateString()}</p>
                </div>
                {a.seoScore != null && (
                  <span className={`text-sm font-bold ${a.seoScore >= 70 ? 'text-emerald-600' : a.seoScore >= 50 ? 'text-amber-600' : 'text-rose-600'}`}>{a.seoScore}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      </CollapsibleSection>
    </div>
  );
}
