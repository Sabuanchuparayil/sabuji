'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';

interface TrendData {
  trendingHashtags: string[];
  trendingTopics: string[];
  contentFormatTrends: string[];
  audienceBehaviorInsights: string[];
  competitorMoves: string[];
  recommendations: string[];
  confidence: number;
  fetchedAt: string | null;
}

export default function TrendsPage() {
  const params = useParams();
  const apiFetch = useDashboardFetch();
  const clientId = params.clientId as string;
  const [platform, setPlatform] = useState('instagram');
  const [data, setData] = useState<TrendData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [trendEnabled, setTrendEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    apiFetch('/api/agency/features')
      .then((r) => (r.ok ? r.json() : {}))
      .then((f: { trend_intelligence?: boolean }) => setTrendEnabled(!!f.trend_intelligence))
      .catch(() => setTrendEnabled(false));
  }, [apiFetch]);

  useEffect(() => {
    if (!clientId || trendEnabled !== true) return;
    setLoading(true);
    apiFetch(`/api/social/trends/${clientId}?platform=${platform}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setData)
      .catch((err) => {
        toast.error('Failed to load trend data');
        console.error('[Trends] fetch error:', err);
        setData(null);
      })
      .finally(() => setLoading(false));
  }, [clientId, platform, trendEnabled, apiFetch]);

  const handleRefresh = () => {
    setRefreshing(true);
    apiFetch(`/api/social/trends/${clientId}?platform=${platform}&trigger=true`)
      .then((r) => {
        if (!r.ok) {
          toast.error(`Failed to refresh trends (${r.status})`);
          return null;
        }
        return r.json();
      })
      .then(setData)
      .catch((err) => {
        toast.error('Network error refreshing trends');
        console.error('[Trends] refresh error:', err);
      })
      .finally(() => setRefreshing(false));
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-wrap items-start gap-4 min-w-0">
            <Link href={`/dashboard/${clientId}`} className="text-gray-500 hover:text-gray-700 shrink-0">← Brand</Link>
            <div className="flex flex-col gap-0.5 min-w-0">
              <h1 className="text-2xl font-bold text-gray-900">Trend Radar</h1>
              <p className="text-sm text-gray-500 max-w-xl">
                Cultural calendar, regional benchmarks, and platform insights for your market (AI-generated per channel).
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="px-3 py-1.5 border border-gray-300 rounded text-sm"
            >
              <option value="instagram">Instagram</option>
              <option value="facebook">Facebook</option>
              <option value="twitter">Twitter</option>
              <option value="linkedin">LinkedIn</option>
              <option value="tiktok">TikTok</option>
            </select>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
            >
              {refreshing ? 'Refreshing...' : 'Refresh trends'}
            </button>
          </div>
        </div>
      </div>
      <div className="max-w-7xl mx-auto p-6">
        {trendEnabled === null && (
          <p className="text-gray-500">Loading...</p>
        )}
        {trendEnabled === false && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 text-center">
            <p className="text-amber-800 font-medium mb-2">Trend Intelligence is not available</p>
            <p className="text-sm text-amber-700">
              Contact your Glob administrator to enable this feature for your partner account.
            </p>
            <Link href={`/dashboard/${clientId}`} className="inline-block mt-4 text-sm text-blue-600 hover:underline">
              Back to brand
            </Link>
          </div>
        )}
        {trendEnabled === true && loading ? (
          <p className="text-gray-500">Loading trends...</p>
        ) : trendEnabled === true && !data ? (
          <div className="bg-white rounded-lg shadow p-6">
            <p className="text-gray-500 mb-4">No trend data yet. Click &quot;Refresh trends&quot; to generate a report (uses AI).</p>
            <button type="button" onClick={handleRefresh} disabled={refreshing} className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">
              Refresh trends
            </button>
          </div>
        ) : trendEnabled === true && data ? (
          <div className="space-y-6">
            {data.fetchedAt && (
              <p className="text-sm text-gray-500">Last updated: {new Date(data.fetchedAt).toLocaleString()}</p>
            )}
            {data.confidence > 0 && (
              <div className="bg-white rounded-lg shadow p-4">
                <h2 className="text-lg font-semibold text-gray-900 mb-2">Confidence</h2>
                <p className="text-gray-600">{data.confidence}%</p>
              </div>
            )}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-2">Trending hashtags</h2>
              <div className="flex flex-wrap gap-2">
                {data.trendingHashtags.length ? data.trendingHashtags.map((t, i) => (
                  <span key={i} className="px-2 py-1 bg-pink-100 text-pink-800 rounded text-sm">#{t}</span>
                )) : <p className="text-gray-500">None</p>}
              </div>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-2">Trending topics</h2>
              <ul className="list-disc pl-6 text-gray-700">
                {data.trendingTopics.length ? data.trendingTopics.map((t, i) => <li key={i}>{t}</li>) : <li className="text-gray-500">None</li>}
              </ul>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-2">Content format trends</h2>
              <ul className="list-disc pl-6 text-gray-700">
                {data.contentFormatTrends.length ? data.contentFormatTrends.map((t, i) => <li key={i}>{t}</li>) : <li className="text-gray-500">None</li>}
              </ul>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-2">Audience behavior</h2>
              <ul className="list-disc pl-6 text-gray-700">
                {data.audienceBehaviorInsights.length ? data.audienceBehaviorInsights.map((t, i) => <li key={i}>{t}</li>) : <li className="text-gray-500">None</li>}
              </ul>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-2">Competitor activity</h2>
              <ul className="list-disc pl-6 text-gray-700">
                {data.competitorMoves.length ? data.competitorMoves.map((t, i) => <li key={i}>{t}</li>) : <li className="text-gray-500">None</li>}
              </ul>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-2">Recommendations</h2>
              <ul className="list-disc pl-6 text-gray-700">
                {data.recommendations.length ? data.recommendations.map((t, i) => <li key={i}>{t}</li>) : <li className="text-gray-500">None</li>}
              </ul>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
