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

type Tab = 'overview' | 'strategy' | 'content' | 'analytics' | 'connections' | 'campaigns' | 'trends' | 'stakeholders' | 'creatives' | 'brand-assets' | 'analysis';

interface Client {
  id: string;
  businessName: string;
  industry: string;
  businessDescription: string;
  targetAudience: string;
  websiteUrl?: string | null;
  competitorWebsites?: string[];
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
  }>;
  performanceMetrics?: Array<{ date: string; platform: string; impressions: number; engagements: number; conversions: number; spend: number }>;
}

export default function ClientDetailPage() {
  const params = useParams();
  const router = useRouter();
  const apiFetch = useDashboardFetch();
  const clientId = params.clientId as string;
  const [client, setClient] = useState<Client | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [canEdit, setCanEdit] = useState(true);

  useEffect(() => {
    apiFetch("/api/auth/session")
      .then((r) => r.json())
      .then((data: { agencyRole?: string; isPlatformAdmin?: boolean }) => {
        const role = data.agencyRole ?? null;
        const isPlatformAdmin = data.isPlatformAdmin === true;
        setCanEdit(isPlatformAdmin || (role !== null && role !== "AGENCY_VIEWER"));
      })
      .catch(() => setCanEdit(false));
  }, [apiFetch]);

  const refetchClient = () => {
    if (!clientId) return;
    apiFetch(`/api/clients/${clientId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data && setClient(data))
      .catch(console.error);
  };

  useEffect(() => {
    if (!clientId) return;
    apiFetch(`/api/clients/${clientId}`)
      .then((res) => {
        if (res.status === 401) {
          router.push('/auth/login');
          return null;
        }
        return res.json();
      })
      .then((data) => {
        setClient(data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [clientId, router, apiFetch]);

  if (loading) return <ClientDetailSkeleton />;

  if (!client) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <p className="text-gray-600 mb-4">Brand not found.</p>
          <Link href="/dashboard/clients" className="text-blue-600 hover:underline">
            Back to brands
          </Link>
        </div>
      </div>
    );
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'strategy', label: 'Strategy' },
    { id: 'content', label: 'Content' },
    { id: 'analytics', label: 'Pulse Insights' },
    { id: 'connections', label: 'Connected Channels' },
    { id: 'campaigns', label: 'Campaigns' },
    { id: 'trends', label: 'Trend Radar' },
    { id: 'stakeholders', label: 'Brand Team' },
    { id: 'creatives', label: 'Creatives' },
    { id: 'brand-assets', label: 'Brand Vault' },
    { id: 'analysis', label: 'Analysis' },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/dashboard/clients"
              className="text-gray-500 hover:text-gray-700"
            >
              ← Brands
            </Link>
            <h1 className="text-2xl font-bold text-gray-900">{client.businessName}</h1>
            <span className="text-sm text-gray-500">{client.industry}</span>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-4 flex gap-2 border-b border-gray-200 -mb-px">
          {tabs.map(({ id, label }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                activeTab === id
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-2">About</h2>
              <p className="text-gray-600">{client.businessDescription}</p>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-2">Target Audience</h2>
              <p className="text-gray-600">{client.targetAudience}</p>
            </div>
            {client.marketingStrategy ? (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <p className="text-green-800 font-medium">Strategy ready</p>
                <p className="text-green-700 text-sm">{client.marketingStrategy.strategyTitle}</p>
              </div>
            ) : (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <p className="text-amber-800 font-medium">No strategy yet</p>
                {canEdit && (
                <Link
                  href={`/dashboard/clients/new?clientId=${clientId}`}
                  prefetch={false}
                  className="text-amber-700 text-sm hover:underline"
                >
                  Run discovery to generate strategy
                </Link>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'strategy' && (
          <StrategyDisplay
            clientId={clientId}
            strategy={client.marketingStrategy}
            canEdit={canEdit}
            onRegenerate={() => {
              setLoading(true);
              apiFetch(`/api/clients/${clientId}`)
                .then((r) => r.json())
                .then(setClient)
                .finally(() => setLoading(false));
            }}
          />
        )}

        {activeTab === 'content' && (
          <>
            <PendingApprovals clientId={clientId} canEdit={canEdit} onUpdated={refetchClient} />
            <ContentCalendar clientId={clientId} contentItems={client.contentCalendar || []} onContentUpdated={refetchClient} canEdit={canEdit} />
          </>
        )}

        {activeTab === 'analytics' && (
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Analytics</h2>
            <Link
              href={`/dashboard/${clientId}/analytics`}
              className="text-blue-600 hover:underline"
            >
              View full analytics dashboard →
            </Link>
            {client.performanceMetrics && client.performanceMetrics.length > 0 ? (
              <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4">
                {client.performanceMetrics.slice(0, 4).map((m, i) => (
                  <div key={i} className="p-4 bg-gray-50 rounded-lg">
                    <p className="text-sm text-gray-500">{m.platform}</p>
                    <p className="text-xl font-semibold">{m.impressions} impressions</p>
                    <p className="text-sm">{m.engagements} engagements</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 mt-4">No performance data yet.</p>
            )}
          </div>
        )}

        {activeTab === 'connections' && (
          <ConnectionsTab clientId={clientId} canEdit={canEdit} />
        )}

        {activeTab === 'campaigns' && (
          <CampaignsTab clientId={clientId} canEdit={canEdit} />
        )}

        {activeTab === 'trends' && (
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Trend intelligence</h2>
            <p className="text-gray-600 mb-4">View AI-analyzed trends for this client to inform strategy and content.</p>
            <Link href={`/dashboard/${clientId}/trends`} className="text-blue-600 hover:underline font-medium">
              Open trends dashboard →
            </Link>
          </div>
        )}

        {activeTab === 'stakeholders' && (
          <StakeholdersTab clientId={clientId} canEdit={canEdit} />
        )}

        {activeTab === 'creatives' && (
          <CreativesTab clientId={clientId} canEdit={canEdit} />
        )}

        {activeTab === 'brand-assets' && (
          <BrandAssetsTab clientId={clientId} canEdit={canEdit} />
        )}

        {activeTab === 'analysis' && (
          <AnalysisTab
            clientId={clientId}
            clientWebsiteUrl={client.websiteUrl}
            competitorWebsites={client.competitorWebsites}
            canEdit={canEdit}
          />
        )}
      </div>
    </div>
  );
}
