'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { StrategyDisplay } from '@/components/strategy/StrategyDisplay';
import { ContentCalendar } from '@/components/content/ContentCalendar';
import { ClientDetailSkeleton } from '@/components/ui/Skeleton';
import { StakeholdersTab } from '@/components/dashboard/StakeholdersTab';
import { CreativesTab } from '@/components/dashboard/CreativesTab';
import { BrandAssetsTab } from '@/components/dashboard/BrandAssetsTab';
import { AnalysisTab } from '@/components/dashboard/AnalysisTab';
import { ConnectionsTab } from '@/components/dashboard/ConnectionsTab';
import { PendingApprovals } from '@/components/dashboard/PendingApprovals';
import { CampaignsTab } from '@/components/dashboard/CampaignsTab';
import { BrandVoiceCard } from '@/components/dashboard/BrandVoiceCard';
import { IntelligenceBrief } from '@/components/dashboard/IntelligenceBrief';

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
  presenceBreakdown?: Record<string, number> | null;
  pulseGeneratedAt?: string | null;
  onboardingStatus?: string;
  contactEmail?: string | null;
  contactName?: string | null;
  legalName?: string | null;
  businessLocation?: string | null;
  insights?: Array<{ id: string; insightType: string; title: string; description: string; platform: string; confidence: number }>;
  siteAnalyses?: Array<{ id: string; url: string; type: string; seoScore: number | null; title: string | null; crawledAt: string }>;
  socialHandles?: Array<{ id: string; platform: string; handle: string | null; profileUrl: string | null }>;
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
  contentCalendar?: Array<{ id: string; platform: string; contentType: string; title: string; caption: string; scheduledFor: string | null; posted: boolean }>;
  performanceMetrics?: Array<{ date: string; platform: string; impressions: number; engagements: number; conversions: number; spend: number }>;
  _count?: { contentCalendar?: number; campaigns?: number; creatives?: number; stakeholders?: number; brandAssets?: number };
}

const SECTIONS: { id: Section; label: string; icon: string }[] = [
  { id: 'pulse', label: 'Pulse', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
  { id: 'strategy', label: 'Strategy', icon: 'M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z' },
  { id: 'studio', label: 'Studio', icon: 'M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z' },
  { id: 'channels', label: 'Channels', icon: 'M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1' },
  { id: 'team', label: 'Team', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z' },
];

function ScoreRing({ score, size = 80 }: { score: number; size?: number }) {
  const r = (size - 12) / 2;
  const circ = 2 * Math.PI * r;
  let color = 'text-rose-500';
  if (score >= 90) color = 'text-emerald-500';
  else if (score >= 70) color = 'text-indigo-500';
  else if (score >= 50) color = 'text-amber-500';
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg className="-rotate-90" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#e2e8f0" strokeWidth="5" />
        <circle cx={size/2} cy={size/2} r={r} fill="none" className={color} stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(score / 100) * circ} ${circ}`} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-lg font-bold ${color}`}>{score}</span>
      </div>
    </div>
  );
}

export default function ClientDetailPage() {
  const params = useParams();
  const router = useRouter();
  const apiFetch = useDashboardFetch();
  const clientId = params.clientId as string;
  const [client, setClient] = useState<Client | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<Section>('pulse');
  const [subTab, setSubTab] = useState<SubTab>('overview');
  const [canEdit, setCanEdit] = useState(true);
  const [runningPulse, setRunningPulse] = useState(false);

  useEffect(() => {
    apiFetch("/api/auth/session").then((r) => r.json()).then((data: { agencyRole?: string; isPlatformAdmin?: boolean }) => {
      setCanEdit(data.isPlatformAdmin === true || (data.agencyRole != null && data.agencyRole !== "AGENCY_VIEWER"));
    }).catch(() => setCanEdit(false));
  }, [apiFetch]);

  const refetchClient = () => {
    if (!clientId) return;
    apiFetch(`/api/clients/${clientId}`).then((r) => (r.ok ? r.json() : null)).then((d) => d && setClient(d)).catch(console.error);
  };

  useEffect(() => {
    if (!clientId) return;
    apiFetch(`/api/clients/${clientId}`).then((r) => { if (r.status === 401) { router.push('/auth/login'); return null; } return r.json(); }).then(setClient).catch(console.error).finally(() => setLoading(false));
  }, [clientId, router, apiFetch]);

  const handleRunPulse = async () => {
    setRunningPulse(true);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/pulse`, { method: 'POST', headers: { 'Content-Type': 'application/json' } });
      if (res.ok) { const data = await res.json(); setClient((prev) => prev ? { ...prev, ...data } : prev); }
    } finally { setRunningPulse(false); }
  };

  if (loading) return <ClientDetailSkeleton />;
  if (!client) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="text-center"><p className="text-slate-600 mb-4">Brand not found.</p><Link href="/dashboard/clients" className="text-indigo-600 hover:underline">Back to brands</Link></div>
    </div>
  );

  const score = client.presenceScore ?? 0;
  const breakdown = client.presenceBreakdown ?? {};
  const insights = client.insights ?? [];
  const gaps = insights.filter((i) => ['seo_gap', 'social_gap', 'brand_gap'].includes(i.insightType));
  const wins = insights.filter((i) => ['brand_asset_found', 'social_discovered'].includes(i.insightType));

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/dashboard/clients" className="text-slate-400 hover:text-slate-600 transition-colors">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
              </Link>
              <div>
                <h1 className="text-xl font-bold text-slate-900">{client.businessName}</h1>
                <p className="text-sm text-slate-500">{client.industry}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {score > 0 && <ScoreRing score={score} size={44} />}
            </div>
          </div>
        </div>
        {/* Section nav */}
        <div className="max-w-7xl mx-auto px-6">
          <nav className="flex gap-1 -mb-px">
            {SECTIONS.map((s) => (
              <button key={s.id} onClick={() => { setActiveSection(s.id); setSubTab('overview'); }}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                  activeSection === s.id ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                }`}>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d={s.icon} /></svg>
                {s.label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6">
        {/* ─── PULSE ─── */}
        {activeSection === 'pulse' && (
          <div className="space-y-6">
            {/* Presence Score */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Presence Score</h2>
                  {client.pulseGeneratedAt && <p className="text-xs text-slate-400 mt-0.5">Last scan: {new Date(client.pulseGeneratedAt).toLocaleDateString()}</p>}
                </div>
                {canEdit && (
                  <button onClick={handleRunPulse} disabled={runningPulse}
                    className="px-4 py-2 text-sm font-medium bg-indigo-50 text-indigo-600 rounded-xl hover:bg-indigo-100 disabled:opacity-50 transition-colors">
                    {runningPulse ? 'Scanning...' : score > 0 ? 'Refresh Pulse' : 'Run Pulse Check'}
                  </button>
                )}
              </div>
              {score > 0 ? (
                <div className="flex flex-col md:flex-row items-center gap-8">
                  <ScoreRing score={score} size={120} />
                  <div className="flex-1 w-full space-y-3">
                    {Object.entries(breakdown).map(([key, val]) => (
                      <div key={key}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-slate-600 capitalize">{key}</span>
                          <span className="font-medium text-slate-900">{val}</span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-2">
                          <div className={`h-2 rounded-full transition-all ${val >= 70 ? 'bg-emerald-500' : val >= 50 ? 'bg-amber-500' : 'bg-rose-500'}`} style={{ width: `${val}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center py-8">
                  <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4 text-slate-400">
                    <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" /></svg>
                  </div>
                  <p className="text-slate-600 font-medium">No pulse data yet</p>
                  <p className="text-sm text-slate-400 mt-1">Run a Pulse Check to analyze this brand&apos;s digital presence.</p>
                </div>
              )}
            </div>

            {/* Attention + Wins side by side */}
            <div className="grid md:grid-cols-2 gap-6">
              {gaps.length > 0 && (
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                  <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                    <span className="w-2 h-2 bg-amber-400 rounded-full" /> Needs attention ({gaps.length})
                  </h3>
                  <div className="space-y-2">
                    {gaps.slice(0, 6).map((g, i) => (
                      <div key={i} className="p-3 bg-amber-50 rounded-xl border border-amber-100">
                        <p className="text-sm font-medium text-slate-800">{g.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{g.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {wins.length > 0 && (
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                  <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                    <span className="w-2 h-2 bg-emerald-400 rounded-full" /> Discoveries ({wins.length})
                  </h3>
                  <div className="space-y-2">
                    {wins.map((w, i) => (
                      <div key={i} className="p-3 bg-emerald-50 rounded-xl border border-emerald-100">
                        <p className="text-sm font-medium text-slate-800">{w.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{w.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* About + KYC */}
            <div className="grid md:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">Business profile</h3>
                <dl className="space-y-2 text-sm">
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
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">Site analyses</h3>
                <div className="space-y-2">
                  {client.siteAnalyses!.slice(0, 5).map((a) => (
                    <div key={a.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                      <div>
                        <p className="text-sm font-medium text-slate-800 truncate max-w-xs">{a.title || a.url}</p>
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
            <div className="flex gap-2 mb-4">
              {['content', 'creatives', 'brand-vault'].map((t) => (
                <button key={t} onClick={() => setSubTab(t)}
                  className={`px-4 py-2 text-sm font-medium rounded-xl transition-colors ${
                    (subTab === t || (subTab === 'overview' && t === 'content')) ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}>
                  {t === 'content' ? 'Content Calendar' : t === 'creatives' ? 'Creatives' : 'Brand Vault'}
                </button>
              ))}
            </div>
            {(subTab === 'overview' || subTab === 'content') && (
              <>
                <PendingApprovals clientId={clientId} canEdit={canEdit} onUpdated={refetchClient} />
                <ContentCalendar clientId={clientId} contentItems={client.contentCalendar || []} onContentUpdated={refetchClient} canEdit={canEdit} />
              </>
            )}
            {subTab === 'creatives' && <CreativesTab clientId={clientId} canEdit={canEdit} />}
            {subTab === 'brand-vault' && <BrandAssetsTab clientId={clientId} canEdit={canEdit} />}
          </div>
        )}

        {/* ─── CHANNELS ─── */}
        {activeSection === 'channels' && (
          <div className="space-y-6">
            <div className="flex gap-2 mb-4">
              {['connections', 'campaigns', 'analytics'].map((t) => (
                <button key={t} onClick={() => setSubTab(t)}
                  className={`px-4 py-2 text-sm font-medium rounded-xl transition-colors ${
                    (subTab === t || (subTab === 'overview' && t === 'connections')) ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}>
                  {t === 'connections' ? 'Connected Platforms' : t === 'campaigns' ? 'Campaigns' : 'Analytics'}
                </button>
              ))}
            </div>
            {(subTab === 'overview' || subTab === 'connections') && <ConnectionsTab clientId={clientId} canEdit={canEdit} />}
            {subTab === 'campaigns' && <CampaignsTab clientId={clientId} canEdit={canEdit} />}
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
    </div>
  );
}
