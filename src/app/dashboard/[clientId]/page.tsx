'use client';

import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { notify } from '@/lib/notify';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { useClientDetail } from '@/hooks/use-client-detail';
import { usePulseSupplement } from '@/hooks/use-pulse-supplement';
import { useAuthSessionCapabilities } from '@/hooks/use-auth-session-capabilities';
import { queryKeys } from '@/lib/query-client';
import { PresenceIndicator } from '@/components/dashboard/PresenceIndicator';
import dynamic from 'next/dynamic';
import { ClientDetailSkeleton } from '@/components/ui/Skeleton';
import { useUpgradeDrawer } from '@/components/ui/upgrade-drawer-context';
import { useWhiteLabel } from '@/components/providers/WhiteLabelProvider';
import { useAgencyMe } from '@/hooks/useAgencyMe';
import { clientMayRunPulseUi } from '@/lib/pulse-gate';
import { Breadcrumb } from '@/components/navigation/Breadcrumb';
import type { Client, Section, SubTab } from '@/types/client-detail';
import { SECTIONS, parseTabQuery } from '@/lib/client-detail-helpers';
import { ScoreRing } from '@/components/dashboard/ScoreRing';
import { buildAiImageBrandHint } from '@/lib/build-ai-image-brand-hint';
import { useConfirm } from '@/hooks/use-confirm';
import type { OutboxItem } from '@/components/content/PublishOutbox';

const StrategyDisplay = dynamic(() => import('@/components/strategy/StrategyDisplay').then(m => ({ default: m.StrategyDisplay })), { ssr: false });
const ContentCalendar = dynamic(() => import('@/components/content/ContentCalendar').then(m => ({ default: m.ContentCalendar })), { ssr: false });
const PublishOutbox = dynamic(() => import('@/components/content/PublishOutbox').then(m => ({ default: m.PublishOutbox })), { ssr: false });
const ContentAbTestsTab = dynamic(() => import('@/components/content/ContentAbTestsTab').then(m => ({ default: m.ContentAbTestsTab })), { ssr: false });
const ContentSwipeTab = dynamic(() => import('@/components/content/ContentSwipeTab').then(m => ({ default: m.ContentSwipeTab })), { ssr: false });
const StakeholdersTab = dynamic(() => import('@/components/dashboard/StakeholdersTab').then(m => ({ default: m.StakeholdersTab })), { ssr: false });
const CreativesTab = dynamic(() => import('@/components/dashboard/CreativesTab').then(m => ({ default: m.CreativesTab })), { ssr: false });
const BrandAssetsTab = dynamic(() => import('@/components/dashboard/BrandAssetsTab').then(m => ({ default: m.BrandAssetsTab })), { ssr: false });
const ConnectionsTab = dynamic(() => import('@/components/dashboard/ConnectionsTab').then(m => ({ default: m.ConnectionsTab })), { ssr: false });
const PendingApprovals = dynamic(() => import('@/components/dashboard/PendingApprovals').then(m => ({ default: m.PendingApprovals })), { ssr: false });
const CampaignsTab = dynamic(() => import('@/components/dashboard/CampaignsTab').then(m => ({ default: m.CampaignsTab })), { ssr: false });
const ActivationChecklist = dynamic(() => import('@/components/dashboard/ActivationChecklist').then(m => ({ default: m.ActivationChecklist })), { ssr: false });
const BrandReportsTab = dynamic(() => import('@/components/dashboard/BrandReportsTab').then(m => ({ default: m.BrandReportsTab })), { ssr: false });
const BrandVoiceCard = dynamic(() => import('@/components/dashboard/BrandVoiceCard').then(m => ({ default: m.BrandVoiceCard })), { ssr: false });
const IntelligenceBrief = dynamic(() => import('@/components/dashboard/IntelligenceBrief').then(m => ({ default: m.IntelligenceBrief })), { ssr: false });
const EditClientModal = dynamic(() => import('@/components/dashboard/EditClientModal').then(m => ({ default: m.EditClientModal })), { ssr: false });
const DeleteClientModal = dynamic(() => import('@/components/dashboard/DeleteClientModal').then(m => ({ default: m.DeleteClientModal })), { ssr: false });
const PulseReportSection = dynamic(() => import('@/components/dashboard/PulseReportSection').then(m => ({ default: m.PulseReportSection })), { ssr: false });
const PulseProgressModal = dynamic(() => import('@/components/dashboard/PulseProgressModal').then(m => ({ default: m.PulseProgressModal })), { ssr: false });
const CompetitorSectionTab = dynamic(() => import('@/components/dashboard/CompetitorSectionTab').then(m => ({ default: m.CompetitorSectionTab })), { ssr: false });
const CampaignRequirementsTab = dynamic(() => import('@/components/dashboard/CampaignRequirementsTab').then(m => ({ default: m.CampaignRequirementsTab })), { ssr: false });

export default function ClientDetailPage() {
  const { requestConfirm, dialog: confirmDialog } = useConfirm();
  const apiFetch = useDashboardFetch();
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { brandLabel } = useWhiteLabel();
  const { data: agencyMeData } = useAgencyMe();
  const isEnterprise = agencyMeData?.agency?.partnerType === 'ENTERPRISE';
  const upgrade = useUpgradeDrawer();
  const queryClient = useQueryClient();
  const clientId = params.clientId as string;
  const {
    data: client,
    isLoading: loading,
    isError: clientQueryError,
    error: clientQueryErr,
    refetch: refetchClientQuery,
  } = useClientDetail(clientId);
  const { canEdit } = useAuthSessionCapabilities();
  const { data: pulseSup } = usePulseSupplement(clientId, client ?? null);
  const pulseHistoryRows = pulseSup?.pulseHistoryRows ?? [];
  const pulseDelta = pulseSup?.pulseDelta ?? null;
  const benchmarkMedianLine = pulseSup?.benchmarkMedianLine ?? null;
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
    const defaultSub =
      s === 'pulse'
        ? 'overview'
        : s === 'strategy'
          ? 'plan'
          : s === 'studio'
            ? 'content'
            : s === 'channels'
              ? 'connections'
              : s === 'competitors'
                ? 'competitor-landscape'
                : s === 'team'
                  ? 'stakeholders'
                  : s === 'reports'
                    ? 'overview'
                    : 'overview';
    setSubTabRaw(defaultSub);
    const url = new URL(window.location.href);
    const tabParam =
      s === 'pulse' ? 'pulse' : s === 'competitors' ? 'competitors' : s === 'reports' ? 'reports' : defaultSub;
    url.searchParams.set('tab', tabParam);
    window.history.replaceState(null, '', url.toString());
  };
  const setSubTab = (st: SubTab) => {
    setSubTabRaw(st);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', st);
    window.history.replaceState(null, '', url.toString());
  };
  const [runningPulse, setRunningPulse] = useState(false);
  const [pulseError, setPulseError] = useState<string | null>(null);
  const [pulseStage, setPulseStage] = useState<'idle' | 'crawling' | 'social' | 'analysis' | 'scoring' | 'complete'>('idle');
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [staleBannerDismissed, setStaleBannerDismissed] = useState(false);
  const [showFullReport, setShowFullReport] = useState(false);
  const [discoveryBannerDismissed, setDiscoveryBannerDismissed] = useState(false);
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

  const connectedParam = searchParams.get('connected');
  const errorParam = searchParams.get('error');
  const tabParam = searchParams.get('tab') ?? searchParams.get('section');

  const refetchClient = () => {
    if (!clientId) return;
    void queryClient.invalidateQueries({ queryKey: queryKeys.client(clientId) });
  };

  useEffect(() => {
    if (connectedParam) {
      notify.success(`${connectedParam.charAt(0).toUpperCase() + connectedParam.slice(1)} connected successfully!`);
      refetchClient();
      void queryClient.invalidateQueries({ queryKey: queryKeys.socialConnections(clientId) });
    }
    if (errorParam) {
      notify.error(decodeURIComponent(errorParam.replace(/\+/g, ' ')));
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.delete('error');
        window.history.replaceState({}, '', url.pathname + url.search + (url.hash || ''));
      }
    }
  }, [connectedParam, clientId, errorParam, queryClient]);

  useEffect(() => {
    if (!tabParam) return;
    const { section, subTab: st } = parseTabQuery(tabParam);
    setActiveSectionRaw(section);
    setSubTabRaw(st);
  }, [tabParam]);

  const hasContentItems =
    (client?._count?.contentCalendar ?? 0) > 0 || (client?.contentCalendar?.length ?? 0) > 0;

  const setBrandLifecycle = async (lifecycleStatus: 'active' | 'archived') => {
    if (!clientId) return;
    const res = await apiFetch(`/api/clients/${clientId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lifecycleStatus }),
    });
    if (res.ok) {
      notify.success(lifecycleStatus === 'archived' ? 'Brand archived' : 'Brand restored');
      refetchClient();
    } else {
      const d = await res.json().catch(() => ({}));
      notify.error(typeof d?.error === 'string' ? d.error : 'Could not update brand');
    }
  };

  const onArchiveBrand = async () => {
    if (!client) return;
    const ok = await requestConfirm({
      title: 'Archive this brand?',
      description:
        'It will be hidden from the default list and Pulse checks stay off until you restore it.',
      confirmLabel: 'Archive',
    });
    if (!ok) return;
    void setBrandLifecycle('archived');
  };

  const fetchError = clientQueryError
    ? clientQueryErr instanceof Error
      ? clientQueryErr.message
      : String(clientQueryErr ?? 'Unknown error')
    : null;

  const handleRunPulse = async () => {
    setRunningPulse(true);
    setPulseError(null);
    setPulseStage('crawling');
    const startTime = Date.now();

    const stageTimings = {
      crawling: 0,      // 0-3s: website crawl
      social: 3000,     // 3-8s: social profiles
      analysis: 8000,   // 8-15s: asset extraction & analysis
      scoring: 15000,   // 15+s: score computation
    };

    const stageUpdateInterval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      if (elapsed < stageTimings.social) setPulseStage('crawling');
      else if (elapsed < stageTimings.analysis) setPulseStage('social');
      else if (elapsed < stageTimings.scoring) setPulseStage('analysis');
      else setPulseStage('scoring');
    }, 500);

    try {
      const res = await apiFetch(`/api/clients/${clientId}/pulse`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ force: true }) });
      clearInterval(stageUpdateInterval);
      setPulseStage('complete');
      
      if (res.status === 401) { router.push('/auth/login'); return; }
      if (res.ok) {
        const data = await res.json();
        if (data._pulseCached) {
          notify.info(data._cacheMessage ?? 'Pulse is up to date. Update your profile or social handles to trigger a fresh scan.');
        } else {
          try {
            const count = parseInt(localStorage.getItem('sabuji_pulse_count') ?? '0', 10);
            localStorage.setItem('sabuji_pulse_count', String(count + 1));
          } catch {
            /* ignore */
          }
        }
        queryClient.setQueryData(queryKeys.client(clientId), (prev: Client | undefined) =>
          prev ? { ...prev, ...data } : prev,
        );
        void queryClient.invalidateQueries({ queryKey: queryKeys.pulseSupplement(clientId) });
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
      clearInterval(stageUpdateInterval);
      setPulseError('Network error. Please check your connection and try again.');
    } finally { 
      setRunningPulse(false);
      setTimeout(() => setPulseStage('idle'), 500);
    }
  };

  if (loading) return <ClientDetailSkeleton />;
  if (!client) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
      <div className="text-center max-w-md">
        {fetchError ? (
          <>
            <div className="w-12 h-12 bg-rose-100 dark:bg-rose-950/50 rounded-xl flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-1.333-2.694-1.333-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
            </div>
            <p className="text-slate-700 dark:text-slate-300 font-medium mb-2">{fetchError}</p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">Please try again or go back to your brands list.</p>
            <div className="flex items-center justify-center gap-3">
              <button onClick={() => window.location.reload()} className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors">Try again</button>
              <Link href="/dashboard/clients" className="px-4 py-2 text-indigo-600 text-sm font-medium hover:underline">Back to brands</Link>
            </div>
          </>
        ) : (
          <>
            <p className="text-slate-600 dark:text-slate-300 mb-4">Brand not found.</p>
            <Link href="/dashboard/clients" className="text-indigo-600 hover:underline">Back to brands</Link>
          </>
        )}
      </div>
    </div>
  );

  const score = client.presenceScore ?? 0;
  const pulseAllowed = clientMayRunPulseUi(client);

  const scanCov = client.pulseReport?.scanCoverage ?? [];
  const failedScanItems = scanCov.filter((s) => !s.completed);
  const USER_ACTION_IDS = new Set(["discovery_qa", "website", "social_registry", "competitor_sites", "competitor_social"]);
  const userActionItems = failedScanItems.filter((s) => USER_ACTION_IDS.has(s.id));
  const technicalItems = failedScanItems.filter((s) => !USER_ACTION_IDS.has(s.id));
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
        <div className="bg-gradient-to-r from-indigo-50 via-violet-50 to-indigo-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 border-b border-indigo-200/80 dark:border-indigo-900/40">
          <div className="max-w-7xl mx-auto px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-md shadow-indigo-500/20 shrink-0">
                {neverScanned ? (
                  <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                ) : (
                  <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                )}
              </span>
              <div className="text-sm text-indigo-900 dark:text-indigo-100">
                {neverScanned ? (
                  <span><strong>No scan yet.</strong> Run your first Pulse Check to analyse this brand&apos;s digital presence.</span>
                ) : scanIsStale && scanHasFailures ? (
                  <span><strong>Scan is outdated</strong> (last run {Math.floor(pulseAge / (24 * 60 * 60 * 1000))}d ago) and <strong>{failedScanItems.length} source{failedScanItems.length > 1 ? 's' : ''} incomplete</strong>. Re-scan for fresh results.</span>
                ) : scanIsStale ? (
                  <span><strong>Scan is outdated</strong> — last run {Math.floor(pulseAge / (24 * 60 * 60 * 1000))} days ago. Re-scan to refresh your Presence Score.</span>
                ) : userActionItems.length > 0 && technicalItems.length === 0 ? (
                  <span><strong>{userActionItems.length} scan source{userActionItems.length > 1 ? 's' : ''} incomplete</strong> — {userActionItems.map((s) => s.label).join(', ')}. Complete your brand profile to improve scan accuracy.</span>
                ) : technicalItems.length > 0 && userActionItems.length === 0 ? (
                  <span><strong>{technicalItems.length} scan source{technicalItems.length > 1 ? 's' : ''} failed</strong> (e.g. {technicalItems[0]?.label}). This may be a temporary issue — re-scan to retry.</span>
                ) : (
                  <span><strong>{failedScanItems.length} scan source{failedScanItems.length > 1 ? 's' : ''} incomplete</strong> — some need your input ({userActionItems[0]?.label}){technicalItems.length > 0 ? ` and ${technicalItems.length} had technical issues` : ''}. Complete your profile and re-scan.</span>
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
                className="p-1.5 text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors rounded-lg hover:bg-indigo-100/60 dark:hover:bg-indigo-950/60"
                aria-label="Dismiss"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="mb-2">
            <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Brands', href: '/dashboard/clients' }, { label: client.businessName }]} />
          </div>
          <div className="flex items-center justify-between">
            <div className="min-w-0">
                <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 truncate">{client.businessName}</h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">{client.industry}</p>
            </div>
            <div className="flex items-center gap-3">
              <PresenceIndicator clientId={clientId} />
              {score > 0 && <ScoreRing score={score} size={44} />}
              {canEdit && (
                <>
                  <Link href={`/dashboard/${client.id}/edit`} title="Edit full profile"
                    className="px-3 py-1.5 text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors border border-indigo-200 dark:border-indigo-800">
                    Edit Profile
                  </Link>
                  <button onClick={() => setShowEditModal(true)} title="Quick edit"
                    className="p-2 text-slate-400 dark:text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-xl transition-colors">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                  </button>
                  {client.lifecycleStatus !== 'archived' && (
                    <button onClick={onArchiveBrand} title="Archive brand (inactive business)"
                      className="px-3 py-1.5 text-sm font-medium text-amber-800 hover:bg-amber-50 rounded-lg transition-colors border border-amber-200">
                      Archive
                    </button>
                  )}
                  <button onClick={() => setShowDeleteModal(true)} title="Delete brand"
                    className="p-2 text-slate-400 dark:text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors">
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
                  return { text: '!', color: 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400' };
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
                if (s.id === 'competitors') {
                  const n = Math.max(
                    client.competitorWebsites?.length ?? 0,
                    client.pulseReport?.competitorAnalysis?.length ?? 0,
                  );
                  return n > 0 ? { text: String(n), color: 'bg-violet-100 text-violet-800' } : null;
                }
                return null;
              })();
              return (
                <button
                  key={s.id}
                  type="button"
                  data-tour={`workspace-${s.id}`}
                  onClick={() => setActiveSection(s.id)}
                  className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                    activeSection === s.id ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400' : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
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
        {client && <ActivationChecklist clientId={clientId} client={client} />}
        {['discovery_skipped', 'pulse_ready'].includes(client.onboardingStatus ?? '') && !discoveryBannerDismissed && !client.marketingStrategy && (
          <div className="mb-6 p-4 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-2xl flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-indigo-800 dark:text-indigo-200">Complete brand discovery for better results</p>
              <p className="text-xs text-indigo-600 dark:text-indigo-300 mt-0.5">Answer a few questions so AI can build a tailored strategy.</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href={`/dashboard/clients/new?clientId=${clientId}&step=discovery`}
                className="px-3 py-1.5 bg-indigo-600 text-white text-xs font-medium rounded-lg hover:bg-indigo-700"
              >
                Start discovery
              </Link>
              <button
                type="button"
                onClick={() => setDiscoveryBannerDismissed(true)}
                className="text-indigo-400 hover:text-indigo-600 p-1"
                aria-label="Dismiss"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        )}
        {/* ─── REPORTS ─── */}
        {activeSection === 'reports' && <BrandReportsTab clientId={clientId} />}
        {/* ─── PULSE ─── */}
        {activeSection === 'pulse' && (
          <PulseReportSection
            clientId={clientId}
            client={client}
            brandLabel={brandLabel}
            isEnterprise={isEnterprise}
            agencyName={agencyMeData?.name ?? agencyMeData?.agency?.name}
            canEdit={canEdit}
            pulseAllowed={pulseAllowed}
            handleRunPulse={handleRunPulse}
            runningPulse={runningPulse}
            pulseError={pulseError}
            setPulseError={setPulseError}
            discoveryBannerDismissed={discoveryBannerDismissed}
            setDiscoveryBannerDismissed={setDiscoveryBannerDismissed}
            showFullReport={showFullReport}
            setShowFullReport={setShowFullReport}
            pulseHistoryRows={pulseHistoryRows}
            pulseDelta={pulseDelta}
            benchmarkMedianLine={benchmarkMedianLine}
            competitorCardExpanded={competitorCardExpanded}
            toggleCompetitorCard={toggleCompetitorCard}
            suggestState={suggestState}
            setSuggestState={setSuggestState}
            refetchClient={refetchClient}
            apiFetch={apiFetch}
            goToChannels={goToChannels}
            onOpenEditModal={() => setShowEditModal(true)}
          />
        )}


        {/* ─── STRATEGY ─── */}
        {activeSection === 'strategy' && (
          <div className="space-y-6">
            <div className="flex gap-2 mb-4">
              {['plan', 'voice', 'intel'].map((t) => (
                <button key={t} onClick={() => setSubTab(t)}
                  className={`px-4 py-2 text-sm font-medium rounded-xl transition-colors ${
                    (subTab === t || (subTab === 'overview' && t === 'plan')) ? 'bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}>
                  {t === 'plan' ? 'Strategy Plan' : t === 'voice' ? 'Brand Voice DNA' : 'Intelligence Brief'}
                </button>
              ))}
            </div>

            {(subTab === 'overview' || subTab === 'plan') && (
              <>
                <StrategyDisplay clientId={clientId} businessName={client.businessName} strategy={client.marketingStrategy} canEdit={canEdit}
                  autoGenerate={searchParams.get('generate') === '1'}
                  isEnterprise={isEnterprise}
                  agencyName={agencyMeData?.name ?? agencyMeData?.agency?.name}
                  onRegenerate={() => { void refetchClientQuery(); }} />
                {!client.marketingStrategy && canEdit && (
                  <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-8 text-center">
                    <div className="w-16 h-16 bg-violet-100 dark:bg-violet-950/50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-violet-600 dark:text-violet-400">
                      <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">No strategy yet</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">Run a focused discovery session to generate a 90-day marketing strategy powered by AI.</p>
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
            <div className="rounded-xl border border-indigo-100 dark:border-indigo-900/40 bg-indigo-50/80 dark:bg-slate-900/80 p-4 text-sm text-slate-700 dark:text-slate-300">
              <p className="font-medium text-slate-900 dark:text-slate-100 mb-1">Creative Studio — roles & approvals</p>
              <p className="text-slate-600 dark:text-slate-300">
                Editors and above create and schedule content. Pending items appear in <strong>Pending approvals</strong> above the calendar — approvers (agency admins or workflow you define) release content to publish.
                <strong> A/B tests</strong> create one draft post per caption variant so you can publish and compare metrics before picking a winner.
                <strong> AI swipe</strong> generates many AI caption angles at once, each as its own draft.
                Brand Vault stores logos and assets for your team to reuse.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 mb-4 items-center">
              {(['content', 'outbox', 'brand-vault', 'creatives', 'swipe', 'ab-tests'] as const).map((t) => {
                const advanced = t === 'creatives' || t === 'swipe' || t === 'ab-tests';
                const locked = advanced && !hasContentItems;
                const label =
                  t === 'content'
                    ? 'Content Calendar'
                    : t === 'outbox'
                      ? 'Publish outbox'
                    : t === 'creatives'
                      ? 'Creatives'
                      : t === 'brand-vault'
                        ? 'Brand Vault'
                        : t === 'swipe'
                          ? 'AI swipe'
                          : 'A/B tests';
                const active = subTab === t || (subTab === 'overview' && t === 'content');
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      if (locked) {
                        upgrade.open({
                          title: 'Unlock advanced Studio tools',
                          description:
                            'Generate your first content for this brand or upgrade to unlock Creatives, AI swipe, and A/B tests immediately.',
                          plansHint: 'Growth and Enterprise plans include accelerated creative workflows.',
                        });
                        return;
                      }
                      setSubTab(t);
                    }}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-xl transition-colors ${
                      active
                        ? 'bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    } ${locked ? 'opacity-80 border border-dashed border-slate-300 dark:border-slate-600' : ''}`}
                  >
                    {label}
                    {locked ? (
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                        />
                      </svg>
                    ) : null}
                  </button>
                );
              })}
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
                  aiImageBrandHint={buildAiImageBrandHint({
                    industry: client.industry,
                    businessLocation: client.businessLocation,
                    serviceArea: client.serviceArea,
                    targetGeographies: client.targetGeographies,
                  })}
                />
              </>
            )}
            {subTab === 'outbox' && (
              <PublishOutbox clientId={clientId} items={(client.contentCalendar || []) as OutboxItem[]} onRefresh={refetchClient} />
            )}
            {subTab === 'creatives' && (
              <CreativesTab
                clientId={clientId}
                canEdit={canEdit}
                aiBrandHint={buildAiImageBrandHint({
                  industry: client.industry,
                  businessLocation: client.businessLocation,
                  serviceArea: client.serviceArea,
                  targetGeographies: client.targetGeographies,
                })}
              />
            )}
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
                    (subTab === t || (subTab === 'overview' && t === 'connections')) ? 'bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}>
                  {t === 'connections' ? 'Connected Platforms' : t === 'campaigns' ? 'Campaigns' : t === 'campaign-planner' ? 'Campaign Planner' : t === 'analytics' ? 'Analytics' : 'Trends'}
                </button>
              ))}
            </div>
            {(subTab === 'overview' || subTab === 'connections') && <ConnectionsTab clientId={clientId} canEdit={canEdit} />}
            {subTab === 'campaigns' && <CampaignsTab clientId={clientId} canEdit={canEdit} />}
            {subTab === 'campaign-planner' && <CampaignRequirementsTab clientId={clientId} canEdit={canEdit} />}
            {subTab === 'trends' && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">Trend intelligence</h2>
                <p className="text-slate-600 dark:text-slate-300 text-sm mb-4">Industry and content trends for this brand (requires connected accounts where applicable).</p>
                <Link href={`/dashboard/${clientId}/trends`} className="text-indigo-600 hover:underline font-medium">Open trends workspace &rarr;</Link>
              </div>
            )}
            {subTab === 'analytics' && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">Analytics</h2>
                <Link href={`/dashboard/${clientId}/analytics`} className="text-indigo-600 hover:underline font-medium">View full analytics dashboard &rarr;</Link>
                {client.performanceMetrics && client.performanceMetrics.length > 0 ? (
                  <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4">
                    {client.performanceMetrics.slice(0, 4).map((m, i) => (
                      <div key={i} className="p-4 bg-slate-50 dark:bg-slate-950 rounded-xl">
                        <p className="text-sm text-slate-500 dark:text-slate-400">{m.platform}</p>
                        <p className="text-xl font-semibold text-slate-900 dark:text-slate-100">{m.impressions.toLocaleString()}</p>
                        <p className="text-xs text-slate-400 dark:text-slate-500">{m.engagements} engagements</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-400 dark:text-slate-500 mt-4 text-sm">No performance data yet. Connect a platform to start tracking.</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* ─── COMPETITORS ─── */}
        {activeSection === 'competitors' && (
          <CompetitorSectionTab
            clientId={clientId}
            client={client}
            canEdit={canEdit}
            competitorCardExpanded={competitorCardExpanded}
            toggleCompetitorCard={toggleCompetitorCard}
            suggestState={suggestState}
            setSuggestState={setSuggestState}
            refetchClient={refetchClient}
            handleRunPulse={handleRunPulse}
            apiFetch={apiFetch}
            subTab={subTab}
            setSubTab={setSubTab}
          />
        )}

        {/* ─── TEAM ─── */}
        {activeSection === 'team' && (
          <StakeholdersTab clientId={clientId} canEdit={canEdit} />
        )}
      </div>

      {/* Modals */}
      {showEditModal && (
        <EditClientModal client={client} apiFetch={apiFetch}
          onSave={(updated) => {
            queryClient.setQueryData(queryKeys.client(clientId), updated);
            setShowEditModal(false);
          }}
          onClose={() => setShowEditModal(false)} />
      )}
      {showDeleteModal && (
        <DeleteClientModal client={client} apiFetch={apiFetch}
          onDeleted={() => router.push('/dashboard/clients')}
          onClose={() => setShowDeleteModal(false)} />
      )}
      {/* Pulse Progress Modal */}
      <PulseProgressModal isOpen={runningPulse} stage={pulseStage} />
      {confirmDialog}
    </div>
  );
}
