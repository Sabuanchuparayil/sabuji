'use client';

import { useState, Suspense, useEffect, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { IndustryMultiSelect } from '@/components/ui/IndustryMultiSelect';
import { messageFromApi } from '@/lib/errors';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import DiscoveryChat from '@/components/discovery/DiscoveryChat';

type WizardStep = 'profile' | 'presence' | 'scanning' | 'complete';

interface SocialHandle {
  platform: string;
  handle: string;
  profileUrl: string;
}

const SOCIAL_PLATFORMS = [
  { id: 'instagram', label: 'Instagram', placeholder: '@yourhandle', prefix: 'https://instagram.com/' },
  { id: 'facebook', label: 'Facebook', placeholder: 'facebook.com/yourpage', prefix: 'https://facebook.com/' },
  { id: 'linkedin', label: 'LinkedIn', placeholder: 'linkedin.com/company/you', prefix: 'https://linkedin.com/company/' },
  { id: 'twitter', label: 'Twitter / X', placeholder: '@yourhandle', prefix: 'https://x.com/' },
  { id: 'tiktok', label: 'TikTok', placeholder: '@yourhandle', prefix: 'https://tiktok.com/@' },
  { id: 'youtube', label: 'YouTube', placeholder: '@yourchannel', prefix: 'https://youtube.com/@' },
];

function OnboardingWizardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const apiFetch = useDashboardFetch();
  const existingClientId = searchParams.get('clientId');

  const [step, setStep] = useState<WizardStep>(existingClientId ? 'scanning' : 'profile');
  const [clientId, setClientId] = useState<string | null>(existingClientId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [profile, setProfile] = useState({
    businessName: '',
    industry: [] as string[],
    businessDescription: '',
    businessLocation: '',
    contactName: '',
    contactEmail: '',
    legalName: '',
  });

  const [websiteUrl, setWebsiteUrl] = useState('');
  const [handles, setHandles] = useState<Record<string, string>>({});

  const [pulseData, setPulseData] = useState<any>(null);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanStage, setScanStage] = useState('Preparing...');
  const [emailVerified, setEmailVerified] = useState(true);
  const [fetchingSocial, setFetchingSocial] = useState(false);
  const [socialFetchNote, setSocialFetchNote] = useState<string | null>(null);

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  useEffect(() => {
    fetch('/api/auth/session', { credentials: 'include' })
      .then((r) => r.json())
      .then((d: { user?: { emailVerified?: boolean } }) => {
        if (d.user && d.user.emailVerified === false) setEmailVerified(false);
      })
      .catch(() => {});
  }, []);

  const updateHandle = (platform: string, value: string) => {
    setHandles((prev) => ({ ...prev, [platform]: value }));
  };

  useEffect(() => {
    const url = websiteUrl.trim();
    if (step !== 'presence' || url.length < 8) return;
    const t = setTimeout(async () => {
      setFetchingSocial(true);
      setSocialFetchNote(null);
      try {
        const res = await apiFetch('/api/clients/preview-website', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setSocialFetchNote(typeof data.error === 'string' ? data.error : 'Could not read social links from this URL.');
          return;
        }
        const byPlatform = data.byPlatform as Record<string, string> | undefined;
        if (byPlatform && typeof byPlatform === 'object') {
          setHandles((prev) => {
            const next = { ...prev };
            let n = 0;
            for (const [plat, handle] of Object.entries(byPlatform)) {
              if (handle && !next[plat]?.trim()) {
                next[plat] = handle.startsWith('@') ? handle : handle;
                n += 1;
              }
            }
            if (n > 0) setSocialFetchNote(`Prefilled ${n} social handle(s) from your website.`);
            return next;
          });
        }
      } catch {
        setSocialFetchNote('Could not auto-fetch social handles.');
      } finally {
        setFetchingSocial(false);
      }
    }, 900);
    return () => clearTimeout(t);
  }, [websiteUrl, step, apiFetch]);

  const handleCreateClient = async () => {
    if (!profile.businessName.trim()) { setError('Business name is required'); return; }
    if (profile.industry.length === 0) { setError('Select at least one industry'); return; }
    if (!profile.contactEmail?.trim()) {
      setError('Business contact email is required before we scan your website and social presence.');
      return;
    }
    if (!emailRegex.test(profile.contactEmail.trim())) {
      setError('Enter a valid business contact email.');
      return;
    }
    if (!emailVerified) {
      setError('Verify your account email before adding website and social links. Check your inbox or contact support.');
      return;
    }
    setLoading(true);
    setError('');

    const socialHandles = Object.entries(handles)
      .filter(([, v]) => v.trim())
      .map(([platform, handle]) => ({ platform, handle: handle.trim(), profileUrl: '' }));

    try {
      const res = await apiFetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: profile.businessName,
          industry: profile.industry.join(', '),
          businessDescription: profile.businessDescription,
          websiteUrl: websiteUrl.trim() || undefined,
          businessLocation: profile.businessLocation || undefined,
          contactName: profile.contactName || undefined,
          contactEmail: profile.contactEmail || undefined,
          legalName: profile.legalName || undefined,
          socialHandles,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(messageFromApi(res.status, data.error));
        return;
      }
      const client = await res.json();
      setClientId(client.id);
      setStep('scanning');
      runPulseCheck(client.id);
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const runPulseCheck = useCallback(async (cId: string) => {
    setScanProgress(10);
    setScanStage('Crawling website...');
    await new Promise((r) => setTimeout(r, 500));
    setScanProgress(30);
    setScanStage('Scanning social profiles...');

    try {
      const res = await apiFetch(`/api/clients/${cId}/pulse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      setScanProgress(80);
      setScanStage('Computing presence score...');
      await new Promise((r) => setTimeout(r, 400));

      if (res.ok) {
        const data = await res.json();
        setPulseData(data);
        setScanProgress(100);
        setScanStage('Complete');
        await new Promise((r) => setTimeout(r, 300));
        setStep('complete');
      } else {
        setScanProgress(100);
        setScanStage('Scan completed with limited data');
        setStep('complete');
      }
    } catch {
      setScanProgress(100);
      setScanStage('Scan completed with limited data');
      setStep('complete');
    }
  }, [apiFetch]);

  useEffect(() => {
    if (existingClientId && step === 'scanning' && !pulseData) {
      runPulseCheck(existingClientId);
    }
  }, [existingClientId, step, pulseData, runPulseCheck]);

  // When coming from pulse dashboard with step=discovery, show DiscoveryChat immediately (before scanning)
  const discoveryClientId = searchParams.get('step') === 'discovery' ? (clientId || existingClientId) : null;
  if (discoveryClientId) {
    return (
      <div className="min-h-screen flex flex-col bg-gray-100">
        <div className="flex-1 flex flex-col max-w-4xl mx-auto w-full bg-white shadow-lg rounded-t-lg overflow-hidden">
          <DiscoveryChat clientId={discoveryClientId} onComplete={() => router.push(`/dashboard/${discoveryClientId}?section=strategy&generate=1`)} />
        </div>
      </div>
    );
  }

  if (step === 'scanning') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-indigo-50 p-4">
        <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 p-8 text-center">
          <div className="relative w-28 h-28 mx-auto mb-6">
            <div className="absolute inset-0 rounded-full border-4 border-indigo-100"></div>
            <svg className="absolute inset-0 w-28 h-28 -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="44" fill="none" stroke="#e0e7ff" strokeWidth="6" />
              <circle cx="50" cy="50" r="44" fill="none" stroke="#4f46e5" strokeWidth="6" strokeLinecap="round"
                strokeDasharray={`${scanProgress * 2.76} 276`} className="transition-all duration-500" />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-2xl font-bold text-indigo-600">{scanProgress}%</span>
            </div>
          </div>
          <h2 className="text-xl font-semibold text-slate-900 mb-2">Investigating your brand...</h2>
          <p className="text-slate-500 mb-4">{scanStage}</p>
          <div className="space-y-2 text-sm text-left max-w-xs mx-auto">
            {[
              { label: 'Website crawl', done: scanProgress >= 30 },
              { label: 'Social profile scan', done: scanProgress >= 60 },
              { label: 'Brand asset extraction', done: scanProgress >= 80 },
              { label: 'Presence score computation', done: scanProgress >= 100 },
            ].map((s) => (
              <div key={s.label} className="flex items-center gap-2">
                {s.done ? (
                  <svg className="w-4 h-4 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                ) : (
                  <div className="w-4 h-4 border-2 border-slate-200 rounded-full shrink-0 animate-pulse" />
                )}
                <span className={s.done ? 'text-slate-700' : 'text-slate-400'}>{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (step === 'complete') {
    const score = pulseData?.presenceScore ?? 0;
    const breakdown = (pulseData?.presenceBreakdown ?? {}) as Record<string, unknown>;
    const insights = (pulseData?.insights ?? []) as { insightType: string; title: string; description: string; platform: string }[];
    const gaps = insights.filter((i) => ['seo_gap', 'social_gap', 'brand_gap'].includes(i.insightType));
    const wins = insights.filter((i) => ['brand_asset_found', 'social_discovered'].includes(i.insightType));

    let scoreColor = 'text-rose-500';
    let scoreBg = 'from-rose-500 to-orange-500';
    let scoreLabel = 'Critical';
    if (score >= 90) { scoreColor = 'text-emerald-500'; scoreBg = 'from-emerald-500 to-teal-500'; scoreLabel = 'Excellent'; }
    else if (score >= 70) { scoreColor = 'text-indigo-500'; scoreBg = 'from-indigo-500 to-violet-500'; scoreLabel = 'Strong'; }
    else if (score >= 50) { scoreColor = 'text-amber-500'; scoreBg = 'from-amber-500 to-orange-500'; scoreLabel = 'Needs work'; }

    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-indigo-50 p-4 md:p-8">
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Presence Score Card */}
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-8">
            <div className="text-center mb-8">
              <h1 className="text-2xl font-bold text-slate-900 mb-1">Pulse Report</h1>
              <p className="text-slate-500">Your brand&apos;s digital health at a glance</p>
            </div>
            <div className="flex flex-col md:flex-row items-center gap-8">
              <div className="relative w-36 h-36 shrink-0">
                <svg className="w-36 h-36 -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="44" fill="none" stroke="#e2e8f0" strokeWidth="6" />
                  <circle cx="50" cy="50" r="44" fill="none" strokeWidth="6" strokeLinecap="round"
                    stroke={`url(#scoreGrad)`} strokeDasharray={`${score * 2.76} 276`} />
                  <defs><linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" className={scoreBg.includes('emerald') ? 'text-emerald-500' : scoreBg.includes('indigo') ? 'text-indigo-500' : scoreBg.includes('amber') ? 'text-amber-500' : 'text-rose-500'} style={{ stopColor: 'currentColor' }} />
                    <stop offset="100%" className={scoreBg.includes('teal') ? 'text-teal-500' : scoreBg.includes('violet') ? 'text-violet-500' : scoreBg.includes('orange') ? 'text-orange-500' : 'text-red-500'} style={{ stopColor: 'currentColor' }} />
                  </linearGradient></defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className={`text-3xl font-bold ${scoreColor}`}>{score}</span>
                  <span className="text-xs text-slate-400 font-medium">/100</span>
                </div>
              </div>
              <div className="flex-1 w-full space-y-3">
                <p className={`text-lg font-semibold ${scoreColor}`}>{scoreLabel}</p>
                {Object.entries(breakdown).map(([key, raw]) => {
                  const val = typeof raw === 'number' ? raw : (typeof raw === 'object' && raw !== null && 'score' in raw ? Number((raw as Record<string, unknown>).score) : Number(raw) || 0);
                  return (
                  <div key={key}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-slate-600 capitalize">{key}</span>
                      <span className="text-slate-900 font-medium">{val}</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2">
                      <div className="h-2 rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500" style={{ width: `${val}%` }} />
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Gaps & Opportunities */}
          {gaps.length > 0 && (
            <div className="bg-white rounded-2xl shadow border border-slate-200 p-6">
              <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                <span className="w-2 h-2 bg-amber-400 rounded-full" /> What needs attention
              </h2>
              <div className="space-y-3">
                {gaps.map((g, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 bg-amber-50 rounded-xl border border-amber-100">
                    <span className="text-amber-500 mt-0.5 shrink-0">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
                    </span>
                    <div>
                      <p className="text-sm font-medium text-slate-900">{g.title}</p>
                      <p className="text-xs text-slate-600 mt-0.5">{g.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Wins */}
          {wins.length > 0 && (
            <div className="bg-white rounded-2xl shadow border border-slate-200 p-6">
              <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                <span className="w-2 h-2 bg-emerald-400 rounded-full" /> Discoveries
              </h2>
              <div className="space-y-2">
                {wins.map((w, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 bg-emerald-50 rounded-xl border border-emerald-100">
                    <svg className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                    <div>
                      <p className="text-sm font-medium text-slate-900">{w.title}</p>
                      <p className="text-xs text-slate-600 mt-0.5">{w.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="bg-white rounded-2xl shadow border border-slate-200 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">What&apos;s next?</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => clientId && router.push(`/dashboard/${clientId}`)}
                className="flex items-center gap-3 p-4 rounded-xl border-2 border-indigo-200 bg-indigo-50 hover:bg-indigo-100 transition-colors text-left"
              >
                <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center text-indigo-600 shrink-0">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                </div>
                <div>
                  <p className="font-medium text-slate-900 text-sm">View brand dashboard</p>
                  <p className="text-xs text-slate-500">Explore pulse, channels, and assets</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => clientId && router.push(`/dashboard/clients/new?clientId=${clientId}&step=discovery`)}
                className="flex items-center gap-3 p-4 rounded-xl border-2 border-violet-200 bg-violet-50 hover:bg-violet-100 transition-colors text-left"
              >
                <div className="w-10 h-10 bg-violet-100 rounded-lg flex items-center justify-center text-violet-600 shrink-0">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
                </div>
                <div>
                  <p className="font-medium text-slate-900 text-sm">Start 90-day discovery</p>
                  <p className="text-xs text-slate-500">Build a strategy with AI (1 credit)</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-indigo-50 p-4 md:p-8">
      <div className="max-w-2xl mx-auto">
        {/* Step indicator */}
        <div className="flex items-center justify-center gap-3 mb-8">
          {[
            { key: 'profile', label: 'Business Profile' },
            { key: 'presence', label: 'Digital Presence' },
          ].map((s, idx) => (
            <div key={s.key} className="flex items-center gap-2">
              {idx > 0 && <div className="w-8 h-px bg-slate-300" />}
              <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                step === s.key ? 'bg-indigo-100 text-indigo-700 border border-indigo-200' :
                (step === 'presence' && s.key === 'profile') ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' :
                'bg-slate-100 text-slate-400 border border-slate-200'
              }`}>
                {(step === 'presence' && s.key === 'profile') ? (
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                ) : (
                  <span className="w-4 h-4 rounded-full bg-current opacity-30 flex items-center justify-center text-white text-[10px] font-bold">{idx + 1}</span>
                )}
                {s.label}
              </div>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-8">
          {error && (
            <div className="mb-6 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl">
              {error}
            </div>
          )}

          {step === 'profile' && (
            <>
              {!emailVerified && (
                <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
                  Your account email is not verified yet. Verify it before you can add website and social links. Refresh after verifying, or contact support.
                </div>
              )}
              <div className="mb-6">
                <h1 className="text-2xl font-bold text-slate-900">Add a new brand</h1>
                <p className="text-slate-500 mt-1 text-sm">Tell us about the business. We&apos;ll investigate their online presence next.</p>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Business name *</label>
                  <input type="text" value={profile.businessName} onChange={(e) => setProfile((p) => ({ ...p, businessName: e.target.value }))}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" placeholder="e.g. FutureGlob" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Industry *</label>
                  <IndustryMultiSelect value={profile.industry} onChange={(v) => setProfile((p) => ({ ...p, industry: v }))} placeholder="Select industries..." required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
                  <textarea value={profile.businessDescription} onChange={(e) => setProfile((p) => ({ ...p, businessDescription: e.target.value }))} rows={3}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" placeholder="What does this business do?" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Location</label>
                    <input type="text" value={profile.businessLocation} onChange={(e) => setProfile((p) => ({ ...p, businessLocation: e.target.value }))}
                      className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" placeholder="Mumbai, India" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Legal entity name</label>
                    <input type="text" value={profile.legalName} onChange={(e) => setProfile((p) => ({ ...p, legalName: e.target.value }))}
                      className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" placeholder="FutureGlob Pvt Ltd" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Contact name</label>
                    <input type="text" value={profile.contactName} onChange={(e) => setProfile((p) => ({ ...p, contactName: e.target.value }))}
                      className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" placeholder="John Doe" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Business contact email *</label>
                    <input type="email" value={profile.contactEmail} onChange={(e) => setProfile((p) => ({ ...p, contactEmail: e.target.value }))}
                      className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" placeholder="hello@example.com" required />
                    <p className="text-xs text-slate-500 mt-1">Required to continue to website &amp; social setup. Use a monitored inbox for this brand.</p>
                  </div>
                </div>
              </div>
              <div className="mt-8 flex justify-between">
                <button type="button" onClick={() => router.push('/dashboard/clients')} className="text-sm text-slate-500 hover:text-slate-700">Cancel</button>
                <button type="button" onClick={() => {
                  if (!profile.businessName.trim() || profile.industry.length === 0) { setError('Business name and industry are required'); return; }
                  if (!profile.contactEmail?.trim()) { setError('Business contact email is required before Digital Presence.'); return; }
                  if (!emailRegex.test(profile.contactEmail.trim())) { setError('Enter a valid business contact email.'); return; }
                  if (!emailVerified) { setError('Your account email must be verified before adding website and social links.'); return; }
                  setError('');
                  setStep('presence');
                }}
                  className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 transition-colors shadow-sm">
                  Next: Digital Presence
                </button>
              </div>
            </>
          )}

          {step === 'presence' && (
            <>
              <div className="mb-6">
                <h1 className="text-2xl font-bold text-slate-900">Digital presence</h1>
                <p className="text-slate-500 mt-1 text-sm">Add a website URL and social handles. We crawl the site and prefill handles when we find public profile links — you can edit before scanning.</p>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Website URL</label>
                  <input type="url" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" placeholder="https://example.com" />
                  {fetchingSocial && <p className="text-xs text-indigo-600 mt-1">Looking for social links on your site…</p>}
                  {socialFetchNote && !fetchingSocial && <p className="text-xs text-slate-600 mt-1">{socialFetchNote}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-3">Social handles</label>
                  <div className="space-y-3">
                    {SOCIAL_PLATFORMS.map((p) => (
                      <div key={p.id} className="flex items-center gap-3">
                        <span className="text-sm font-medium text-slate-600 w-24 shrink-0">{p.label}</span>
                        <input type="text" value={handles[p.id] || ''} onChange={(e) => updateHandle(p.id, e.target.value)}
                          className="flex-1 px-4 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" placeholder={p.placeholder} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="mt-8 flex justify-between">
                <button type="button" onClick={() => setStep('profile')} className="text-sm text-slate-500 hover:text-slate-700">Back</button>
                <div className="flex gap-3">
                  <button type="button" onClick={handleCreateClient} disabled={loading}
                    className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors shadow-sm">
                    {loading ? 'Creating...' : 'Create & scan'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function NewClientPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-slate-50"><p className="text-slate-500">Loading...</p></div>}>
      <OnboardingWizardContent />
    </Suspense>
  );
}
