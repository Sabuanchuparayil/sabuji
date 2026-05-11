'use client';

import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';

interface Brief {
  executiveSummary: string;
  marketPosition: { strengths: string[]; weaknesses: string[]; opportunities: string[]; threats: string[] };
  competitorMatrix: Array<{ name: string; strengths: string[]; gaps: string[]; strategy: string }>;
  audienceInsights: { primarySegments: string[]; unservedNiches: string[]; contentPreferences: string[] };
  channelOpportunities: Array<{ channel: string; priority: string; reason: string }>;
  quickWins: string[];
  strategicRecommendations: string[];
}

function isBriefShape(x: unknown): x is Brief {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return typeof o.executiveSummary === "string" && o.marketPosition != null && typeof o.marketPosition === "object";
}

export function IntelligenceBrief({ clientId, canEdit }: { clientId: string; canEdit: boolean }) {
  const apiFetch = useDashboardFetch();
  const [brief, setBrief] = useState<Brief | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/api/clients/${clientId}/intelligence`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d?.brief || !isBriefShape(d.brief)) return;
        setBrief(d.brief);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [apiFetch, clientId]);

  const generate = async () => {
    setGenerating(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/intelligence`, { method: 'POST', headers: { 'Content-Type': 'application/json' } });
      if (res.ok) {
        const d = await res.json();
        setBrief(d.brief);
        toast.success('Intelligence brief generated');
      } else {
        const data = await res.json().catch(() => ({} as Record<string, unknown>));
        let msg = (typeof data?.error === 'string' && data.error) || 'Failed to generate intelligence brief';
        if (data?.code === 'AI_NOT_CONFIGURED' || /API keys|API Interface|CLAUDE_API_KEY/i.test(msg)) {
          msg = `${msg} Configure keys in API Interface.`;
        }
        if (typeof data?.hint === 'string' && data.hint.trim()) {
          msg = `${msg} (${data.hint.trim()})`;
        }
        setError(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = 'Network error generating intelligence brief';
      setError(msg);
      toast.error(msg);
      console.error('[IntelligenceBrief] generate error:', err);
    } finally { setGenerating(false); }
  };

  if (!brief) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-8 text-center">
        <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-blue-500">
          <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" /></svg>
        </div>
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">Brand Intelligence Brief</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">AI-generated competitive analysis with market positioning, audience insights, and quick wins.</p>
        {error && (
          <div className="text-sm text-rose-600 mb-4 space-y-2">
            <p>{error}</p>
            {canEdit && (
              <a href="/dashboard/api-settings" className="inline-block text-indigo-600 font-medium hover:underline">
                Open API Interface →
              </a>
            )}
          </div>
        )}
        {canEdit && (
          <button onClick={generate} disabled={generating} className="px-5 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm">
            {generating ? 'Generating...' : 'Generate Intelligence Brief'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Brand Intelligence Brief</h3>
        {canEdit && (
          <button onClick={generate} disabled={generating} className="text-xs text-indigo-600 hover:text-indigo-700 font-medium disabled:opacity-50">
            {generating ? 'Regenerating...' : 'Regenerate'}
          </button>
        )}
      </div>

      {/* Executive Summary */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6">
        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{brief.executiveSummary}</p>
      </div>

      {/* SWOT */}
      {brief.marketPosition && (
        <div className="grid grid-cols-2 gap-3">
          {(['strengths', 'weaknesses', 'opportunities', 'threats'] as const).map((key) => {
            const styles = {
              strengths:  { bg: 'bg-emerald-50', border: 'border-emerald-100', title: 'text-emerald-700', text: 'text-emerald-800' },
              weaknesses: { bg: 'bg-rose-50',    border: 'border-rose-100',    title: 'text-rose-700',    text: 'text-rose-800'    },
              opportunities: { bg: 'bg-blue-50', border: 'border-blue-100',    title: 'text-blue-700',    text: 'text-blue-800'    },
              threats:    { bg: 'bg-amber-50',   border: 'border-amber-100',   title: 'text-amber-700',   text: 'text-amber-800'   },
            } as const;
            const s = styles[key];
            const items = Array.isArray(brief.marketPosition[key]) ? brief.marketPosition[key] : [];
            return (
              <div key={key} className={`${s.bg} rounded-xl p-4 border ${s.border}`}>
                <p className={`text-xs font-semibold ${s.title} uppercase tracking-wider mb-2`}>{key}</p>
                <ul className="space-y-1">{items.map((item, i) => <li key={i} className={`text-xs ${s.text}`}>{item}</li>)}</ul>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Wins */}
      {brief.quickWins?.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-2">
            <svg className="w-4 h-4 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
            Quick wins
          </h4>
          <div className="space-y-2">{(brief.quickWins ?? []).map((w, i) => (
            <div key={i} className="flex items-start gap-3 p-3 bg-amber-50 rounded-xl border border-amber-100 dark:border-amber-900/40">
              <span className="w-5 h-5 bg-amber-200 text-amber-700 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">{i + 1}</span>
              <p className="text-sm text-slate-700 dark:text-slate-300">{w}</p>
            </div>
          ))}</div>
        </div>
      )}

      {/* Channel Opportunities */}
      {brief.channelOpportunities?.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">Channel opportunities</h4>
          <div className="space-y-2">{(brief.channelOpportunities ?? []).map((co, i) => (
            <div key={i} className="flex items-start gap-3 p-3 bg-slate-50 dark:bg-slate-950 rounded-xl">
              <span className={`shrink-0 px-2 py-0.5 rounded text-xs font-bold ${co.priority === 'high' ? 'bg-emerald-100 text-emerald-700' : co.priority === 'medium' ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-400'}`}>{co.priority}</span>
              <div><p className="text-sm font-medium text-slate-800 dark:text-slate-200">{co.channel}</p><p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{co.reason}</p></div>
            </div>
          ))}</div>
        </div>
      )}

      {/* Strategic Recommendations */}
      {brief.strategicRecommendations?.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">Strategic recommendations</h4>
          <div className="space-y-2">{(brief.strategicRecommendations ?? []).map((r, i) => (
            <div key={i} className="p-3 bg-indigo-50 rounded-xl border border-indigo-100 dark:border-indigo-900/40 dark:bg-slate-900/80 text-sm text-indigo-800 dark:text-indigo-200">{r}</div>
          ))}</div>
        </div>
      )}
    </div>
  );
}
