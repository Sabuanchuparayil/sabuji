'use client';

import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { StrategyDisplay } from '@/components/strategy/StrategyDisplay';
import { ContentCalendar } from '@/components/content/ContentCalendar';
import { ContentAbTestsTab } from '@/components/content/ContentAbTestsTab';
import { ContentSwipeTab } from '@/components/content/ContentSwipeTab';
import { ClientDetailSkeleton } from '@/components/ui/Skeleton';
import { StakeholdersTab } from '@/components/dashboard/StakeholdersTab';
import { CreativesTab } from '@/components/dashboard/CreativesTab';
import { BrandAssetsTab } from '@/components/dashboard/BrandAssetsTab';
import { AnalysisTab } from '@/components/dashboard/AnalysisTab';
import { ConnectionsTab } from '@/components/dashboard/ConnectionsTab';
import { PendingApprovals } from '@/components/dashboard/PendingApprovals';
import { CompetitiveLandscapeSection } from '@/components/dashboard/CompetitiveLandscapeSection';
import { CollapsibleSection } from '@/components/ui/CollapsibleSection';
import { CampaignsTab } from '@/components/dashboard/CampaignsTab';
import { CampaignRequirementsTab } from '@/components/dashboard/CampaignRequirementsTab';
import { BrandVoiceCard } from '@/components/dashboard/BrandVoiceCard';
import { IntelligenceBrief } from '@/components/dashboard/IntelligenceBrief';
import {
  pulseBreakdownEntries,
  labelForPulseDimension,
  guidanceForPulseDimension,
} from '@/lib/presence-dimension-copy';
import { useWhiteLabel } from '@/components/providers/WhiteLabelProvider';
import { clientMayRunPulseUi } from '@/lib/pulse-gate';
import { inferMarketFromClient, primaryIndustryForBenchmarks } from '@/lib/client-market';
import { Breadcrumb } from '@/components/navigation/Breadcrumb';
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

type Section = 'pulse' | 'strategy' | 'studio' | 'channels' | 'team';
type SubTab = string;

interface Client {
  id: string;
  businessName: string;
  industry: string;
  businessDescription: string;
  targetAudience: string;
  websiteUrl?: string | null;
  competitorWebsites?: string[];
  presenceScore?: number | null;
  presenceBreakdown?: Record<string, unknown> | null;
  pulseGeneratedAt?: string | null;
  onboardingStatus?: string;
  lifecycleStatus?: string;
  connectedPlatforms?: Array<{ platform: string; accountHandle: string }>;
  contactEmail?: string | null;
  contactName?: string | null;
  legalName?: string | null;
  businessLocation?: string | null;
  targetGeographies?: string[] | null;
  serviceArea?: string | null;
  currency?: string | null;
  timezone?: string | null;
  languages?: string[];
  insights?: Array<{ id: string; insightType: string; title: string; description: string; platform: string; confidence: number }>;
  siteAnalyses?: Array<{
    id: string;
    url: string;
    type: string;
    seoScore: number | null;
    title: string | null;
    crawledAt: string;
    seoNotes?: unknown;
  }>;
  socialHandles?: Array<{ id: string; platform: string; handle: string | null; profileUrl: string | null; followers?: number | null; followersUpdatedAt?: string | null }>;
  marketingStrategy?: {
    id: string;
    strategyTitle: string;
    executiveSummary: string;
    contentThemes: string[];
    contentPillars?: Array<{ name: string; allocationPercent: number; description: string }>;
    keyMessages: string[];
    platformStrategies: Record<string, unknown>;
    budgetAllocation: Record<string, unknown>;
    expectedResults: Record<string, unknown>;
    implementationTimeline: string;
    keyMilestones: string[];
    horizonDays?: number;
    startedAt?: string | null;
    predictions: Array<{ predictionType: string; timeframe: string; predictedValue: number; confidence: number }>;
  };
  contentCalendar?: Array<{
    id: string;
    platform: string;
    contentType: string;
    title: string;
    caption: string;
    scheduledFor: string | null;
    posted: boolean;
    hashtags?: string[];
    imageUrl?: string | null;
    videoUrl?: string | null;
  }>;
  performanceMetrics?: Array<{ date: string; platform: string; impressions: number; engagements: number; conversions: number; spend: number }>;
  _count?: { contentCalendar?: number; campaigns?: number; creatives?: number; stakeholders?: number; brandAssets?: number };
  pulseReport?: {
    generatedAt?: string;
    score?: number;
    scoreLabel?: string;
    clientName?: string;
    websiteUrl?: string;
    breakdown?: Record<string, number>;
    inPlace?: { website?: string[]; social?: string[]; brand?: string[] };
    improvements?: { website?: string[]; social?: string[]; brand?: string[] } | {
      website?: Array<{ area: string; detail: string; recommendation: string; priority?: string }>;
      social?: Array<{ area: string; detail: string; recommendation: string; platform?: string; priority?: string }>;
      brand?: Array<{ area: string; detail: string; recommendation: string; priority?: string }>;
    };
    improvementsLegacy?: { website?: string[]; social?: string[]; brand?: string[] };
    strengths?: {
      website?: Array<{ title: string; description: string }>;
      social?: Array<{ platform?: string; title: string; description: string }>;
      brand?: Array<{ title: string; description: string }>;
    };
    weaknesses?: {
      website?: Array<{ title: string; description: string }>;
      social?: Array<{ platform?: string; title: string; description: string }>;
      brand?: Array<{ title: string; description: string }>;
    };
    assetsCrawled?: Array<{ type: string; name: string; url: string; stored: boolean }>;
    narrative?: string;
    contentFlaws?: Array<{ area: string; issue: string; fix: string; severity: string }>;
    areasToStrengthen?: Array<{ area: string; description: string; example: string; before?: string; after?: string; impact: string }>;
    socialProfiles?: Array<{ platform: string; handle?: string | null; profileUrl?: string | null; followers?: number | null; followersUpdatedAt?: string | null }>;
    rawDimensions?: { website?: number; social?: number; brand?: number };
    totalFollowers?: number;
    discoverySummary?: string;
    scanCoverage?: Array<{ id: string; label: string; completed: boolean; detail?: string }>;
    competitorAnalysis?: Array<{
      url: string;
      host: string;
      seoScore: number | null;
      title: string | null;
      techStack: string[];
      crawlOk: boolean;
      error?: string;
      socialProfiles: Array<{ platform: string; handle: string; profileUrl: string; followers: number | null }>;
      vsYourWebsite?: { yourSeoScore: number; competitorSeoScore: number; delta: number };
      followerComparison?: Array<{ platform: string; yours: number; theirs: number; delta: number }>;
      market?: string;
      ogImage?: string | null;
      estimatedContentCount?: number;
      conversionSignals?: string[];
      responseTimeMs?: number;
      pageSizeKb?: number;
      headingKeywords?: string[];
      keywordGaps?: string[];
    }>;
    onlineFootprint?: {
      generatedAt?: string;
      activeIntegrations?: {
        wikipedia?: boolean;
        googleCse?: boolean;
        newsApi?: boolean;
        youtubeDataApi?: boolean;
      };
      channels?: Array<{
        id: string;
        label: string;
        status: string;
        count?: number;
        note?: string;
        provider?: string;
        providerLabel?: string;
        topLinks?: Array<{ title: string; url: string }>;
      }>;
    };
  };
}

type PulseFootprintChannel = NonNullable<NonNullable<Client['pulseReport']>['onlineFootprint']>['channels'] extends (infer E)[] | undefined ? E : never;

function groupPulseFootprintChannels(channels: PulseFootprintChannel[]) {
  const free = channels.filter((c) => c.provider === 'free');
  const google = channels.filter((c) => c.provider === 'google_cse');
  const newsapi = channels.filter((c) => c.provider === 'newsapi');
  const youtube = channels.filter((c) => c.provider === 'youtube_data');
  const other = channels.filter((c) => !c.provider);
  return { free, google, newsapi, youtube, other };
}

function FootprintChannelCards({
  channels,
  accentClass,
}: {
  channels: PulseFootprintChannel[];
  accentClass: string;
}) {
  if (channels.length === 0) return null;
  return (
    <div className="space-y-3">
      {channels.map((ch) => {
        const isError = ch.status === 'error';
        const isNotConfigured = ch.status === 'not_configured';
        const cardClass = isError
          ? 'p-4 rounded-2xl border shadow-sm bg-rose-50/60 border-rose-200'
          : isNotConfigured
            ? 'p-4 rounded-2xl border shadow-sm bg-amber-50/60 border-amber-200'
            : `p-4 rounded-2xl border shadow-sm ${accentClass}`;
        return (
        <div key={ch.id} className={cardClass}>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            {ch.providerLabel && (
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 bg-white/80 px-1.5 py-0.5 rounded border border-slate-200/80">
                {ch.providerLabel}
              </span>
            )}
            <p className="text-sm font-medium text-slate-900">{ch.label}</p>
            {isError && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700">Issue detected</span>
            )}
            {isNotConfigured && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700">Not configured</span>
            )}
          </div>
          {ch.status === 'ok' && ch.count != null ? (
            <p className="text-xs text-slate-600">
              ~{ch.count.toLocaleString()} results (estimate)
              {ch.note ? ` — ${ch.note}` : ''}
            </p>
          ) : (
            <p className={`text-xs ${isError ? 'text-rose-700' : isNotConfigured ? 'text-amber-700' : 'text-slate-600'}`}>
              {ch.note || ch.status.replace(/_/g, ' ')}
            </p>
          )}
          {ch.topLinks && ch.topLinks.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs">
              {ch.topLinks.map((l, i) => (
                <li key={i}>
                  <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline break-all">
                    {(l.title || l.url).slice(0, 90)}
                    {(l.title || l.url).length > 90 ? '…' : ''}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        );
      })}
    </div>
  );
}

function escapeHtml(str: unknown): string {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ── Build print-ready HTML for Pulse Report ── */
function buildPulseReportPrintHtml(
  client: Client,
  score: number,
  breakdown: Record<string, unknown>
): string {
  const r = client.pulseReport!;
  const rd = r.rawDimensions ?? (breakdown as Record<string, unknown>).rawDimensions ?? {} as Record<string, unknown>;
  const dims = typeof rd === 'object' && rd ? rd as Record<string, unknown> : {};
  const sb = (b: string) => `<li style="margin:0.25rem 0">${b}</li>`;
  const esc = escapeHtml;

  const mapStrength = (x: unknown) =>
    typeof x === 'string' ? esc(x) : `<strong>${esc(x != null && typeof x === 'object' && 'title' in x ? (x as { title: string }).title : '')}</strong> — ${esc(x != null && typeof x === 'object' && 'description' in x ? ((x as { description?: string }).description || '') : '')}`;
  const strengthsWeb = (r.strengths?.website ?? r.inPlace?.website ?? []).filter(Boolean).map(mapStrength);
  const strengthsSocial = (r.strengths?.social ?? r.inPlace?.social ?? []).filter(Boolean).map(mapStrength);
  const strengthsBrand = (r.strengths?.brand ?? r.inPlace?.brand ?? []).filter(Boolean).map(mapStrength);

  const imp = r.improvements;
  const isNewFormat = imp && typeof (imp as Record<string, unknown[]>)?.website?.[0] === 'object' && (imp as { website?: unknown[] }).website?.[0] != null && 'recommendation' in ((imp as { website?: unknown[] }).website![0] as object);
  const webItems = isNewFormat ? (imp as { website?: Array<{ area: string; detail: string; recommendation: string; priority?: string }> }).website ?? [] : ((r.improvementsLegacy?.website ?? (imp as { website?: string[] })?.website ?? []) as string[]).map((a) => ({ area: a, detail: '', recommendation: '' }));
  const socialItems = isNewFormat ? (imp as { social?: Array<{ area: string; detail: string; recommendation: string; platform?: string; priority?: string }> }).social ?? [] : ((r.improvementsLegacy?.social ?? (imp as { social?: string[] })?.social ?? []) as string[]).map((a) => ({ area: a, detail: '', recommendation: '', platform: '' }));
  const brandItems = isNewFormat ? (imp as { brand?: Array<{ area: string; detail: string; recommendation: string; priority?: string }> }).brand ?? [] : ((r.improvementsLegacy?.brand ?? (imp as { brand?: string[] })?.brand ?? []) as string[]).map((a) => ({ area: a, detail: '', recommendation: '' }));

  const impBlock = (items: Array<{ area: string; detail: string; recommendation: string; platform?: string; priority?: string }>, label: string) => {
    const filtered = items.filter((i): i is NonNullable<typeof i> => i != null);
    if (filtered.length === 0) return '';
    return `
      <h3 style="font-size:0.9rem;color:#475569;margin:1rem 0 0.5rem">${esc(label)}</h3>
      ${filtered.map((i) => `
        <div class="improvement" style="background:#fef3c7;padding:0.75rem;margin:0.5rem 0;border-radius:0.5rem;border-left:3px solid #f59e0b">
          <p style="margin:0;font-weight:600">${i.platform ? `[${esc(i.platform)}] ` : ''}${esc(i.area)}</p>
          ${i.detail ? `<p style="margin:0.25rem 0 0;font-size:0.85rem;color:#64748b">${esc(i.detail)}</p>` : ''}
          ${i.recommendation ? `<p style="margin:0.5rem 0 0;font-size:0.9rem;border-top:1px solid #fde68a;padding-top:0.5rem"><strong>Recommendation:</strong> ${esc(i.recommendation)}</p>` : ''}
          ${i.priority ? `<span style="display:inline-block;margin-top:0.25rem;font-size:0.75rem;padding:0.125rem 0.5rem;border-radius:0.25rem;background:#fde68a;color:#92400e">${esc(i.priority)} priority</span>` : ''}
        </div>
      `).join('')}
    `;
  };

  const narrativeHtml = r.narrative ? `<div style="background:#eff6ff;padding:1rem;border-radius:0.5rem;margin-bottom:1.5rem;border:1px solid #bfdbfe;border-left:3px solid #3b82f6"><p style="margin:0;font-size:0.9rem;color:#1e40af;font-weight:600">Executive Summary</p><p style="margin:0.5rem 0 0;font-size:0.9rem;color:#1e3a5f;line-height:1.6">${esc(r.narrative)}</p></div>` : '';

  const contentFlawsHtml = (r.contentFlaws && r.contentFlaws.length > 0) ? `
    <h2 style="font-size:1.1rem;color:#be123c;margin:1.5rem 0 0.75rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.25rem">Content Flaws</h2>
    ${r.contentFlaws.map((f: { area: string; issue: string; fix: string; severity: string }) => `
      <div style="background:#fff1f2;padding:0.75rem;margin:0.5rem 0;border-radius:0.5rem;border-left:3px solid ${f.severity === 'high' ? '#e11d48' : f.severity === 'medium' ? '#f59e0b' : '#6b7280'}">
        <p style="margin:0;font-weight:600">${esc(f.area)} <span style="font-size:0.75rem;padding:0.125rem 0.5rem;border-radius:0.25rem;background:${f.severity === 'high' ? '#fecdd3' : f.severity === 'medium' ? '#fde68a' : '#e5e7eb'};color:${f.severity === 'high' ? '#9f1239' : f.severity === 'medium' ? '#92400e' : '#374151'}">${esc(f.severity)}</span></p>
        <p style="margin:0.25rem 0 0;font-size:0.85rem;color:#64748b">${esc(f.issue)}</p>
        <p style="margin:0.5rem 0 0;font-size:0.9rem"><strong>Fix:</strong> ${esc(f.fix)}</p>
      </div>
    `).join('')}
  ` : '';

  const areasHtml = (r.areasToStrengthen && r.areasToStrengthen.length > 0) ? `
    <h2 style="font-size:1.1rem;color:#7c3aed;margin:1.5rem 0 0.75rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.25rem">Areas to Strengthen</h2>
    ${r.areasToStrengthen.map((a: { area: string; description: string; example: string; before?: string; after?: string; impact: string }) => `
      <div style="background:#f5f3ff;padding:0.75rem;margin:0.5rem 0;border-radius:0.5rem;border-left:3px solid #7c3aed">
        <p style="margin:0;font-weight:600">${esc(a.area)} <span style="font-size:0.75rem;padding:0.125rem 0.5rem;border-radius:0.25rem;background:${a.impact === 'high' ? '#ddd6fe' : a.impact === 'medium' ? '#e9d5ff' : '#f3e8ff'};color:#5b21b6">${esc(a.impact)} impact</span></p>
        <p style="margin:0.25rem 0 0;font-size:0.85rem;color:#64748b">${esc(a.description)}</p>
        <p style="margin:0.5rem 0 0;font-size:0.9rem"><strong>Example:</strong> ${esc(a.example)}</p>
        ${a.before ? `<p style="margin:0.25rem 0 0;font-size:0.85rem"><span style="color:#dc2626">Before:</span> ${esc(a.before)}</p>` : ''}
        ${a.after ? `<p style="margin:0.25rem 0 0;font-size:0.85rem"><span style="color:#16a34a">After:</span> ${esc(a.after)}</p>` : ''}
      </div>
    `).join('')}
  ` : '';

  const scanCov = (r.scanCoverage && r.scanCoverage.length > 0) ? `
    <h2 style="font-size:1.1rem;color:#0f172a;margin:1.5rem 0 0.75rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.25rem">Scan coverage</h2>
    <ul style="margin:0;padding-left:1.25rem;font-size:0.9rem;color:#475569">
      ${r.scanCoverage.map((s: { label: string; completed: boolean; detail?: string }) => `<li style="margin:0.35rem 0">${s.completed ? '✓' : '○'} <strong>${esc(s.label)}</strong>${s.detail ? ` — ${esc(s.detail)}` : ''}</li>`).join('')}
    </ul>
  ` : '';

  const fpChAll = r.onlineFootprint?.channels ?? [];
  const fpCh = fpChAll.filter(
    (c: { status: string }) => c.status !== 'error' && c.status !== 'not_configured',
  );
  const printFootprintOmitted = fpChAll.some(
    (c: { status: string }) => c.status === 'error' || c.status === 'not_configured',
  );
  const fpRow = (ch: { label: string; status: string; count?: number; note?: string; providerLabel?: string; topLinks?: Array<{ title: string; url: string }> }) => {
    const isErr = ch.status === 'error';
    const borderColor = isErr ? '#f43f5e' : ch.status === 'not_configured' ? '#f59e0b' : '#6366f1';
    const bgColor = isErr ? '#fff1f2' : ch.status === 'not_configured' ? '#fffbeb' : '#f8fafc';
    return `
      <div style="background:${bgColor};padding:0.75rem;margin:0.5rem 0;border-radius:0.5rem;border-left:3px solid ${borderColor}">
        ${ch.providerLabel ? `<p style="margin:0;font-size:0.65rem;color:#64748b;text-transform:uppercase;letter-spacing:0.04em">${esc(ch.providerLabel)}</p>` : ''}
        <p style="margin:0;font-weight:600">${esc(ch.label)}</p>
        <p style="margin:0.25rem 0 0;font-size:0.85rem;color:${isErr ? '#be123c' : '#64748b'}">${ch.status === 'ok' && ch.count != null ? `~${ch.count.toLocaleString()} results` : esc(ch.note || ch.status.replace(/_/g, ' '))}${ch.status === 'ok' && ch.note ? ` — ${esc(ch.note)}` : ''}</p>
        ${ch.topLinks && ch.topLinks.length > 0 ? `<ul style="margin:0.5rem 0 0;padding-left:1.1rem;font-size:0.8rem">${ch.topLinks.map((l: { title: string; url: string }) => `<li><a href="${esc(l.url)}">${esc((l.title || l.url).slice(0, 80))}</a></li>`).join('')}</ul>` : ''}
      </div>`;
  };
  const byProv = (p: string) => fpCh.filter((c: { provider?: string }) => c.provider === p);
  const footprintHtml = fpCh.length > 0 ? `
    <h2 style="font-size:1.1rem;color:#0f172a;margin:1.5rem 0 0.75rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.25rem">Online footprint & mentions</h2>
    <p style="font-size:0.8rem;color:#64748b;margin:0 0 0.75rem">Multi-source scan across web search, news coverage, Wikipedia, and video platforms.</p>
    ${byProv('free').length ? `<h3 style="font-size:0.95rem;color:#475569;margin:0.75rem 0 0.25rem">Free sources</h3>${byProv('free').map(fpRow).join('')}` : ''}
    ${byProv('google_cse').length ? `<h3 style="font-size:0.95rem;color:#475569;margin:0.75rem 0 0.25rem">Google Web Search</h3>${byProv('google_cse').map(fpRow).join('')}` : ''}
    ${byProv('newsapi').length ? `<h3 style="font-size:0.95rem;color:#475569;margin:0.75rem 0 0.25rem">News Coverage</h3>${byProv('newsapi').map(fpRow).join('')}` : ''}
    ${byProv('youtube_data').length ? `<h3 style="font-size:0.95rem;color:#475569;margin:0.75rem 0 0.25rem">YouTube</h3>${byProv('youtube_data').map(fpRow).join('')}` : ''}
    ${fpCh.filter((c: { provider?: string }) => !c.provider).length ? `<h3 style="font-size:0.95rem;color:#475569;margin:0.75rem 0 0.25rem">Other</h3>${fpCh.filter((c: { provider?: string }) => !c.provider).map(fpRow).join('')}` : ''}
  ` : '';

  const compRows = r.competitorAnalysis ?? [];
  const printCompetitorCrawlOmitted = compRows.some((c: { crawlOk: boolean }) => !c.crawlOk);
  const printSourcesNote = printFootprintOmitted || printCompetitorCrawlOmitted;
  const compHtml = compRows.length > 0 ? `
    <h2 style="font-size:1.1rem;color:#0f172a;margin:1.5rem 0 0.75rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.25rem">Competitive landscape</h2>
    ${compRows.map((c: { host: string; url: string; crawlOk: boolean; error?: string; seoScore: number | null; title: string | null; techStack: string[]; vsYourWebsite?: { yourSeoScore: number; competitorSeoScore: number; delta: number }; socialProfiles: Array<{ platform: string; handle: string; followers: number | null }> }) => `
      <div style="background:#fffbeb;padding:0.75rem;margin:0.5rem 0;border-radius:0.5rem;border:1px solid #fde68a">
        <p style="margin:0;font-weight:600">${esc(c.host)}</p>
        <p style="margin:0.25rem 0 0;font-size:0.8rem;color:#64748b"><a href="${esc(c.url)}">${esc(c.url)}</a></p>
        <p style="margin:0.5rem 0 0;font-size:0.85rem">${c.crawlOk ? `SEO checklist ~${c.seoScore ?? '—'}/100` : 'Data unavailable — competitor page could not be fully analyzed.'}${c.crawlOk && c.title ? ` · ${esc(c.title.slice(0, 100))}` : ''}</p>
        ${c.crawlOk && c.techStack && c.techStack.length > 0 ? `<p style="margin:0.35rem 0 0;font-size:0.8rem">Tech: ${c.techStack.map(esc).join(', ')}</p>` : ''}
        ${c.vsYourWebsite ? `<p style="margin:0.35rem 0 0;font-size:0.8rem">vs your site: you ${c.vsYourWebsite.yourSeoScore}, them ${c.vsYourWebsite.competitorSeoScore} (Δ ${c.vsYourWebsite.delta >= 0 ? '+' : ''}${c.vsYourWebsite.delta})</p>` : ''}
        ${c.socialProfiles && c.socialProfiles.length > 0 ? `<p style="margin:0.35rem 0 0;font-size:0.8rem">Their social (from site): ${c.socialProfiles.map((s: { platform: string; handle: string; followers: number | null }) => `${esc(s.platform)} @${esc(s.handle)}${s.followers != null ? ` (~${s.followers})` : ''}`).join('; ')}</p>` : ''}
      </div>
    `).join('')}
  ` : '';

  const socialReachHtml = (r.socialProfiles && r.socialProfiles.some((p: { followers?: number | null }) => p.followers && p.followers > 0)) ? `
    <h2 style="font-size:1.1rem;color:#1e293b;margin:1.5rem 0 0.75rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.25rem">Social Reach</h2>
    <div style="display:flex;gap:0.5rem;flex-wrap:wrap">
      ${r.socialProfiles.filter((p: { followers?: number | null }) => p.followers && p.followers > 0).map((p: { platform: string; handle?: string | null; followers?: number | null }) => `
        <div style="background:#f8fafc;padding:0.5rem 1rem;border-radius:0.5rem;border:1px solid #e2e8f0;text-align:center">
          <p style="margin:0;font-size:0.8rem;color:#64748b;text-transform:capitalize">${p.platform}</p>
          <p style="margin:0;font-size:1.1rem;font-weight:700;color:#0f172a">${(p.followers ?? 0).toLocaleString()}</p>
          <p style="margin:0;font-size:0.75rem;color:#94a3b8">@${p.handle ?? ''}</p>
        </div>
      `).join('')}
    </div>
    ${r.totalFollowers ? `<p style="margin:0.5rem 0 0;font-size:0.9rem"><strong>Total reach:</strong> ${r.totalFollowers.toLocaleString()} followers</p>` : ''}
  ` : '';

  return `
    <h1 style="font-size:1.5rem;color:#0f172a;margin-bottom:0.25rem">Pulse Report</h1>
    <p class="meta" style="font-size:0.8rem;color:#94a3b8;margin-bottom:1rem">${r.generatedAt ? `Generated ${new Date(r.generatedAt).toLocaleString()}` : ''}</p>

    <div style="background:#f8fafc;padding:1rem;border-radius:0.5rem;margin-bottom:1.5rem;border:1px solid #e2e8f0">
      <p style="margin:0;font-size:0.9rem"><strong>${esc(r.clientName ?? client.businessName)}</strong>${r.websiteUrl ? ` · ${esc(r.websiteUrl)}` : ''}</p>
      <p style="margin:0.5rem 0 0;font-size:0.9rem">Presence score: <strong style="color:#4f46e5">${r.score ?? score}/100</strong>${r.scoreLabel ? ` (${r.scoreLabel})` : ''} — Website: ${typeof dims.website === 'number' ? dims.website : 0}, Social: ${typeof dims.social === 'number' ? dims.social : 0}, Brand: ${typeof dims.brand === 'number' ? dims.brand : 0}</p>
    </div>

    ${narrativeHtml}
    ${scanCov}
    ${footprintHtml}
    ${compHtml}

    <h2 style="font-size:1.1rem;color:#059669;margin:1.5rem 0 0.75rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.25rem">Strengths</h2>
    ${strengthsWeb.length || strengthsSocial.length || strengthsBrand.length ? `
      ${strengthsWeb.length ? `<h3 style="font-size:0.9rem;color:#475569;margin:0.5rem 0 0.25rem">Website</h3><ul style="margin:0.25rem 0;padding-left:1.25rem">${strengthsWeb.map(sb).join('')}</ul>` : ''}
      ${strengthsSocial.length ? `<h3 style="font-size:0.9rem;color:#475569;margin:0.5rem 0 0.25rem">Social media</h3><ul style="margin:0.25rem 0;padding-left:1.25rem">${strengthsSocial.map(sb).join('')}</ul>` : ''}
      ${strengthsBrand.length ? `<h3 style="font-size:0.9rem;color:#475569;margin:0.5rem 0 0.25rem">Brand</h3><ul style="margin:0.25rem 0;padding-left:1.25rem">${strengthsBrand.map(sb).join('')}</ul>` : ''}
    ` : '<p style="color:#64748b;font-size:0.9rem">No strengths recorded.</p>'}

    <h2 style="font-size:1.1rem;color:#dc2626;margin:1.5rem 0 0.75rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.25rem">Weaknesses</h2>
    ${r.weaknesses?.website?.length || r.weaknesses?.social?.length || r.weaknesses?.brand?.length ? `
      ${r.weaknesses?.website?.length ? `<h3 style="font-size:0.9rem;color:#475569;margin:0.5rem 0 0.25rem">Website</h3><ul style="margin:0.25rem 0;padding-left:1.25rem">${(r.weaknesses!.website ?? []).filter((w): w is NonNullable<typeof w> => w != null).map((w) => sb(`<strong>${esc(w?.title ?? '')}</strong> — ${esc(w?.description ?? '')}`)).join('')}</ul>` : ''}
      ${r.weaknesses?.social?.length ? `<h3 style="font-size:0.9rem;color:#475569;margin:0.5rem 0 0.25rem">Social media</h3><ul style="margin:0.25rem 0;padding-left:1.25rem">${(r.weaknesses!.social ?? []).filter((w): w is NonNullable<typeof w> => w != null).map((w) => sb(`${w?.platform ? `[${esc(w.platform)}] ` : ''}<strong>${esc(w?.title ?? '')}</strong> — ${esc(w?.description ?? '')}`)).join('')}</ul>` : ''}
      ${r.weaknesses?.brand?.length ? `<h3 style="font-size:0.9rem;color:#475569;margin:0.5rem 0 0.25rem">Brand</h3><ul style="margin:0.25rem 0;padding-left:1.25rem">${(r.weaknesses!.brand ?? []).filter((w): w is NonNullable<typeof w> => w != null).map((w) => sb(`<strong>${esc(w?.title ?? '')}</strong> — ${esc(w?.description ?? '')}`)).join('')}</ul>` : ''}
    ` : '<p style="color:#64748b;font-size:0.9rem">No weaknesses identified.</p>'}

    <h2 style="font-size:1.1rem;color:#d97706;margin:1.5rem 0 0.75rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.25rem">Areas of improvement & recommendations</h2>
    ${impBlock(webItems as Array<{ area: string; detail: string; recommendation: string; platform?: string; priority?: string }>, 'Website')}
    ${impBlock(socialItems as Array<{ area: string; detail: string; recommendation: string; platform?: string; priority?: string }>, 'Social media')}
    ${impBlock(brandItems as Array<{ area: string; detail: string; recommendation: string; platform?: string; priority?: string }>, 'Brand')}
    ${webItems.length === 0 && socialItems.length === 0 && brandItems.length === 0 ? '<p style="color:#64748b;font-size:0.9rem">No improvement areas identified.</p>' : ''}

    ${contentFlawsHtml}
    ${areasHtml}
    ${socialReachHtml}

    ${r.assetsCrawled && r.assetsCrawled.length > 0 ? `
      <h2 style="font-size:1.1rem;color:#1e293b;margin:1.5rem 0 0.75rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.25rem">Brand assets crawled</h2>
      <ul style="margin:0.25rem 0;padding-left:1.25rem">${r.assetsCrawled.filter((a): a is NonNullable<typeof a> => a != null).map((a) => sb(`${esc(a?.name ?? '')} (${a?.stored ? 'stored' : 'could not store'})`)).join('')}</ul>
    ` : ''}

    ${printSourcesNote ? `<p style="margin-top:1.5rem;font-size:0.75rem;color:#94a3b8;border-top:1px solid #e2e8f0;padding-top:0.75rem">Some data sources encountered temporary issues during this scan. Re-run Pulse for updated coverage.</p>` : ''}
  `;
}

/* ── Edit field helper (stable ref — defined outside component to avoid remount) ── */
function EditField({ label, value, onChange, type = 'text', rows }: { label: string; value: string; onChange: (v: string) => void; type?: string; rows?: number }) {
  const inputClass = "w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500";
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
      {rows ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={rows} className={`${inputClass} resize-none`} />
      ) : (
        <input type={type} value={value} onChange={(e) => onChange(e.target.value)} className={inputClass} />
      )}
    </div>
  );
}

/* ── Edit Client Modal ── */
function EditClientModal({ client, onSave, onClose, apiFetch }: { client: Client; onSave: (updated: Client) => void; onClose: () => void; apiFetch: (url: string, init?: RequestInit) => Promise<Response> }) {
  const [form, setForm] = useState({
    businessName: client.businessName,
    industry: client.industry,
    businessDescription: client.businessDescription || '',
    targetAudience: client.targetAudience || '',
    websiteUrl: client.websiteUrl || '',
    businessLocation: client.businessLocation || '',
    contactName: client.contactName || '',
    contactEmail: client.contactEmail || '',
    legalName: client.legalName || '',
    serviceArea: client.serviceArea || '',
    currency: client.currency || 'USD',
    timezone: client.timezone || 'UTC',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (field: string) => (v: string) => setForm((f) => ({ ...f, [field]: v }));

  const handleSave = async () => {
    if (!form.businessName.trim() || !form.industry.trim()) { setError('Business name and industry are required'); return; }
    setSaving(true);
    setError('');
    try {
      const res = await apiFetch(`/api/clients/${client.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) { const d = await res.json().catch(() => ({})); setError(d.error || 'Failed to update'); return; }
      const updated = await res.json();
      onSave({ ...client, ...updated });
    } catch { setError('Network error'); } finally { setSaving(false); }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="edit-modal-title" className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto mx-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-6 border-b border-slate-100">
          <h2 id="edit-modal-title" className="text-lg font-semibold text-slate-900">Edit brand details</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="p-6 space-y-4">
          {error && <div className="p-3 bg-rose-50 text-rose-600 text-sm rounded-xl border border-rose-200">{error}</div>}
          <div className="grid grid-cols-2 gap-4">
            <EditField label="Business name *" value={form.businessName} onChange={set('businessName')} />
            <EditField label="Industry *" value={form.industry} onChange={set('industry')} />
          </div>
          <EditField label="Description" value={form.businessDescription} onChange={set('businessDescription')} rows={3} />
          <EditField label="Target audience" value={form.targetAudience} onChange={set('targetAudience')} rows={2} />
          <div className="grid grid-cols-2 gap-4">
            <EditField label="Website URL" value={form.websiteUrl} onChange={set('websiteUrl')} type="url" />
            <EditField label="Location" value={form.businessLocation} onChange={set('businessLocation')} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <EditField label="Contact name" value={form.contactName} onChange={set('contactName')} />
            <EditField label="Contact email" value={form.contactEmail} onChange={set('contactEmail')} type="email" />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <EditField label="Legal name" value={form.legalName} onChange={set('legalName')} />
            <EditField label="Currency" value={form.currency} onChange={set('currency')} />
            <EditField label="Timezone" value={form.timezone} onChange={set('timezone')} />
          </div>
          <EditField label="Service area" value={form.serviceArea} onChange={set('serviceArea')} />
        </div>
        <div className="flex justify-end gap-3 p-6 border-t border-slate-100">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors">Cancel</button>
          <button onClick={handleSave} disabled={saving}
            className="px-5 py-2 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-colors">
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Delete Confirmation Modal ── */
function DeleteClientModal({ client, onDeleted, onClose, apiFetch }: { client: Client; onDeleted: () => void; onClose: () => void; apiFetch: (url: string, init?: RequestInit) => Promise<Response> }) {
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const canConfirm = confirmText.toLowerCase() === client.businessName.toLowerCase();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleDelete = async () => {
    if (!canConfirm) return;
    setDeleting(true);
    setError('');
    try {
      const res = await apiFetch(`/api/clients/${client.id}`, { method: 'DELETE' });
      if (!res.ok) { const d = await res.json().catch(() => ({})); setError(d.error || 'Failed to delete'); return; }
      onDeleted();
    } catch { setError('Network error'); } finally { setDeleting(false); }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="delete-modal-title" className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4" onClick={(e) => e.stopPropagation()}>
        <div className="p-6">
          <div className="w-12 h-12 bg-rose-100 rounded-xl flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
          </div>
          <h2 id="delete-modal-title" className="text-lg font-semibold text-slate-900 text-center mb-2">Delete brand</h2>
          <p className="text-sm text-slate-500 text-center mb-1">This will permanently delete <strong className="text-slate-800">{client.businessName}</strong> and all associated data including strategies, content, creatives, and analytics.</p>
          <p className="text-sm text-rose-600 text-center font-medium mb-4">This action cannot be undone.</p>
          {error && <div className="p-3 bg-rose-50 text-rose-600 text-sm rounded-xl border border-rose-200 mb-4">{error}</div>}
          <label className="block text-sm font-medium text-slate-700 mb-1">Type <strong>&quot;{client.businessName}&quot;</strong> to confirm</label>
          <input type="text" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder={client.businessName}
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 mb-4" />
        </div>
        <div className="flex justify-end gap-3 p-6 border-t border-slate-100">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors">Cancel</button>
          <button onClick={handleDelete} disabled={!canConfirm || deleting}
            className="px-5 py-2 text-sm font-medium text-white bg-rose-600 rounded-xl hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
            {deleting ? 'Deleting...' : 'Delete permanently'}
          </button>
        </div>
      </div>
    </div>
  );
}

const SECTIONS: { id: Section; label: string; icon: string }[] = [
  { id: 'pulse', label: 'Pulse', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
  { id: 'strategy', label: 'Strategy', icon: 'M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z' },
  { id: 'studio', label: 'Studio', icon: 'M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z' },
  { id: 'channels', label: 'Channels', icon: 'M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1' },
  { id: 'team', label: 'Team', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z' },
];

function parseTabQuery(tab: string | null): { section: Section; subTab: SubTab } {
  if (!tab) return { section: 'pulse', subTab: 'overview' };
  const t = tab.toLowerCase();
  if (t === 'channels' || t === 'connections') return { section: 'channels', subTab: 'connections' };
  if (t === 'campaigns') return { section: 'channels', subTab: 'campaigns' };
  if (t === 'campaign-planner' || t === 'planner') return { section: 'channels', subTab: 'campaign-planner' };
  if (t === 'analytics') return { section: 'channels', subTab: 'analytics' };
  if (t === 'trends') return { section: 'channels', subTab: 'trends' };
  if (t === 'strategy') return { section: 'strategy', subTab: 'plan' };
  if (t === 'plan' || t === 'voice' || t === 'intel') return { section: 'strategy', subTab: t };
  if (t === 'studio' || t === 'content' || t === 'calendar') return { section: 'studio', subTab: 'content' };
  if (t === 'creatives') return { section: 'studio', subTab: 'creatives' };
  if (t === 'brand-vault' || t === 'brandvault') return { section: 'studio', subTab: 'brand-vault' };
  if (t === 'ab-tests' || t === 'abtests' || t === 'ab') return { section: 'studio', subTab: 'ab-tests' };
  if (t === 'swipe' || t === 'ai-swipe' || t === 'swiping') return { section: 'studio', subTab: 'swipe' };
  if (t === 'team' || t === 'stakeholders') return { section: 'team', subTab: 'stakeholders' };
  if (t === 'analysis') return { section: 'team', subTab: 'analysis' };
  if (t === 'pulse') return { section: 'pulse', subTab: 'overview' };
  if (t === 'overview') return { section: 'pulse', subTab: 'overview' };
  return { section: 'pulse', subTab: 'overview' };
}

function fmtFollowers(count: number | null | undefined): string {
  if (count == null || count <= 0) return '';
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return count.toLocaleString();
}

function ScoreRing({ score, size = 80 }: { score: number; size?: number }) {
  const strokeW = size >= 100 ? 7 : 5;
  const r = (size - strokeW * 2 - 4) / 2;
  const circ = 2 * Math.PI * r;
  const filled = (score / 100) * circ;

  let gradFrom = '#f43f5e';
  let gradTo = '#fb923c';
  let label = 'Critical';
  let glowColor = 'rgba(244,63,94,0.25)';
  if (score >= 90) {
    gradFrom = '#10b981'; gradTo = '#14b8a6'; label = 'Excellent'; glowColor = 'rgba(16,185,129,0.25)';
  } else if (score >= 70) {
    gradFrom = '#6366f1'; gradTo = '#8b5cf6'; label = 'Strong'; glowColor = 'rgba(99,102,241,0.30)';
  } else if (score >= 50) {
    gradFrom = '#f59e0b'; gradTo = '#f97316'; label = 'Needs work'; glowColor = 'rgba(245,158,11,0.25)';
  }

  const gradId = `sr-g-${size}`;
  const showLabel = size >= 100;

  return (
    <div
      className="relative group"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Presence score: ${score} out of 100`}
    >
      <svg className="-rotate-90" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={gradFrom} />
            <stop offset="100%" stopColor={gradTo} />
          </linearGradient>
          <filter id={`sr-glow-${size}`}>
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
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
          filter={`url(#sr-glow-${size})`}
          style={{ transition: 'stroke-dasharray 0.8s ease' }}
        />
      </svg>
      <div
        className="absolute inset-0 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
        style={{ boxShadow: `0 0 ${size / 4}px ${glowColor}` }}
      />
      <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
        <span className="font-bold tabular-nums" style={{ fontSize: size >= 100 ? 28 : 16, color: gradFrom }}>{score}</span>
        {showLabel && <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mt-0.5">{label}</span>}
      </div>
    </div>
  );
}

export default function ClientDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { brandLabel } = useWhiteLabel();
  const apiFetch = useDashboardFetch();
  const clientId = params.clientId as string;
  const [client, setClient] = useState<Client | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSectionRaw] = useState<Section>(() => {
    const tab = searchParams.get('tab') ?? searchParams.get('section');
    return parseTabQuery(tab).section;
  });
  const [subTab, setSubTabRaw] = useState<SubTab>(() => {
    const tab = searchParams.get('tab') ?? searchParams.get('section');
    return parseTabQuery(tab).subTab;
  });
  const setActiveSection = (s: Section) => {
    setActiveSectionRaw(s);
    const defaultSub = s === 'pulse' ? 'overview' : s === 'strategy' ? 'plan' : s === 'studio' ? 'content' : s === 'channels' ? 'connections' : 'stakeholders';
    setSubTabRaw(defaultSub);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', s === 'pulse' ? 'pulse' : defaultSub);
    window.history.replaceState(null, '', url.toString());
  };
  const setSubTab = (st: SubTab) => {
    setSubTabRaw(st);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', st);
    window.history.replaceState(null, '', url.toString());
  };
  const [canEdit, setCanEdit] = useState(true);
  const [runningPulse, setRunningPulse] = useState(false);
  const [pulseError, setPulseError] = useState<string | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [staleBannerDismissed, setStaleBannerDismissed] = useState(false);
  const [pulseHistoryRows, setPulseHistoryRows] = useState<Array<{ snapshotMonth: string; score: number }>>([]);
  const [pulseDelta, setPulseDelta] = useState<{
    deltaVsPrevious: number | null;
    deltaVs3MonthsAgo: number | null;
    currentScore: number | null;
  } | null>(null);
  const [benchmarkMedianLine, setBenchmarkMedianLine] = useState<number | null>(null);
  const [competitorCardExpanded, setCompetitorCardExpanded] = useState<Set<number>>(new Set());
  const [suggestState, setSuggestState] = useState<{
    loading: boolean;
    items: Array<{ name: string; websiteUrl: string; reasoning: string; market: string; verified: boolean }>;
    selected: Set<string>;
    error: string | null;
  } | null>(null);

  const toggleCompetitorCard = useCallback((idx: number) => {
    setCompetitorCardExpanded((prev) => {
      const n = new Set(prev);
      if (n.has(idx)) n.delete(idx);
      else n.add(idx);
      return n;
    });
  }, []);

  useEffect(() => {
    if (!clientId || !client) return;
    let cancelled = false;
    (async () => {
      try {
        const market = inferMarketFromClient(client);
        const industryQ = primaryIndustryForBenchmarks(client.industry);
        const [hRes, dRes, bRes] = await Promise.all([
          apiFetch(`/api/clients/${clientId}/pulse-history`),
          apiFetch(`/api/clients/${clientId}/pulse-history/delta`),
          apiFetch(
            `/api/admin/benchmarks?industry=${encodeURIComponent(industryQ)}&market=${encodeURIComponent(market)}`
          ),
        ]);
        if (cancelled) return;
        if (hRes.ok) {
          const rows = await hRes.json();
          setPulseHistoryRows(
            Array.isArray(rows)
              ? rows.map((r: { snapshotMonth: string; score: number }) => ({
                  snapshotMonth: r.snapshotMonth,
                  score: r.score,
                }))
              : []
          );
        } else {
          setPulseHistoryRows([]);
        }
        if (dRes.ok) {
          setPulseDelta(await dRes.json());
        } else {
          setPulseDelta(null);
        }
        if (bRes.ok) {
          const b = await bRes.json();
          const med =
            typeof b.median === 'number'
              ? b.median
              : typeof b.percentile50 === 'number'
                ? b.percentile50
                : null;
          setBenchmarkMedianLine(med);
        } else {
          setBenchmarkMedianLine(null);
        }
      } catch {
        if (!cancelled) {
          setPulseHistoryRows([]);
          setPulseDelta(null);
          setBenchmarkMedianLine(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clientId, client?.id, client?.industry, client?.businessLocation, client?.targetGeographies, apiFetch]);

  useEffect(() => {
    apiFetch("/api/auth/session")
      .then((r) => r.json())
      .then((data: { agencyRole?: string | null; agencyId?: string | null; isPlatformAdmin?: boolean }) => {
        const isViewer = data.agencyRole === "AGENCY_VIEWER";
        setCanEdit(
          data.isPlatformAdmin === true ||
            (!!data.agencyId && !isViewer)
        );
      })
      .catch(() => setCanEdit(false));
  }, [apiFetch]);

  useEffect(() => {
    const connected = searchParams.get('connected');
    if (connected) {
      toast.success(`${connected.charAt(0).toUpperCase() + connected.slice(1)} connected successfully!`);
    }
    const oauthErr = searchParams.get('error');
    if (oauthErr) {
      toast.error(decodeURIComponent(oauthErr.replace(/\+/g, ' ')));
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.delete('error');
        window.history.replaceState({}, '', url.pathname + url.search + (url.hash || ''));
      }
    }
  }, [searchParams]);

  useEffect(() => {
    const tab = searchParams.get('tab') ?? searchParams.get('section');
    if (!tab) return;
    const { section, subTab: st } = parseTabQuery(tab);
    // Sync from URL only — do not call setActiveSection (it rewrites tab= to defaults and fights deep links).
    setActiveSectionRaw(section);
    setSubTabRaw(st);
  }, [searchParams]);

  const refetchClient = () => {
    if (!clientId) return;
    apiFetch(`/api/clients/${clientId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setClient(d))
      .catch((err) => {
        toast.error('Failed to refresh brand data');
        console.error('[ClientDetail] refetch error:', err);
      });
  };

  const setBrandLifecycle = async (lifecycleStatus: 'active' | 'archived') => {
    if (!clientId) return;
    const res = await apiFetch(`/api/clients/${clientId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lifecycleStatus }),
    });
    if (res.ok) {
      toast.success(lifecycleStatus === 'archived' ? 'Brand archived' : 'Brand restored');
      refetchClient();
    } else {
      const d = await res.json().catch(() => ({}));
      toast.error(typeof d?.error === 'string' ? d.error : 'Could not update brand');
    }
  };

  const onArchiveBrand = () => {
    if (!client) return;
    if (!window.confirm('Archive this brand? It will be hidden from the default list and Pulse checks stay off until you restore it.')) return;
    void setBrandLifecycle('archived');
  };

  useEffect(() => {
    if (!clientId) return;
    const controller = new AbortController();
    setFetchError(null);
    apiFetch(`/api/clients/${clientId}`, { signal: controller.signal })
      .then((r) => {
        if (r.status === 401) { router.push('/auth/login'); return null; }
        if (!r.ok) {
          const msg = r.status === 502 || r.status === 503
            ? 'Backend service is temporarily unavailable.'
            : r.status === 404
            ? 'Brand not found.'
            : `Failed to load brand (${r.status}).`;
          setFetchError(msg);
          return null;
        }
        return r.json();
      })
      .then((d) => d && setClient(d))
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setFetchError('Network error. Please check your connection and try again.');
        console.error('[ClientDetail] initial fetch error:', err);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [clientId, router, apiFetch]);

  const handleRunPulse = async () => {
    setRunningPulse(true);
    setPulseError(null);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/pulse`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ force: true }) });
      if (res.status === 401) { router.push('/auth/login'); return; }
      if (res.ok) {
        const data = await res.json();
        if (data._pulseCached) {
          toast.info(data._cacheMessage ?? 'Pulse is up to date. Update your profile or social handles to trigger a fresh scan.');
        }
        setClient((prev) => prev ? { ...prev, ...data } : prev);
      } else {
        const d = await res.json().catch(() => ({}));
        if (res.status === 429) {
          setPulseError(`Daily limit reached (${d?.limit ?? 7} Pulse runs per brand per day). Own API keys remove this limit.`);
        } else if (res.status === 400 && d?.code === 'PULSE_PREREQUISITES') {
          setPulseError(typeof d?.error === 'string' ? d.error : 'Add a website or social profile before running Pulse.');
        } else {
          setPulseError(d?.error || 'Pulse Check failed. Please try again.');
        }
      }
    } catch {
      setPulseError('Network error. Please check your connection and try again.');
    } finally { setRunningPulse(false); }
  };

  if (loading) return <ClientDetailSkeleton />;
  if (!client) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="text-center max-w-md">
        {fetchError ? (
          <>
            <div className="w-12 h-12 bg-rose-100 rounded-xl flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-1.333-2.694-1.333-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
            </div>
            <p className="text-slate-700 font-medium mb-2">{fetchError}</p>
            <p className="text-sm text-slate-500 mb-4">Please try again or go back to your brands list.</p>
            <div className="flex items-center justify-center gap-3">
              <button onClick={() => window.location.reload()} className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors">Try again</button>
              <Link href="/dashboard/clients" className="px-4 py-2 text-indigo-600 text-sm font-medium hover:underline">Back to brands</Link>
            </div>
          </>
        ) : (
          <>
            <p className="text-slate-600 mb-4">Brand not found.</p>
            <Link href="/dashboard/clients" className="text-indigo-600 hover:underline">Back to brands</Link>
          </>
        )}
      </div>
    </div>
  );

  const score = client.presenceScore ?? 0;
  const pulseAllowed = clientMayRunPulseUi(client);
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
  const pulseAge = client.pulseGeneratedAt ? Date.now() - new Date(client.pulseGeneratedAt).getTime() : Infinity;
  const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
  const scanIsStale = pulseAge > SEVEN_DAYS;
  const scanHasFailures = failedScanItems.length > 0;
  const neverScanned = score === 0 && !client.pulseGeneratedAt;
  const showRescanBanner = canEdit && pulseAllowed && !staleBannerDismissed && !runningPulse && (neverScanned || scanIsStale || scanHasFailures);

  const goToChannels = () => {
    setActiveSection('channels');
    setSubTab('connections');
  };

  return (
    <div className="min-h-screen bg-dashboard-gradient">
      {client.lifecycleStatus === 'archived' && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-950 text-sm">
          <div className="max-w-7xl mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <span>Archived — this brand is inactive. Pulse checks are disabled.</span>
            {canEdit && (
              <button
                type="button"
                onClick={() => void setBrandLifecycle('active')}
                className="font-semibold text-indigo-700 hover:text-indigo-900"
              >
                Restore brand
              </button>
            )}
          </div>
        </div>
      )}
      {/* Re-scan prompt banner */}
      {showRescanBanner && (
        <div className="bg-gradient-to-r from-indigo-50 via-violet-50 to-indigo-50 border-b border-indigo-200/80">
          <div className="max-w-7xl mx-auto px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-md shadow-indigo-500/20 shrink-0">
                {neverScanned ? (
                  <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                ) : (
                  <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                )}
              </span>
              <div className="text-sm text-indigo-900">
                {neverScanned ? (
                  <span><strong>No scan yet.</strong> Run your first Pulse Check to analyse this brand&apos;s digital presence.</span>
                ) : scanIsStale && scanHasFailures ? (
                  <span><strong>Scan is outdated</strong> (last run {Math.floor(pulseAge / (24 * 60 * 60 * 1000))}d ago) and <strong>{failedScanItems.length} source{failedScanItems.length > 1 ? 's' : ''} failed</strong>. Re-scan for fresh results.</span>
                ) : scanIsStale ? (
                  <span><strong>Scan is outdated</strong> — last run {Math.floor(pulseAge / (24 * 60 * 60 * 1000))} days ago. Re-scan to refresh your Presence Score.</span>
                ) : (
                  <span><strong>{failedScanItems.length} scan source{failedScanItems.length > 1 ? 's' : ''} failed</strong> (e.g. {failedScanItems[0]?.label}). API keys may have been updated — re-scan to pick up the fix.</span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleRunPulse}
                disabled={runningPulse}
                className="px-5 py-2 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 rounded-xl hover:from-indigo-700 hover:to-violet-700 disabled:opacity-50 transition-all shadow-md shadow-indigo-500/20"
              >
                {neverScanned ? 'Run Pulse Check' : 'Re-scan now'}
              </button>
              <button
                type="button"
                onClick={() => setStaleBannerDismissed(true)}
                className="p-1.5 text-indigo-400 hover:text-indigo-700 transition-colors rounded-lg hover:bg-indigo-100/60"
                aria-label="Dismiss"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="mb-2">
            <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Brands', href: '/dashboard/clients' }, { label: client.businessName }]} />
          </div>
          <div className="flex items-center justify-between">
            <div className="min-w-0">
                <h1 className="text-xl font-bold text-slate-900 truncate">{client.businessName}</h1>
                <p className="text-sm text-slate-500">{client.industry}</p>
            </div>
            <div className="flex items-center gap-3">
              {score > 0 && <ScoreRing score={score} size={44} />}
              {canEdit && (
                <>
                  <Link href={`/dashboard/${client.id}/edit`} title="Edit full profile"
                    className="px-3 py-1.5 text-sm font-medium text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors border border-indigo-200">
                    Edit Profile
                  </Link>
                  <button onClick={() => setShowEditModal(true)} title="Quick edit"
                    className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-colors">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                  </button>
                  {client.lifecycleStatus !== 'archived' && (
                    <button onClick={onArchiveBrand} title="Archive brand (inactive business)"
                      className="px-3 py-1.5 text-sm font-medium text-amber-800 hover:bg-amber-50 rounded-lg transition-colors border border-amber-200">
                      Archive
                    </button>
                  )}
                  <button onClick={() => setShowDeleteModal(true)} title="Delete brand"
                    className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
        {/* Section nav with health indicators */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 overflow-x-auto">
          <nav className="flex gap-1 -mb-px min-w-max">
            {SECTIONS.map((s) => {
              const badge = (() => {
                if (s.id === 'pulse') {
                  if (score > 0) return { text: String(score), color: score >= 70 ? 'bg-emerald-100 text-emerald-700' : score >= 50 ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700' };
                  return { text: '!', color: 'bg-slate-100 text-slate-500' };
                }
                if (s.id === 'strategy') {
                  return client.marketingStrategy ? { text: '\u2713', color: 'bg-emerald-100 text-emerald-700' } : { text: '!', color: 'bg-amber-100 text-amber-700' };
                }
                if (s.id === 'channels') {
                  const n = client.connectedPlatforms?.length ?? 0;
                  return n > 0 ? { text: String(n), color: 'bg-emerald-100 text-emerald-700' } : { text: '0', color: 'bg-amber-100 text-amber-700' };
                }
                if (s.id === 'studio') {
                  const n = client._count?.contentCalendar ?? 0;
                  return n > 0 ? { text: String(n), color: 'bg-indigo-100 text-indigo-700' } : null;
                }
                return null;
              })();
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveSection(s.id)}
                  className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                    activeSection === s.id ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                  }`}>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d={s.icon} /></svg>
                  {s.label}
                  {badge && (
                    <span className={`ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold rounded-full leading-none ${badge.color}`}>
                      {badge.text}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6 pb-10">
        {/* ─── PULSE ─── */}
        {activeSection === 'pulse' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Link
                href={`/dashboard/${clientId}/listening`}
                className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-indigo-200 hover:shadow-md transition-all"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100">
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                  </svg>
                </div>
                <div className="min-w-0 text-left">
                  <p className="text-sm font-semibold text-slate-900">Listening</p>
                  <p className="text-xs text-slate-500 mt-0.5">Mentions, sentiment &amp; crisis alerts</p>
                </div>
                <svg className="h-5 w-5 shrink-0 text-slate-400 group-hover:text-indigo-500 ml-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </Link>
              <Link
                href={`/dashboard/${clientId}/pulse-benchmark`}
                className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-indigo-200 hover:shadow-md transition-all"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 group-hover:bg-violet-100">
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <div className="min-w-0 text-left">
                  <p className="text-sm font-semibold text-slate-900">Benchmark</p>
                  <p className="text-xs text-slate-500 mt-0.5">Compare vs industry &amp; embed badge</p>
                </div>
                <svg className="h-5 w-5 shrink-0 text-slate-400 group-hover:text-indigo-500 ml-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </div>
            {/* Presence Score */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="h-1 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500" aria-hidden />
              <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-600/80 mb-1">Digital presence</p>
                  <h2 className="text-lg font-semibold text-slate-900">Presence Score</h2>
                  {client.pulseGeneratedAt && <p className="text-xs text-slate-400 mt-0.5">Last scan: {new Date(client.pulseGeneratedAt).toLocaleDateString()}</p>}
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
                <div className="flex items-start gap-3 text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-xl px-4 py-3 mt-3">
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
                      <p className="text-sm text-slate-500 text-center md:text-left py-2">
                        Run <strong>Refresh Pulse</strong> to refresh dimension scores and guidance. If this persists, the stored breakdown may need a new scan.
                      </p>
                    ) : null}
                    {breakdownEntries.map(({ key, val }) => {
                      const { finding, recommendation } = guidanceForPulseDimension(key, val);
                      const barGrad = val >= 70 ? 'from-emerald-400 to-emerald-500' : val >= 50 ? 'from-amber-400 to-amber-500' : 'from-rose-400 to-rose-500';
                      return (
                        <div
                          key={key}
                          className="grid md:grid-cols-2 gap-3 p-4 rounded-xl border border-slate-100 bg-slate-50/60 hover:bg-slate-50 hover:border-slate-200/80 transition-colors group"
                        >
                          <div>
                            <div className="flex justify-between items-baseline gap-2 mb-2">
                              <span className="text-sm font-semibold text-slate-800">{labelForPulseDimension(key)}</span>
                              <span className="text-sm font-bold tabular-nums" style={{ color: val >= 70 ? '#10b981' : val >= 50 ? '#f59e0b' : '#f43f5e' }}>{val}</span>
                            </div>
                            <div className="w-full bg-slate-200/60 rounded-full h-2 overflow-hidden">
                              <div
                                className={`h-2 rounded-full bg-gradient-to-r ${barGrad}`}
                                style={{ width: `${val}%`, transition: 'width 0.6s ease' }}
                              />
                            </div>
                          </div>
                          <div className="text-xs text-slate-600 space-y-2 border-t border-slate-200/80 pt-3 md:border-t-0 md:border-s md:pt-0 md:ps-4 leading-relaxed">
                            <p>
                              <span className="font-semibold text-slate-700">Finding: </span>
                              {finding}
                            </p>
                            <p>
                              <span className="font-semibold text-slate-700">Recommendation: </span>
                              {recommendation}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="text-center py-12">
                  <div className="w-20 h-20 bg-gradient-to-br from-indigo-50 to-violet-50 rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-sm border border-indigo-100/80">
                    <svg className="w-10 h-10 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" /></svg>
                  </div>
                  <p className="text-slate-700 font-semibold text-base">No pulse data yet</p>
                  <p className="text-sm text-slate-400 mt-1.5 max-w-sm mx-auto">Run a Pulse Check to analyze this brand&apos;s digital presence across website, social media, and brand assets.</p>
                </div>
              )}
              </div>
            </div>

            {pulseHistoryRows.length >= 2 && (
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="p-6">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-5">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 shrink-0 mt-0.5">
                      <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>
                    </span>
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">Pulse Trend</h3>
                      <p className="text-xs text-slate-500 mt-0.5">Monthly snapshots; dashed line is industry median when available.</p>
                    </div>
                  </div>
                  <Link
                    href={`/dashboard/${clientId}/pulse-benchmark`}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-3.5 py-1.5 rounded-lg transition-colors shrink-0"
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
                        className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                          pulseDelta.deltaVsPrevious >= 0 ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {pulseDelta.deltaVsPrevious >= 0 ? "+" : ""}
                        {pulseDelta.deltaVsPrevious} vs last month
                      </span>
                    )}
                    {pulseDelta.deltaVs3MonthsAgo != null && (
                      <span
                        className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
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
                className="relative bg-white rounded-2xl shadow-md shadow-slate-200/60 border border-slate-200/90 overflow-hidden pulse-report-print"
                id="pulse-report-content"
              >
                <div
                  className="h-1.5 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500"
                  aria-hidden
                />
                <div className="p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-5 mb-8">
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo-600/90">Brand intelligence</p>
                    <h3 className="text-2xl font-bold tracking-tight text-slate-900">Pulse Report</h3>
                    {client.pulseReport.generatedAt && (
                      <p className="inline-flex items-center gap-2 text-xs text-slate-500 bg-slate-100/90 px-3 py-1.5 rounded-full border border-slate-200/80">
                        <svg className="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        Generated {new Date(client.pulseReport.generatedAt).toLocaleString()}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const printWindow = window.open('', '_blank');
                      if (!printWindow) return;
                      const html = buildPulseReportPrintHtml(client, score, breakdown);
                      const timestamp = client.pulseReport?.generatedAt
                        ? new Date(client.pulseReport.generatedAt).toLocaleString()
                        : new Date().toLocaleString();
                      printWindow.document.write(`
                        <!DOCTYPE html>
                        <html>
                        <head>
                          <title>Pulse Report - ${client.businessName}</title>
                          <style>
                            body { font-family: system-ui, -apple-system, sans-serif; padding: 2rem 2rem 3rem; max-width: 800px; margin: 0 auto; color: #334155; font-size: 14px; position: relative; }
                            h1 { font-size: 1.5rem; color: #0f172a; margin-bottom: 0.5rem; }
                            h2 { font-size: 1.1rem; margin: 1.5rem 0 0.75rem; border-bottom: 1px solid #e2e8f0; padding-bottom: 0.25rem; }
                            h3 { font-size: 0.95rem; color: #475569; margin: 1rem 0 0.5rem; }
                            p, li { font-size: 0.9rem; line-height: 1.5; margin: 0.25rem 0; }
                            ul { margin: 0.25rem 0; padding-left: 1.25rem; }
                            .watermark { position: fixed; top: 0; left: 0; right: 0; bottom: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 9999; }
                            .watermark span { font-size: 8rem; font-weight: 700; color: #e2e8f0; opacity: 0.25; transform: rotate(-30deg); letter-spacing: 0.5rem; white-space: nowrap; }
                            .report-footer { position: fixed; bottom: 0; left: 0; right: 0; padding: 0.5rem 2rem; font-size: 0.75rem; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; background: #fff; z-index: 9998; }
                            @media print { .watermark span { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
                          </style>
                        </head>
                        <body>
                          <div class="watermark" aria-hidden="true"><span>${brandLabel.toUpperCase()}</span></div>
                          <div class="report-footer">Pulse report generated by ${brandLabel} · ${timestamp}</div>
                          ${html}
                        </body>
                        </html>
                      `);
                      printWindow.document.close();
                      printWindow.focus();
                      setTimeout(() => { printWindow.print(); printWindow.close(); }, 500);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-gradient-to-br from-slate-800 to-slate-900 text-white rounded-xl shadow-lg shadow-slate-900/25 hover:from-slate-700 hover:to-slate-800 transition-all no-print ring-1 ring-white/10"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                    Download report (PDF)
                  </button>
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
                            <span className="text-[9px] font-semibold uppercase tracking-widest text-white/60">/ 100</span>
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
                            <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-white/10 text-white/80 border border-white/10">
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
                              { label: 'Website', val: typeof dims.website === 'number' ? dims.website : 0, dot: 'bg-emerald-400' },
                              { label: 'Social', val: typeof dims.social === 'number' ? dims.social : 0, dot: 'bg-sky-400' },
                              { label: 'Brand', val: typeof dims.brand === 'number' ? dims.brand : 0, dot: 'bg-violet-400' },
                            ];
                          })().map((row) => (
                            <div
                              key={row.label}
                              className="flex items-center gap-2 rounded-xl bg-white/[0.08] backdrop-blur-sm border border-white/10 px-3.5 py-2"
                            >
                              <span className={`h-2 w-2 rounded-full ${row.dot}`} aria-hidden />
                              <span className="text-[11px] font-medium text-white/60">{row.label}</span>
                              <span className="text-sm font-bold tabular-nums text-white">{row.val}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Narrative Executive Summary */}
                {client.pulseReport.narrative && (
                  <div className="mb-8 p-5 sm:p-6 bg-gradient-to-br from-sky-50 via-blue-50/80 to-indigo-50/60 rounded-2xl border border-blue-100/90 shadow-sm ring-1 ring-blue-100/50">
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 bg-white/90 shadow-sm rounded-xl flex items-center justify-center shrink-0 mt-0.5 ring-1 ring-blue-100">
                        <svg className="w-5 h-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold uppercase tracking-wider text-blue-700/90 mb-2">Executive summary</p>
                        <p className="text-sm text-slate-700 leading-relaxed">{client.pulseReport.narrative}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Scan coverage — sources included in this pulse */}
                {client.pulseReport.scanCoverage && client.pulseReport.scanCoverage.length > 0 && (
                  <div className={`mb-8 p-5 rounded-2xl bg-white border shadow-sm border-l-4 ${failedScanItems.length > 0 ? 'border-slate-200/90 border-l-amber-400' : 'border-slate-200/90 border-l-emerald-400'}`}>
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ring-1 ${failedScanItems.length > 0 ? 'bg-amber-50 text-amber-600 ring-amber-100' : 'bg-emerald-50 text-emerald-600 ring-emerald-100'}`}>
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
                        </span>
                        Scan coverage
                        {failedScanItems.length > 0 && (
                          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                            {failedScanItems.length} incomplete
                          </span>
                        )}
                      </h4>
                      {canEdit && failedScanItems.length > 0 && (
                        <button
                          type="button"
                          onClick={handleRunPulse}
                          disabled={runningPulse}
                          className="px-3 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg disabled:opacity-50 transition-colors"
                        >
                          {runningPulse ? 'Scanning...' : 'Re-scan'}
                        </button>
                      )}
                    </div>
                    <ul className="space-y-2.5 text-sm text-slate-600">
                      {client.pulseReport.scanCoverage.map((step) => (
                        <li key={step.id} className="flex gap-2">
                          <span className={step.completed ? 'text-emerald-600 shrink-0' : 'text-amber-500 shrink-0'}>{step.completed ? '✓' : '○'}</span>
                          <span>
                            <span className={`font-medium ${step.completed ? 'text-slate-800' : 'text-amber-800'}`}>{step.label}</span>
                            {step.detail && <span className={step.completed ? 'text-slate-500' : 'text-amber-600'}> — {step.detail}</span>}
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
                  <div className="mb-8 p-5 sm:p-6 rounded-2xl bg-gradient-to-b from-indigo-50/40 to-white border border-indigo-100/80 shadow-sm">
                    <h4 className="text-sm font-bold text-slate-900 mb-2 flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                      </span>
                      Online footprint & mentions
                    </h4>
                    <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                      Multi-source scan across public databases, web search, news, and video platforms. Counts are estimates — not every mention on the internet.
                    </p>
                    {integ && (
                      <div className="flex flex-wrap gap-2 mb-4">
                        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${integ.wikipedia ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>Wikipedia</span>
                        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${integ.googleCse ? 'bg-violet-50 text-violet-800 border-violet-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>Web Search</span>
                        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${integ.newsApi ? 'bg-sky-50 text-sky-800 border-sky-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>News</span>
                        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${integ.youtubeDataApi ? 'bg-red-50 text-red-800 border-red-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>YouTube</span>
                      </div>
                    )}
                    <div className="space-y-5">
                      {groups.free.length > 0 && (
                        <div>
                          <h5 className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">Free sources</h5>
                          <FootprintChannelCards channels={groups.free} accentClass="bg-slate-50/90 border-slate-200" />
                        </div>
                      )}
                      {groups.google.length > 0 && (
                        <div>
                          <h5 className="text-xs font-semibold text-violet-700 uppercase tracking-wide mb-2">Google Web Search</h5>
                          <FootprintChannelCards channels={groups.google} accentClass="bg-violet-50/80 border-violet-100" />
                        </div>
                      )}
                      {groups.newsapi.length > 0 && (
                        <div>
                          <h5 className="text-xs font-semibold text-sky-700 uppercase tracking-wide mb-2">News Coverage</h5>
                          <FootprintChannelCards channels={groups.newsapi} accentClass="bg-sky-50/80 border-sky-100" />
                        </div>
                      )}
                      {groups.youtube.length > 0 && (
                        <div>
                          <h5 className="text-xs font-semibold text-red-700 uppercase tracking-wide mb-2">YouTube</h5>
                          <FootprintChannelCards channels={groups.youtube} accentClass="bg-red-50/60 border-red-100" />
                        </div>
                      )}
                      {groups.other.length > 0 && (
                        <div>
                          <h5 className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">Other</h5>
                          <FootprintChannelCards channels={groups.other} accentClass="bg-indigo-50/80 border-indigo-100" />
                        </div>
                      )}
                    </div>
                    {showNewsAttribution && (
                      <p className="text-[10px] text-slate-400 mt-3">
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
                  />
                )}

                {/* Social Reach Summary */}
                {client.pulseReport.socialProfiles && client.pulseReport.socialProfiles.some((p) => p.followers && p.followers > 0) && (
                  <div className="mb-8 p-5 sm:p-6 rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50/40 to-white shadow-sm">
                    <h4 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                      </span>
                      Social Reach
                      {client.pulseReport.totalFollowers != null && client.pulseReport.totalFollowers > 0 && (
                        <span className="text-xs font-medium text-violet-600 bg-violet-50 px-2 py-0.5 rounded-full">{fmtFollowers(client.pulseReport.totalFollowers)} total</span>
                      )}
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {client.pulseReport.socialProfiles.filter((p) => p.followers && p.followers > 0).map((p, i) => (
                        <div key={i} className="bg-white rounded-xl p-3 text-center border border-violet-100/80 shadow-sm hover:border-violet-200 transition-colors">
                          <p className="text-xs text-slate-500 capitalize mb-1">{p.platform}</p>
                          <p className="text-lg font-bold text-slate-900">{fmtFollowers(p.followers)}</p>
                          {p.handle && <p className="text-xs text-slate-400">@{p.handle}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Content Flaws Checklist */}
                {client.pulseReport.contentFlaws && client.pulseReport.contentFlaws.length > 0 && (
                  <div className="mb-8 p-5 sm:p-6 rounded-2xl border border-rose-100 bg-gradient-to-br from-rose-50/50 to-white shadow-sm">
                    <h4 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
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
                              <p className="text-sm font-medium text-slate-800 flex items-center gap-2">
                                {flaw.area}
                                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                                  flaw.severity === 'high' ? 'bg-rose-200 text-rose-800' :
                                  flaw.severity === 'medium' ? 'bg-amber-200 text-amber-800' :
                                  'bg-slate-200 text-slate-700'
                                }`}>{flaw.severity}</span>
                              </p>
                              <p className="text-xs text-slate-600 mt-0.5">{flaw.issue}</p>
                              <p className="text-xs text-rose-700 mt-1.5 pt-1.5 border-t border-rose-100"><strong>Fix:</strong> {flaw.fix}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Areas to Strengthen */}
                {client.pulseReport.areasToStrengthen && client.pulseReport.areasToStrengthen.length > 0 && (
                  <div className="mb-8 p-5 sm:p-6 rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50/40 to-white shadow-sm">
                    <h4 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>
                      </span>
                      Areas to strengthen ({client.pulseReport.areasToStrengthen.length})
                    </h4>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {client.pulseReport.areasToStrengthen.map((area, i) => (
                        <div key={i} className="p-4 bg-violet-50 rounded-xl border border-violet-100">
                          <div className="flex items-center gap-2 mb-1.5">
                            <p className="text-sm font-semibold text-slate-800">{area.area}</p>
                            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                              area.impact === 'high' ? 'bg-violet-200 text-violet-800' :
                              area.impact === 'medium' ? 'bg-purple-100 text-purple-700' :
                              'bg-slate-200 text-slate-600'
                            }`}>{area.impact} impact</span>
                          </div>
                          <p className="text-xs text-slate-600 mb-2">{area.description}</p>
                          <div className="bg-white rounded-lg p-2.5 border border-violet-100">
                            <p className="text-xs text-violet-700"><strong>Example:</strong> {area.example}</p>
                            {area.before && (
                              <p className="text-xs mt-1"><span className="text-rose-600 font-medium">Before:</span> <span className="text-slate-600">{area.before}</span></p>
                            )}
                            {area.after && (
                              <p className="text-xs mt-0.5"><span className="text-emerald-600 font-medium">After:</span> <span className="text-slate-600">{area.after}</span></p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid lg:grid-cols-3 gap-5 lg:gap-6">
                  {/* Strengths */}
                  <div className="rounded-2xl border border-emerald-100/80 bg-gradient-to-b from-emerald-50/40 to-white p-5 lg:p-6 shadow-sm ring-1 ring-emerald-50">
                    <h4 className="text-sm font-bold text-emerald-900 mb-4 pb-3 border-b border-emerald-100/80 flex items-center gap-2">
                      <span className="w-2.5 h-2.5 bg-emerald-400 rounded-full shadow-sm shadow-emerald-300/50" /> Strengths
                    </h4>
                    <div className="space-y-4">
                      {(client.pulseReport.strengths?.website?.length ?? client.pulseReport.inPlace?.website?.length) ? (
                        <div>
                          <p className="text-xs font-medium text-slate-500 uppercase mb-1">Website</p>
                          <ul className="text-sm text-slate-700 space-y-1.5">
                            {(client.pulseReport.strengths?.website ?? client.pulseReport.inPlace?.website ?? []).filter(Boolean).map((item, i) => (
                              <li key={i} className="flex gap-2">
                                <span className="text-emerald-500 shrink-0">✓</span>
                                <span>{typeof item === 'string' ? item : (item && typeof item === 'object' && 'title' in item ? (item as { title: string; description?: string }).title : String(item ?? ''))} {item != null && typeof item === 'object' && 'description' in item && (item as { description?: string }).description && <span className="text-slate-500">— {(item as { description: string }).description}</span>}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      {(client.pulseReport.strengths?.social?.length ?? client.pulseReport.inPlace?.social?.length) ? (
                        <div>
                          <p className="text-xs font-medium text-slate-500 uppercase mb-1">Social media</p>
                          <ul className="text-sm text-slate-700 space-y-1.5">
                            {(client.pulseReport.strengths?.social ?? client.pulseReport.inPlace?.social ?? []).filter(Boolean).map((item, i) => (
                              <li key={i} className="flex gap-2">
                                <span className="text-emerald-500 shrink-0">✓</span>
                                <span>{typeof item === 'string' ? item : (item != null && typeof item === 'object' && 'title' in item ? (item as { title: string; description?: string }).title : String(item ?? ''))} {item != null && typeof item === 'object' && 'description' in item && (item as { description?: string }).description && <span className="text-slate-500">— {(item as { description: string }).description}</span>}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      {(client.pulseReport.strengths?.brand?.length ?? client.pulseReport.inPlace?.brand?.length) ? (
                        <div>
                          <p className="text-xs font-medium text-slate-500 uppercase mb-1">Brand</p>
                          <ul className="text-sm text-slate-700 space-y-1.5">
                            {(client.pulseReport.strengths?.brand ?? client.pulseReport.inPlace?.brand ?? []).filter(Boolean).map((item, i) => (
                              <li key={i} className="flex gap-2">
                                <span className="text-emerald-500 shrink-0">✓</span>
                                <span>{typeof item === 'string' ? item : (item != null && typeof item === 'object' && 'title' in item ? (item as { title: string; description?: string }).title : String(item ?? ''))} {item != null && typeof item === 'object' && 'description' in item && (item as { description?: string }).description && <span className="text-slate-500">— {(item as { description: string }).description}</span>}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      {(!(client.pulseReport.strengths ?? client.pulseReport.inPlace)?.website?.length && !(client.pulseReport.strengths ?? client.pulseReport.inPlace)?.social?.length && !(client.pulseReport.strengths ?? client.pulseReport.inPlace)?.brand?.length) && (
                        <p className="text-sm text-slate-500">Run a Pulse Check to see strengths.</p>
                      )}
                    </div>
                  </div>

                  {/* Weaknesses */}
                  <div className="rounded-2xl border border-rose-100/80 bg-gradient-to-b from-rose-50/40 to-white p-5 lg:p-6 shadow-sm ring-1 ring-rose-50">
                    <h4 className="text-sm font-bold text-rose-900 mb-4 pb-3 border-b border-rose-100/80 flex items-center gap-2">
                      <span className="w-2.5 h-2.5 bg-rose-400 rounded-full shadow-sm shadow-rose-300/50" /> Weaknesses
                    </h4>
                    <div className="space-y-4">
                      {client.pulseReport.weaknesses?.website && client.pulseReport.weaknesses.website.length > 0 && (
                        <div>
                          <p className="text-xs font-medium text-slate-500 uppercase mb-1">Website</p>
                          <ul className="text-sm text-slate-700 space-y-1.5">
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
                          <p className="text-xs font-medium text-slate-500 uppercase mb-1">Social media</p>
                          <ul className="text-sm text-slate-700 space-y-1.5">
                            {client.pulseReport.weaknesses.social.filter((item): item is NonNullable<typeof item> => item != null).map((item, i) => (
                              <li key={i} className="flex gap-2">
                                <span className="text-rose-500 shrink-0">•</span>
                                <span>{item?.platform && <strong>[{item.platform}] </strong>}{item?.title ?? ''} — {item?.description ?? ''}</span>
                              </li>
                            ))}
                          </ul>
                          {showSocialPrompt && (
                            <button onClick={goToChannels} className="mt-2 text-xs font-medium text-indigo-600 hover:text-indigo-700 hover:underline">Connect missing platforms →</button>
                          )}
                        </div>
                      )}
                      {client.pulseReport.weaknesses?.brand && client.pulseReport.weaknesses.brand.length > 0 && (
                        <div>
                          <p className="text-xs font-medium text-slate-500 uppercase mb-1">Brand</p>
                          <ul className="text-sm text-slate-700 space-y-1.5">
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
                        <p className="text-sm text-slate-500">No weaknesses identified.</p>
                      )}
                    </div>
                  </div>

                  {/* Areas of improvement with recommendations */}
                  <div className="rounded-2xl border border-amber-100/80 bg-gradient-to-b from-amber-50/50 to-white p-5 lg:p-6 shadow-sm ring-1 ring-amber-50">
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
                                <p className="text-xs font-medium text-slate-500 uppercase mb-1">Website</p>
                                <div className="space-y-3">
                                  {websiteItems.map((item, i) => {
                                    const obj = typeof item === 'object' && item !== null ? (item as { area?: string; detail?: string; recommendation?: string; priority?: string }) : null;
                                    return (
                                    <div key={i} className="p-3 bg-amber-50 rounded-xl border border-amber-100">
                                      {obj ? (
                                        <>
                                          <p className="font-medium text-slate-800">{obj.area ?? ''}</p>
                                          <p className="text-xs text-slate-600 mt-0.5">{obj.detail ?? ''}</p>
                                          <p className="text-sm text-amber-800 mt-2 border-t border-amber-200 pt-2"><strong>Recommendation:</strong> {obj.recommendation ?? ''}</p>
                                          {obj.priority ? <span className="inline-block mt-1 text-xs px-2 py-0.5 rounded bg-amber-200 text-amber-900">{String(obj.priority)} priority</span> : null}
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
                                <p className="text-xs font-medium text-slate-500 uppercase mb-1">Social media</p>
                                <div className="space-y-3">
                                  {socialItems.map((item, i) => {
                                    const obj = typeof item === 'object' && item !== null ? (item as { area?: string; detail?: string; recommendation?: string; platform?: string; priority?: string }) : null;
                                    return (
                                    <div key={i} className="p-3 bg-amber-50 rounded-xl border border-amber-100">
                                      {obj ? (
                                        <>
                                          <p className="font-medium text-slate-800">{obj.platform ? `[${obj.platform}] ` : ''}{obj.area ?? ''}</p>
                                          <p className="text-xs text-slate-600 mt-0.5">{obj.detail ?? ''}</p>
                                          <p className="text-sm text-amber-800 mt-2 border-t border-amber-200 pt-2"><strong>Recommendation:</strong> {obj.recommendation ?? ''}</p>
                                          {obj.priority ? <span className="inline-block mt-1 text-xs px-2 py-0.5 rounded bg-amber-200 text-amber-900">{String(obj.priority)} priority</span> : null}
                                        </>
                                      ) : (
                                        <p className="text-sm text-slate-700">{typeof item === 'string' ? item : ''}</p>
                                      )}
                                    </div>
                                    );
                                  })}
                                </div>
                                {showSocialPrompt && <button onClick={goToChannels} className="mt-2 text-xs font-medium text-indigo-600 hover:text-indigo-700 hover:underline">Connect missing platforms →</button>}
                              </div>
                            )}
                            {brandItems.length > 0 && (
                              <div>
                                <p className="text-xs font-medium text-slate-500 uppercase mb-1">Brand</p>
                                <div className="space-y-3">
                                  {brandItems.map((item, i) => {
                                    const obj = typeof item === 'object' && item !== null ? (item as { area?: string; detail?: string; recommendation?: string; priority?: string }) : null;
                                    return (
                                    <div key={i} className="p-3 bg-amber-50 rounded-xl border border-amber-100">
                                      {obj ? (
                                        <>
                                          <p className="font-medium text-slate-800">{obj.area ?? ''}</p>
                                          <p className="text-xs text-slate-600 mt-0.5">{obj.detail ?? ''}</p>
                                          <p className="text-sm text-amber-800 mt-2 border-t border-amber-200 pt-2"><strong>Recommendation:</strong> {obj.recommendation ?? ''}</p>
                                          {obj.priority ? <span className="inline-block mt-1 text-xs px-2 py-0.5 rounded bg-amber-200 text-amber-900">{String(obj.priority)} priority</span> : null}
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
                              <p className="text-sm text-slate-500">No improvement areas identified.</p>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </div>
                </div>

                {/* Brand assets crawled */}
                {client.pulseReport.assetsCrawled && client.pulseReport.assetsCrawled.length > 0 && (
                  <div className="mt-8 pt-8 border-t border-slate-200/80">
                    <h4 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                      </span>
                      Brand assets crawled from website
                    </h4>
                    <div className="flex flex-wrap gap-3">
                      {client.pulseReport.assetsCrawled.filter((a): a is NonNullable<typeof a> => a != null).map((a, i) => (
                        <div key={i} className="flex items-center gap-3 px-3 py-2.5 bg-white rounded-xl text-sm border border-slate-200/90 shadow-sm hover:border-slate-300 transition-colors">
                          {a.url && (a.type === 'logo' || a.type === 'og-image') ? (
                            <img src={a.url} alt={a?.name ?? ''} className="w-8 h-8 object-contain rounded" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                          ) : null}
                          <div>
                            <p className="font-medium text-slate-800">{a?.name ?? ''}</p>
                            <p className="text-xs text-slate-500">{a.stored ? 'Stored in Brand Vault' : 'Could not store'}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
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
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      <span className="w-2 h-2 bg-amber-400 rounded-full" /> Needs attention ({gaps.length})
                    </h3>
                    {canEdit && (
                      <button onClick={() => setShowEditModal(true)}
                        className="text-xs font-medium text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 px-3 py-1.5 rounded-lg transition-colors">
                        Update website & profile
                      </button>
                    )}
                  </div>
                  <div className="space-y-2">
                    {gaps.filter((g): g is NonNullable<typeof g> => g != null).slice(0, 6).map((g, i) => (
                      <div key={i} className="p-3 bg-amber-50 rounded-xl border border-amber-100">
                        <p className="text-sm font-medium text-slate-800">{g?.title ?? ''}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{g?.description ?? ''}</p>
                      </div>
                    ))}
                  </div>
                  {showSocialPrompt && (
                    <div className="mt-4 p-4 bg-indigo-50 rounded-xl border border-indigo-200">
                      <p className="text-sm font-medium text-indigo-900 mb-1">Add missing social platforms</p>
                      <p className="text-xs text-indigo-700 mb-3">Connect accounts to schedule and publish content for this brand.</p>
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
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                  <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                    <span className="w-2 h-2 bg-emerald-400 rounded-full" /> Discoveries ({wins.length})
                  </h3>
                  <div className="space-y-2">
                    {wins.filter((w): w is NonNullable<typeof w> => w != null).map((w, i) => (
                      <div key={i} className="p-3 bg-emerald-50 rounded-xl border border-emerald-100">
                        <p className="text-sm font-medium text-slate-800">{w?.title ?? ''}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{w?.description ?? ''}</p>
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
              <div className="bg-slate-50 rounded-xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-slate-900">Business profile</h3>
                  {canEdit && (
                    <button onClick={() => setShowEditModal(true)}
                      className="text-xs font-medium text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 px-3 py-1.5 rounded-lg transition-colors">
                      Edit profile
                    </button>
                  )}
                </div>
                <dl className="space-y-2 text-sm">
                  <div><dt className="text-slate-400">Website</dt><dd className="text-slate-700 mt-0.5 break-all">{client.websiteUrl ? <a href={client.websiteUrl} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">{client.websiteUrl}</a> : '—'}</dd></div>
                  <div><dt className="text-slate-400">Description</dt><dd className="text-slate-700 mt-0.5">{client.businessDescription || '—'}</dd></div>
                  {client.businessLocation && <div><dt className="text-slate-400">Location</dt><dd className="text-slate-700 mt-0.5">{client.businessLocation}</dd></div>}
                  {client.legalName && <div><dt className="text-slate-400">Legal name</dt><dd className="text-slate-700 mt-0.5">{client.legalName}</dd></div>}
                  {client.contactName && <div><dt className="text-slate-400">Contact</dt><dd className="text-slate-700 mt-0.5">{client.contactName}{client.contactEmail ? ` (${client.contactEmail})` : ''}</dd></div>}
                </dl>
              </div>
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">Quick status</h3>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'Content', value: client._count?.contentCalendar ?? 0 },
                    { label: 'Campaigns', value: client._count?.campaigns ?? 0 },
                    { label: 'Creatives', value: client._count?.creatives ?? 0 },
                    { label: 'Brand assets', value: client._count?.brandAssets ?? 0 },
                  ].map((s) => (
                    <div key={s.label} className="bg-slate-50 rounded-xl p-3 text-center">
                      <p className="text-lg font-bold text-slate-900">{s.value}</p>
                      <p className="text-xs text-slate-500">{s.label}</p>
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
                    <p className="text-xs text-emerald-600">{client.marketingStrategy.strategyTitle}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Site analyses */}
            {(client.siteAnalyses?.length ?? 0) > 0 && (
              <div className="bg-slate-50 rounded-xl p-5">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">Site analyses</h3>
                <div className="space-y-2">
                  {client.siteAnalyses!.filter((a): a is NonNullable<typeof a> => a != null).slice(0, 5).map((a) => (
                    <div key={a.id} className="flex items-center justify-between p-3 bg-white rounded-xl border border-slate-100">
                      <div>
                        <p className="text-sm font-medium text-slate-800 truncate max-w-xs">{a?.title ?? a?.url ?? ''}</p>
                        <p className="text-xs text-slate-400">{a.type} &middot; {new Date(a.crawledAt).toLocaleDateString()}</p>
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
        )}

        {/* ─── STRATEGY ─── */}
        {activeSection === 'strategy' && (
          <div className="space-y-6">
            <div className="flex gap-2 mb-4">
              {['plan', 'voice', 'intel'].map((t) => (
                <button key={t} onClick={() => setSubTab(t)}
                  className={`px-4 py-2 text-sm font-medium rounded-xl transition-colors ${
                    (subTab === t || (subTab === 'overview' && t === 'plan')) ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}>
                  {t === 'plan' ? 'Strategy Plan' : t === 'voice' ? 'Brand Voice DNA' : 'Intelligence Brief'}
                </button>
              ))}
            </div>

            {(subTab === 'overview' || subTab === 'plan') && (
              <>
                <StrategyDisplay clientId={clientId} strategy={client.marketingStrategy} canEdit={canEdit}
                  autoGenerate={searchParams.get('generate') === '1'}
                  onRegenerate={() => { setLoading(true); apiFetch(`/api/clients/${clientId}`).then((r) => r.json()).then(setClient).finally(() => setLoading(false)); }} />
                {!client.marketingStrategy && canEdit && (
                  <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center">
                    <div className="w-16 h-16 bg-violet-100 rounded-2xl flex items-center justify-center mx-auto mb-4 text-violet-600">
                      <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900 mb-2">No strategy yet</h3>
                    <p className="text-sm text-slate-500 mb-4">Run a focused discovery session to generate a 90-day marketing strategy powered by AI.</p>
                    <Link href={`/dashboard/clients/new?clientId=${clientId}&step=discovery`} prefetch={false}
                      className="inline-flex px-6 py-2.5 bg-violet-600 text-white rounded-xl font-medium hover:bg-violet-700 transition-colors shadow-sm">
                      Start 90-day discovery
                    </Link>
                  </div>
                )}
              </>
            )}

            {subTab === 'voice' && <BrandVoiceCard clientId={clientId} canEdit={canEdit} />}

            {subTab === 'intel' && <IntelligenceBrief clientId={clientId} canEdit={canEdit} />}
          </div>
        )}

        {/* ─── STUDIO ─── */}
        {activeSection === 'studio' && (
          <div className="space-y-6">
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/80 p-4 text-sm text-slate-700">
              <p className="font-medium text-slate-900 mb-1">Creative Studio — roles & approvals</p>
              <p className="text-slate-600">
                Editors and above create and schedule content. Pending items appear in <strong>Pending approvals</strong> above the calendar — approvers (agency admins or workflow you define) release content to publish.
                <strong> A/B tests</strong> create one draft post per caption variant so you can publish and compare metrics before picking a winner.
                <strong> AI swipe</strong> generates many AI caption angles at once, each as its own draft.
                Brand Vault stores logos and assets for your team to reuse.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 mb-4">
              {(['content', 'creatives', 'brand-vault', 'swipe', 'ab-tests'] as const).map((t) => (
                <button key={t} onClick={() => setSubTab(t)}
                  className={`px-4 py-2 text-sm font-medium rounded-xl transition-colors ${
                    (subTab === t || (subTab === 'overview' && t === 'content')) ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}>
                  {t === 'content' ? 'Content Calendar' : t === 'creatives' ? 'Creatives' : t === 'brand-vault' ? 'Brand Vault' : t === 'swipe' ? 'AI swipe' : 'A/B tests'}
                </button>
              ))}
            </div>
            {(subTab === 'overview' || subTab === 'content') && (
              <>
                <PendingApprovals clientId={clientId} canEdit={canEdit} onUpdated={refetchClient} />
                <ContentCalendar
                  clientId={clientId}
                  contentItems={client.contentCalendar || []}
                  onContentUpdated={refetchClient}
                  canEdit={canEdit}
                  languages={client.languages}
                  defaultLanguage={client.languages?.[0]}
                  platformStrategies={client.marketingStrategy?.platformStrategies as Record<string, { tactics?: string[]; contentTypes?: string[]; frequency?: string; bestTimes?: string; postsPerWeek?: number }> | null}
                />
              </>
            )}
            {subTab === 'creatives' && <CreativesTab clientId={clientId} canEdit={canEdit} />}
            {subTab === 'brand-vault' && <BrandAssetsTab clientId={clientId} canEdit={canEdit} />}
            {subTab === 'swipe' && (
              <ContentSwipeTab
                clientId={clientId}
                canEdit={canEdit}
                languages={client.languages}
                contentItems={(client.contentCalendar || []).map((it) => ({
                  id: it.id,
                  title: it.title || 'Untitled',
                  platform: it.platform,
                  caption: it.caption || '',
                }))}
                onRefresh={refetchClient}
              />
            )}
            {subTab === 'ab-tests' && (
              <ContentAbTestsTab
                clientId={clientId}
                canEdit={canEdit}
                contentItems={(client.contentCalendar || []).map((it) => ({
                  id: it.id,
                  title: it.title || 'Untitled',
                  platform: it.platform,
                  caption: it.caption || '',
                }))}
                onRefresh={refetchClient}
              />
            )}
          </div>
        )}

        {/* ─── CHANNELS ─── */}
        {activeSection === 'channels' && (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2 mb-4">
              {['connections', 'campaigns', 'campaign-planner', 'analytics', 'trends'].map((t) => (
                <button key={t} onClick={() => setSubTab(t)}
                  className={`px-4 py-2 text-sm font-medium rounded-xl transition-colors ${
                    (subTab === t || (subTab === 'overview' && t === 'connections')) ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}>
                  {t === 'connections' ? 'Connected Platforms' : t === 'campaigns' ? 'Campaigns' : t === 'campaign-planner' ? 'Campaign Planner' : t === 'analytics' ? 'Analytics' : 'Trends'}
                </button>
              ))}
            </div>
            {(subTab === 'overview' || subTab === 'connections') && <ConnectionsTab clientId={clientId} canEdit={canEdit} />}
            {subTab === 'campaigns' && <CampaignsTab clientId={clientId} canEdit={canEdit} />}
            {subTab === 'campaign-planner' && <CampaignRequirementsTab clientId={clientId} canEdit={canEdit} />}
            {subTab === 'trends' && (
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                <h2 className="text-lg font-semibold text-slate-900 mb-2">Trend intelligence</h2>
                <p className="text-slate-600 text-sm mb-4">Industry and content trends for this brand (requires connected accounts where applicable).</p>
                <Link href={`/dashboard/${clientId}/trends`} className="text-indigo-600 hover:underline font-medium">Open trends workspace &rarr;</Link>
              </div>
            )}
            {subTab === 'analytics' && (
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                <h2 className="text-lg font-semibold text-slate-900 mb-4">Analytics</h2>
                <Link href={`/dashboard/${clientId}/analytics`} className="text-indigo-600 hover:underline font-medium">View full analytics dashboard &rarr;</Link>
                {client.performanceMetrics && client.performanceMetrics.length > 0 ? (
                  <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4">
                    {client.performanceMetrics.slice(0, 4).map((m, i) => (
                      <div key={i} className="p-4 bg-slate-50 rounded-xl">
                        <p className="text-sm text-slate-500">{m.platform}</p>
                        <p className="text-xl font-semibold text-slate-900">{m.impressions.toLocaleString()}</p>
                        <p className="text-xs text-slate-400">{m.engagements} engagements</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-400 mt-4 text-sm">No performance data yet. Connect a platform to start tracking.</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* ─── TEAM ─── */}
        {activeSection === 'team' && (
          <div className="space-y-6">
            <div className="flex gap-2 mb-4">
              {['stakeholders', 'analysis'].map((t) => (
                <button key={t} onClick={() => setSubTab(t)}
                  className={`px-4 py-2 text-sm font-medium rounded-xl transition-colors ${
                    (subTab === t || (subTab === 'overview' && t === 'stakeholders')) ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}>
                  {t === 'stakeholders' ? 'Brand Team' : 'Web Analysis'}
                </button>
              ))}
            </div>
            {(subTab === 'overview' || subTab === 'stakeholders') && <StakeholdersTab clientId={clientId} canEdit={canEdit} />}
            {subTab === 'analysis' && <AnalysisTab clientId={clientId} clientWebsiteUrl={client.websiteUrl} competitorWebsites={client.competitorWebsites} canEdit={canEdit} />}
          </div>
        )}
      </div>

      {/* Modals */}
      {showEditModal && (
        <EditClientModal client={client} apiFetch={apiFetch}
          onSave={(updated) => { setClient(updated); setShowEditModal(false); }}
          onClose={() => setShowEditModal(false)} />
      )}
      {showDeleteModal && (
        <DeleteClientModal client={client} apiFetch={apiFetch}
          onDeleted={() => router.push('/dashboard/clients')}
          onClose={() => setShowDeleteModal(false)} />
      )}
    </div>
  );
}
