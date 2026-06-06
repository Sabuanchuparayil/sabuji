'use client';

import { logBackgroundError } from '@/lib/log-background-error';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { notify } from '@/lib/notify';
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

interface HashtagAnalysis {
  hashtag: string;
  category: string;
  estimatedReach: string;
  competitiveness: string;
  relevance: string;
  reasoning?: string;
  suggestedAlternatives: string[];
}

interface HashtagResult {
  analysis: HashtagAnalysis[];
  recommended: string[];
  avoid: string[];
  strategy?: string;
}

interface HashtagSet {
  id: string;
  name: string;
  hashtags: string[];
  platform: string | null;
  category: string | null;
  usageCount: number;
  createdAt: string;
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
  const [hashtagInput, setHashtagInput] = useState('');
  const [hashtagResult, setHashtagResult] = useState<HashtagResult | null>(null);
  const [analyzingHashtags, setAnalyzingHashtags] = useState(false);
  const [savedSets, setSavedSets] = useState<HashtagSet[]>([]);
  const [savingSet, setSavingSet] = useState(false);
  const [setName, setSetName] = useState('');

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
        notify.error('Failed to load trend data');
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
          notify.error(`Failed to refresh trends (${r.status})`);
          return null;
        }
        return r.json();
      })
      .then(setData)
      .catch((err) => {
        notify.error('Network error refreshing trends');
        console.error('[Trends] refresh error:', err);
      })
      .finally(() => setRefreshing(false));
  };

  useEffect(() => {
    if (!clientId) return;
    apiFetch(`/api/clients/${clientId}/hashtag-sets`)
      .then((r) => (r.ok ? r.json() : []))
      .then(setSavedSets)
      .catch((e) => logBackgroundError("background", e));
  }, [clientId, apiFetch]);

  const analyzeHashtags = async () => {
    const tags = hashtagInput.split(',').map((h) => h.trim()).filter(Boolean);
    if (tags.length === 0) { notify.error('Enter at least one hashtag'); return; }
    setAnalyzingHashtags(true);
    try {
      const res = await apiFetch(`/api/social/trends/${clientId}/hashtag-analysis`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hashtags: tags, platform }),
      });
      if (res.ok) setHashtagResult(await res.json());
      else notify.error('Analysis failed');
    } catch { notify.error('Network error'); }
    finally { setAnalyzingHashtags(false); }
  };

  const saveHashtagSet = async () => {
    if (!setName.trim() || !hashtagResult) return;
    setSavingSet(true);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/hashtag-sets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: setName.trim(),
          hashtags: hashtagResult.recommended.length > 0 ? hashtagResult.recommended : hashtagResult.analysis.map((a) => a.hashtag),
          platform,
          category: 'analyzed',
        }),
      });
      if (res.ok) {
        notify.success('Hashtag set saved');
        setSetName('');
        const refreshed = await apiFetch(`/api/clients/${clientId}/hashtag-sets`);
        if (refreshed.ok) setSavedSets(await refreshed.json());
      } else notify.error('Save failed');
    } catch { notify.error('Network error'); }
    finally { setSavingSet(false); }
  };

  const deleteHashtagSet = async (id: string) => {
    const res = await apiFetch(`/api/clients/${clientId}/hashtag-sets/${id}`, { method: 'DELETE' });
    if (res.ok) { notify.success('Deleted'); setSavedSets((s) => s.filter((x) => x.id !== id)); }
    else notify.error('Delete failed');
  };

  const REACH_COLORS: Record<string, string> = {
    'very high': 'bg-purple-100 text-purple-700',
    high: 'bg-blue-100 text-blue-700',
    medium: 'bg-green-100 text-green-700',
    low: 'bg-gray-100 text-gray-600',
  };

  const COMP_COLORS: Record<string, string> = {
    'very high': 'bg-red-100 text-red-700',
    high: 'bg-orange-100 text-orange-700',
    medium: 'bg-yellow-100 text-yellow-700',
    low: 'bg-green-100 text-green-700',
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
              Contact your platform administrator to enable this feature for your partner account.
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

        {/* Hashtag Analyzer */}
        {trendEnabled !== false && (
          <div className="mt-8 space-y-6">
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-2">Hashtag Analyzer</h2>
              <p className="text-sm text-gray-500 mb-4">Analyze hashtags for reach, competition, and relevance on {platform}.</p>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={hashtagInput}
                  onChange={(e) => setHashtagInput(e.target.value)}
                  placeholder="Enter hashtags comma-separated, e.g. fitness, workout, gym"
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  onKeyDown={(e) => { if (e.key === 'Enter') analyzeHashtags(); }}
                />
                <button
                  onClick={analyzeHashtags}
                  disabled={analyzingHashtags || !hashtagInput.trim()}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
                >
                  {analyzingHashtags ? 'Analyzing...' : 'Analyze'}
                </button>
              </div>
            </div>

            {hashtagResult && (
              <>
                {hashtagResult.strategy && (
                  <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-lg shadow p-6 border border-indigo-100">
                    <h3 className="text-base font-semibold text-indigo-900 mb-2 flex items-center gap-2">
                      <svg className="w-5 h-5 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                      </svg>
                      Strategy Tip
                    </h3>
                    <p className="text-sm text-indigo-800">{hashtagResult.strategy}</p>
                  </div>
                )}

                <div className="bg-white rounded-lg shadow p-6">
                  <h3 className="text-base font-semibold text-gray-900 mb-3">Analysis Results</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs font-medium text-gray-500 border-b">
                          <th className="pb-2 pr-4">Hashtag</th>
                          <th className="pb-2 pr-4">Category</th>
                          <th className="pb-2 pr-4">Est. Reach</th>
                          <th className="pb-2 pr-4">Competition</th>
                          <th className="pb-2 pr-4">Relevance</th>
                          <th className="pb-2">Alternatives</th>
                        </tr>
                      </thead>
                      <tbody>
                        {hashtagResult.analysis.map((a, i) => (
                          <tr key={i} className="border-b border-gray-50 hover:bg-gray-50/50">
                            <td className="py-3 pr-4">
                              <div>
                                <span className="font-medium text-indigo-700">{a.hashtag}</span>
                                {a.reasoning && (
                                  <p className="text-xs text-gray-500 mt-0.5 max-w-xs">{a.reasoning}</p>
                                )}
                              </div>
                            </td>
                            <td className="py-3 pr-4 capitalize">{a.category}</td>
                            <td className="py-3 pr-4">
                              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${REACH_COLORS[a.estimatedReach] || 'bg-gray-100'}`}>
                                {a.estimatedReach}
                              </span>
                            </td>
                            <td className="py-3 pr-4">
                              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${COMP_COLORS[a.competitiveness] || 'bg-gray-100'}`}>
                                {a.competitiveness}
                              </span>
                            </td>
                            <td className="py-3 pr-4 capitalize">{a.relevance}</td>
                            <td className="py-3">
                              <div className="flex flex-wrap gap-1">
                                {a.suggestedAlternatives.slice(0, 3).map((alt, j) => (
                                  <span key={j} className="text-xs text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">{alt}</span>
                                ))}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {hashtagResult.recommended.length > 0 && (
                  <div className="bg-white rounded-lg shadow p-6">
                    <h3 className="text-base font-semibold text-green-700 mb-2">Recommended</h3>
                    <div className="flex flex-wrap gap-2">
                      {hashtagResult.recommended.map((h, i) => (
                        <span key={i} className="px-3 py-1 bg-green-50 text-green-700 rounded-full text-sm font-medium">{h}</span>
                      ))}
                    </div>
                  </div>
                )}

                {hashtagResult.avoid.length > 0 && (
                  <div className="bg-white rounded-lg shadow p-6">
                    <h3 className="text-base font-semibold text-red-700 mb-2">Consider Avoiding</h3>
                    <div className="flex flex-wrap gap-2">
                      {hashtagResult.avoid.map((h, i) => (
                        <span key={i} className="px-3 py-1 bg-red-50 text-red-700 rounded-full text-sm font-medium">{h}</span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="bg-white rounded-lg shadow p-6">
                  <h3 className="text-base font-semibold text-gray-900 mb-3">Save as Hashtag Set</h3>
                  <div className="flex gap-3">
                    <input
                      type="text"
                      value={setName}
                      onChange={(e) => setSetName(e.target.value)}
                      placeholder="Set name, e.g. Fitness Campaign Q2"
                      className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    />
                    <button
                      onClick={saveHashtagSet}
                      disabled={savingSet || !setName.trim()}
                      className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {savingSet ? 'Saving...' : 'Save Set'}
                    </button>
                  </div>
                </div>
              </>
            )}

            {savedSets.length > 0 && (
              <div className="bg-white rounded-lg shadow p-6">
                <h3 className="text-base font-semibold text-gray-900 mb-3">Saved Hashtag Sets</h3>
                <div className="space-y-3">
                  {savedSets.map((s) => (
                    <div key={s.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{s.name}</p>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {s.hashtags.slice(0, 8).map((h, i) => (
                            <span key={i} className="text-xs text-indigo-600">{h.startsWith('#') ? h : `#${h}`}</span>
                          ))}
                          {s.hashtags.length > 8 && <span className="text-xs text-gray-400">+{s.hashtags.length - 8} more</span>}
                        </div>
                        <p className="text-xs text-gray-400 mt-1">
                          {s.platform && <span className="capitalize">{s.platform} · </span>}
                          Used {s.usageCount}x · {new Date(s.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <button
                        onClick={() => deleteHashtagSet(s.id)}
                        className="text-xs text-red-600 hover:bg-red-50 px-2 py-1 rounded"
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
