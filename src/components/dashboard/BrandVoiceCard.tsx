'use client';

import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';

interface VoiceDna {
  voiceArchetype: string;
  toneAttributes: string[];
  vocabulary: { preferred: string[]; avoid: string[] };
  writingStyle: { sentenceLength: string; formality: number; emotion: number; technicality: number };
  contentDos: string[];
  contentDonts: string[];
  sampleHeadlines: string[];
  elevatorPitch: string;
}

export function BrandVoiceCard({ clientId, canEdit }: { clientId: string; canEdit: boolean }) {
  const apiFetch = useDashboardFetch();
  const [voiceDna, setVoiceDna] = useState<VoiceDna | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch(`/api/clients/${clientId}/brand-voice`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d?.voiceDna) setVoiceDna(d.voiceDna); })
      .catch((err) => {
        console.error('[BrandVoiceCard] fetch error:', err);
        toast.error('Failed to load brand voice data');
      })
      .finally(() => setLoading(false));
  }, [apiFetch, clientId]);

  const generate = async () => {
    setGenerating(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/brand-voice`, { method: 'POST', headers: { 'Content-Type': 'application/json' } });
      if (res.ok) {
        const d = await res.json();
        setVoiceDna(d.voiceDna);
        toast.success('Brand Voice DNA extracted');
      } else {
        const data = await res.json().catch(() => ({}));
        const msg = data?.error || 'Failed to generate Brand Voice DNA';
        setError(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = 'Network error generating Brand Voice DNA';
      setError(msg);
      toast.error(msg);
      console.error('[BrandVoiceCard] generate error:', err);
    } finally { setGenerating(false); }
  };

  if (loading) return <div className="bg-white rounded-2xl border border-slate-200 p-6 animate-pulse h-48" />;

  if (!voiceDna) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
        <div className="w-14 h-14 bg-violet-50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-violet-500">
          <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" /></svg>
        </div>
        <h3 className="text-lg font-semibold text-slate-900 mb-2">Brand Voice DNA</h3>
        <p className="text-sm text-slate-500 mb-4">AI-analyze your content to extract a unique voice profile for consistent messaging.</p>
        {error && <p className="text-sm text-rose-600 mb-4">{error}</p>}
        {canEdit && (
          <button onClick={generate} disabled={generating} className="px-5 py-2.5 bg-violet-600 text-white rounded-xl text-sm font-medium hover:bg-violet-700 disabled:opacity-50 transition-colors shadow-sm">
            {generating ? 'Analyzing...' : 'Extract Voice DNA'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-slate-900">Brand Voice DNA</h3>
        {canEdit && (
          <button onClick={generate} disabled={generating} className="text-xs text-indigo-600 hover:text-indigo-700 font-medium disabled:opacity-50">
            {generating ? 'Regenerating...' : 'Regenerate'}
          </button>
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-violet-50 rounded-xl p-4 border border-violet-100">
          <p className="text-xs text-violet-500 font-medium uppercase tracking-wider mb-1">Voice archetype</p>
          <p className="text-lg font-bold text-violet-800">{voiceDna.voiceArchetype}</p>
        </div>
        <div className="bg-indigo-50 rounded-xl p-4 border border-indigo-100">
          <p className="text-xs text-indigo-500 font-medium uppercase tracking-wider mb-1">Elevator pitch</p>
          <p className="text-sm text-indigo-800">{voiceDna.elevatorPitch}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {voiceDna.toneAttributes?.map((t) => (
          <span key={t} className="px-3 py-1 bg-slate-100 text-slate-700 rounded-full text-xs font-medium">{t}</span>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <p className="text-sm font-medium text-slate-700 mb-2">Writing style</p>
          <div className="space-y-2">
            {Object.entries(voiceDna.writingStyle ?? {}).filter(([k]) => k !== 'sentenceLength').map(([key, val]) => (
              <div key={key}>
                <div className="flex justify-between text-xs mb-1"><span className="text-slate-500 capitalize">{key}</span><span className="text-slate-700 font-medium">{val}/10</span></div>
                <div className="w-full bg-slate-100 rounded-full h-1.5"><div className="h-1.5 rounded-full bg-indigo-500" style={{ width: `${(Number(val) / 10) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <p className="text-sm font-medium text-slate-700 mb-2">Vocabulary</p>
          <div className="space-y-2">
            <div><p className="text-xs text-emerald-600 font-medium mb-1">Preferred</p><div className="flex flex-wrap gap-1">{voiceDna.vocabulary?.preferred?.map((w) => <span key={w} className="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded text-xs">{w}</span>)}</div></div>
            <div><p className="text-xs text-rose-600 font-medium mb-1">Avoid</p><div className="flex flex-wrap gap-1">{voiceDna.vocabulary?.avoid?.map((w) => <span key={w} className="px-2 py-0.5 bg-rose-50 text-rose-700 rounded text-xs">{w}</span>)}</div></div>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100">
          <p className="text-xs text-emerald-600 font-medium mb-2">Do&apos;s</p>
          <ul className="space-y-1">{voiceDna.contentDos?.map((d, i) => <li key={i} className="text-xs text-emerald-800 flex items-start gap-1.5"><svg className="w-3 h-3 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>{d}</li>)}</ul>
        </div>
        <div className="bg-rose-50 rounded-xl p-4 border border-rose-100">
          <p className="text-xs text-rose-600 font-medium mb-2">Don&apos;ts</p>
          <ul className="space-y-1">{voiceDna.contentDonts?.map((d, i) => <li key={i} className="text-xs text-rose-800 flex items-start gap-1.5"><svg className="w-3 h-3 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>{d}</li>)}</ul>
        </div>
      </div>

      {voiceDna.sampleHeadlines?.length > 0 && (
        <div>
          <p className="text-sm font-medium text-slate-700 mb-2">Sample headlines</p>
          <div className="space-y-1">{voiceDna.sampleHeadlines.map((h, i) => <p key={i} className="text-sm text-slate-600 italic">&ldquo;{h}&rdquo;</p>)}</div>
        </div>
      )}
    </div>
  );
}
