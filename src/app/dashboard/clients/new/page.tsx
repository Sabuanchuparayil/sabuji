'use client';

import Link from 'next/link';
import { useState, Suspense, useEffect, useCallback, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthSessionCapabilities } from '@/hooks/use-auth-session-capabilities';
import { IndustryMultiSelect } from '@/components/ui/IndustryMultiSelect';
import { messageFromApi } from '@/lib/errors';
import { looksLikeWebsiteInput, hasSocialInputFromHandles } from '@/lib/pulse-gate';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { useFeatures } from '@/app/dashboard/FeaturesProvider';
import { OnboardingProgress } from '@/components/onboarding/OnboardingWizard';
import { pushRecentBrand } from '@/components/navigation/BrandSwitcher';
import { useQueryClient } from '@tanstack/react-query';
import { notify } from '@/lib/notify';
import { queryKeys } from '@/lib/query-client';
import { requestCreditTopUp } from '@/lib/billing/credit-topup-events';
import DiscoveryChat from '@/components/discovery/DiscoveryChat';

type WizardStep = 'profile' | 'presence' | 'scanning' | 'complete';

/** Pulse API payload used for the scanning / complete UI */
interface PulseReportData {
  presenceScore?: number;
  presenceBreakdown?: Record<string, unknown>;
  insights?: Array<{ insightType: string; title: string; description: string; platform: string }>;
}

const SOCIAL_PLATFORMS = [
  { id: 'instagram', label: 'Instagram', placeholder: '@yourhandle', prefix: 'https://instagram.com/', icon: 'M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z' },
  { id: 'facebook', label: 'Facebook', placeholder: 'facebook.com/yourpage', prefix: 'https://facebook.com/', icon: 'M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z' },
  { id: 'linkedin', label: 'LinkedIn', placeholder: 'linkedin.com/company/you', prefix: 'https://linkedin.com/company/', icon: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z' },
  { id: 'twitter', label: 'Twitter / X', placeholder: '@yourhandle', prefix: 'https://x.com/', icon: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z' },
  { id: 'tiktok', label: 'TikTok', placeholder: '@yourhandle', prefix: 'https://tiktok.com/@', icon: 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z' },
  { id: 'youtube', label: 'YouTube', placeholder: '@yourchannel', prefix: 'https://youtube.com/@', icon: 'M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z' },
];

function formatFollowers(count: number | null | undefined): string {
  if (count == null || count <= 0) return '';
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return count.toLocaleString();
}

function OnboardingWizardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const apiFetch = useDashboardFetch();
  const queryClient = useQueryClient();
  const { maxClients, loaded: featuresLoaded } = useFeatures();
  const existingClientId = searchParams.get('clientId');

  const [step, setStep] = useState<WizardStep>(existingClientId ? 'scanning' : 'profile');
  const [clientId, setClientId] = useState<string | null>(existingClientId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [brandCount, setBrandCount] = useState<number | null>(null);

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
  const [autoDetectedPlatforms, setAutoDetectedPlatforms] = useState<Set<string>>(new Set());
  const [followerCounts, setFollowerCounts] = useState<Record<string, number | null>>({});

  const [pulseData, setPulseData] = useState<PulseReportData | null>(null);
  const [pulseSkippedReason, setPulseSkippedReason] = useState<string | null>(null);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanStage, setScanStage] = useState('Preparing...');
  const [fetchingSocial, setFetchingSocial] = useState(false);
  const [socialFetchNote, setSocialFetchNote] = useState<string | null>(null);
  const [discoveryComplete, setDiscoveryComplete] = useState(false);
  const lastDiscoveryKey = useRef('');

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const brandLimitReached =
    featuresLoaded && maxClients != null && maxClients > 0 && brandCount != null && brandCount >= maxClients;
  const brandLimitMessage =
    maxClients != null
      ? `Brand limit reached (${maxClients} per plan). Upgrade your plan to add more brands.`
      : 'Brand limit reached. Upgrade your plan to add more brands.';

  useEffect(() => {
    if (existingClientId) return;
    let alive = true;
    void apiFetch('/api/clients')
      .then((r) => (r.ok ? r.json() : []))
      .then((data: unknown) => {
        if (!alive) return;
        const list = Array.isArray(data)
          ? data
          : data && typeof data === 'object' && Array.isArray((data as { clients?: unknown[] }).clients)
            ? (data as { clients: unknown[] }).clients
            : [];
        setBrandCount(list.length);
      })
      .catch(() => {
        if (alive) setBrandCount(null);
      });
    return () => {
      alive = false;
    };
  }, [apiFetch, existingClientId]);

  const updateHandle = (platform: string, value: string) => {
    setHandles((prev) => ({ ...prev, [platform]: value }));
    if (autoDetectedPlatforms.has(platform) && value !== handles[platform]) {
      setAutoDetectedPlatforms((prev) => {
        const next = new Set(prev);
        next.delete(platform);
        return next;
      });
    }
  };

  // Auto-discovery: trigger from step 1 as soon as website URL is entered
  useEffect(() => {
    const url = websiteUrl.trim();
    if (url.length < 8) {
      lastDiscoveryKey.current = '';
      return;
    }
    const businessName = profile.businessName.trim();
    const discoveryKey = `${url}|${businessName}`;
    const t = setTimeout(async () => {
      if (lastDiscoveryKey.current === discoveryKey) return;
      lastDiscoveryKey.current = discoveryKey;
      setFetchingSocial(true);
      setSocialFetchNote(null);
      setDiscoveryComplete(false);
      try {
        const res = await apiFetch('/api/clients/preview-website', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url,
            businessName: businessName || undefined,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setSocialFetchNote(typeof data.error === 'string' ? data.error : 'Could not read social links from this URL.');
          return;
        }
        const byPlatform = data.byPlatform as Record<string, string> | undefined;
        const fc = data.followerCounts as Record<string, number | null> | undefined;
        const source = data.source as string | undefined;
        if (fc) setFollowerCounts(fc);
        if (byPlatform && typeof byPlatform === 'object' && Object.keys(byPlatform).length > 0) {
          const detected = new Set<string>();
          setHandles((prev) => {
            const next = { ...prev };
            let n = 0;
            for (const [plat, handle] of Object.entries(byPlatform)) {
              if (handle && !next[plat]?.trim()) {
                next[plat] = handle.startsWith('@') ? handle : handle;
                n += 1;
                detected.add(plat);
              }
            }
            if (n > 0) {
              setSocialFetchNote(
                source === 'search'
                  ? `Found ${n} social profile${n !== 1 ? 's' : ''} via web search.`
                  : `Found ${n} social profile${n !== 1 ? 's' : ''} from your website.`
              );
            }
            return next;
          });
          setAutoDetectedPlatforms(detected);
          setDiscoveryComplete(true);
        } else {
          setSocialFetchNote(
            'No social profiles found automatically. This site may load social links dynamically — add handles manually below.'
          );
          setDiscoveryComplete(true);
        }
      } catch {
        setSocialFetchNote('Could not auto-fetch social handles.');
      } finally {
        setFetchingSocial(false);
      }
    }, 1200);
    return () => clearTimeout(t);
  }, [websiteUrl, profile.businessName, apiFetch]);

  const hasPulseInput =
    looksLikeWebsiteInput(websiteUrl) ||
    hasSocialInputFromHandles(
      Object.values(handles)
        .filter((v) => v.trim())
        .map((handle) => ({ handle: handle.trim(), profileUrl: null })),
    );

  const handleCreateClient = async () => {
    if (brandLimitReached) { setError(brandLimitMessage); return; }
    if (!profile.businessName.trim()) { setError('Business name is required'); return; }
    const contactEmail = profile.contactEmail.trim();
    if (contactEmail && !emailRegex.test(contactEmail)) {
      setError('Enter a valid business contact email.');
      return;
    }
    setLoading(true);
    setError('');

    const socialHandles = Object.entries(handles)
      .filter(([, v]) => v.trim())
      .map(([platform, handle]) => ({ platform, handle: handle.trim(), profileUrl: '' }));

    const canPulse =
      looksLikeWebsiteInput(websiteUrl) ||
      hasSocialInputFromHandles(socialHandles.map((h) => ({ handle: h.handle, profileUrl: h.profileUrl || null })));
    if (!canPulse) {
      setLoading(false);
      setError('Add a website or at least one social handle.');
      return;
    }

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
          contactEmail: contactEmail || undefined,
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
      setPulseSkippedReason(null);
      pushRecentBrand(client.id);
      void queryClient.invalidateQueries({ queryKey: ['clients-list'] });
      const newClientId: string = client.id;
      void apiFetch(`/api/clients/${newClientId}/pulse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
        .then(async (pulseRes) => {
          if (pulseRes.ok) {
            notify.success('Pulse is ready. Open the Pulse tab to see your presence score.');
            return;
          }
          const d = (await pulseRes.json().catch(() => ({}))) as { error?: string };
          if (pulseRes.status === 402) requestCreditTopUp();
          notify.error(`Pulse did not finish: ${messageFromApi(pulseRes.status, d.error)} You can run it again from the Pulse tab.`);
        })
        .catch(() => {
          notify.error('Pulse did not finish. You can run it again from the Pulse tab.');
        })
        .finally(() => {
          void queryClient.invalidateQueries({ queryKey: queryKeys.client(newClientId) });
        });
      router.push(`/dashboard/${newClientId}/studio?pulse=running`);
      return;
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
        const data = (await res.json()) as PulseReportData;
        setPulseData(data);
        setPulseSkippedReason(null);
        setScanProgress(100);
        setScanStage('Complete');
        await new Promise((r) => setTimeout(r, 300));
        setStep('complete');
      } else {
        const d = await res.json().catch(() => ({}));
        if (res.status === 400 && d?.code === 'PULSE_PREREQUISITES') {
          setPulseSkippedReason(typeof d.error === 'string' ? d.error : 'Pulse could not run yet.');
        }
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

  const discoveryClientId = searchParams.get('step') === 'discovery' ? (clientId || existingClientId) : null;
  if (discoveryClientId) {
    const skipDiscovery = async () => {
      try {
        await apiFetch(`/api/clients/${discoveryClientId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ onboardingStatus: 'discovery_skipped' }),
        });
      } catch {
        /* still navigate */
      }
      router.push(`/dashboard/${discoveryClientId}`);
    };
    return (
      <div className="min-h-screen flex flex-col bg-gray-100 dark:bg-slate-950">
        <div className="flex-1 flex flex-col max-w-4xl mx-auto w-full bg-white dark:bg-slate-900 shadow-lg rounded-t-lg overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/80">
            <p className="text-sm text-slate-700 dark:text-slate-200">
              <span className="font-semibold text-slate-900 dark:text-slate-100">Discovery</span>
              <span className="text-slate-500 dark:text-slate-400"> — optional; skip anytime and continue from your brand dashboard.</span>
            </p>
            <button
              type="button"
              onClick={() => void skipDiscovery()}
              className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 rounded-lg border border-slate-200 dark:border-slate-600 transition-colors"
            >
              Skip for now — I&apos;ll do this later
            </button>
          </div>
          <DiscoveryChat clientId={discoveryClientId} onComplete={() => router.push(`/dashboard/${discoveryClientId}?section=strategy&generate=1`)} />
        </div>
      </div>
    );
  }

  if (step === 'scanning') {
    const scanSteps = [
      { label: 'Website crawl', done: scanProgress >= 30, icon: 'M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9' },
      { label: 'Social profile scan', done: scanProgress >= 60, icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
      { label: 'Brand asset extraction', done: scanProgress >= 80, icon: 'M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z' },
      { label: 'Presence score computation', done: scanProgress >= 100, icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
    ];
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-white to-indigo-50 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950 p-4">
        <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-xl shadow-indigo-500/8 border border-slate-200/80 dark:border-slate-700 overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500" aria-hidden />
          <div className="p-8 sm:p-10 text-center">
          <div className="relative w-32 h-32 mx-auto mb-8">
            <svg className="absolute inset-0 w-32 h-32 -rotate-90" viewBox="0 0 100 100">
              <defs>
                <linearGradient id="scan-prog-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#6366f1" />
                  <stop offset="100%" stopColor="#a855f7" />
                </linearGradient>
              </defs>
              <circle cx="50" cy="50" r="44" fill="none" stroke="#f1f5f9" strokeWidth="5" />
              <circle cx="50" cy="50" r="44" fill="none" stroke="url(#scan-prog-grad)" strokeWidth="5" strokeLinecap="round"
                strokeDasharray={`${scanProgress * 2.76} 276`} style={{ transition: 'stroke-dasharray 0.6s ease' }} />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-extrabold bg-gradient-to-br from-indigo-600 to-violet-600 bg-clip-text text-transparent tabular-nums">{scanProgress}%</span>
            </div>
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-1.5">Investigating your brand</h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm mb-6">{scanStage}</p>
          <div className="space-y-3 text-sm text-left max-w-xs mx-auto">
            {scanSteps.map((s) => {
              const isActive = !s.done && scanSteps.findIndex((x) => !x.done) === scanSteps.indexOf(s);
              return (
                <div key={s.label} className={`flex items-center gap-3 transition-all duration-300 ${s.done ? 'opacity-100' : isActive ? 'opacity-100' : 'opacity-40'}`}>
                  <div className={`flex h-7 w-7 items-center justify-center rounded-lg shrink-0 transition-colors ${s.done ? 'bg-emerald-50 text-emerald-500 ring-1 ring-emerald-100' : isActive ? 'bg-indigo-50 text-indigo-500 ring-1 ring-indigo-100' : 'bg-slate-50 text-slate-300 ring-1 ring-slate-100'}`}>
                    {s.done ? (
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                    ) : (
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d={s.icon} /></svg>
                    )}
                  </div>
                  <span className={`${s.done ? 'text-slate-700 font-medium' : isActive ? 'text-indigo-700 font-medium' : 'text-slate-400'}`}>{s.label}</span>
                </div>
              );
            })}
          </div>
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

    let scoreLabel = 'Critical';
    if (score >= 90) { scoreLabel = 'Excellent'; }
    else if (score >= 70) { scoreLabel = 'Strong'; }
    else if (score >= 50) { scoreLabel = 'Needs work'; }

    const scoreGradFrom = score >= 90 ? '#10b981' : score >= 70 ? '#6366f1' : score >= 50 ? '#f59e0b' : '#f43f5e';
    const scoreGradTo = score >= 90 ? '#14b8a6' : score >= 70 ? '#8b5cf6' : score >= 50 ? '#f97316' : '#fb923c';

    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/80 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950 p-4 md:p-8">
        <div className="max-w-3xl mx-auto space-y-6">
          {pulseSkippedReason && (
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 text-amber-950 rounded-2xl p-4 text-sm">
              <svg className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
              <span>{pulseSkippedReason}</span>
            </div>
          )}
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl shadow-indigo-500/8 border border-slate-200/80 dark:border-slate-700 overflow-hidden">
            <div className="h-1.5 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500" aria-hidden />
            <div className="p-8 sm:p-10">
            <div className="text-center mb-10">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-[10px] font-bold uppercase tracking-[0.15em] text-indigo-600 mb-3">
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                {pulseData ? 'Pulse check complete' : 'Brand created'}
              </span>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2">{pulseData ? 'Pulse Report' : 'Brand created'}</h1>
              <p className="text-slate-500 dark:text-slate-400 text-sm max-w-md mx-auto">{pulseData ? 'Your brand\'s digital health at a glance' : 'Add a website or social profile anytime, then run Pulse from the brand dashboard.'}</p>
            </div>
            {pulseData ? (
            <div className="flex flex-col md:flex-row items-center gap-10">
              <div className="relative w-40 h-40 shrink-0">
                <svg className="w-40 h-40 -rotate-90" viewBox="0 0 100 100">
                  <defs>
                    <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor={scoreGradFrom} />
                      <stop offset="100%" stopColor={scoreGradTo} />
                    </linearGradient>
                    <filter id="score-glow"><feGaussianBlur stdDeviation="2.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
                  </defs>
                  <circle cx="50" cy="50" r="44" fill="none" stroke="#f1f5f9" strokeWidth="5" />
                  <circle cx="50" cy="50" r="44" fill="none" strokeWidth="5" strokeLinecap="round"
                    stroke="url(#scoreGrad)" strokeDasharray={`${score * 2.76} 276`} filter="url(#score-glow)"
                    style={{ transition: 'stroke-dasharray 1s ease' }} />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-4xl font-extrabold tabular-nums" style={{ color: scoreGradFrom }}>{score}</span>
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 mt-0.5">/ 100</span>
                </div>
              </div>
              <div className="flex-1 w-full space-y-4">
                <div className="flex items-center gap-2 mb-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: scoreGradFrom }} />
                  <p className="text-base font-semibold" style={{ color: scoreGradFrom }}>{scoreLabel}</p>
                </div>
                {Object.entries(breakdown).map(([key, raw]) => {
                  const val = typeof raw === 'number' ? raw : (typeof raw === 'object' && raw !== null && 'score' in raw ? Number((raw as Record<string, unknown>).score) : Number(raw) || 0);
                  const barGrad = val >= 70 ? 'from-emerald-400 to-emerald-500' : val >= 50 ? 'from-amber-400 to-amber-500' : 'from-rose-400 to-rose-500';
                  return (
                  <div key={key}>
                    <div className="flex justify-between text-sm mb-1.5">
                      <span className="text-slate-600 capitalize font-medium">{key.replace(/([A-Z])/g, ' $1').trim()}</span>
                      <span className="tabular-nums font-bold" style={{ color: val >= 70 ? '#10b981' : val >= 50 ? '#f59e0b' : '#f43f5e' }}>{val}</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div className={`h-2 rounded-full bg-gradient-to-r ${barGrad}`} style={{ width: `${val}%`, transition: 'width 0.8s ease' }} />
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
            ) : (
              <div className="text-center py-8">
                <div className="w-16 h-16 bg-gradient-to-br from-indigo-50 to-violet-50 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-indigo-100/80">
                  <svg className="w-8 h-8 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" /></svg>
                </div>
                <p className="text-sm text-slate-600">When you have a public website URL or social handle on file, Pulse can crawl and score your digital presence.</p>
              </div>
            )}
            </div>
          </div>

          {pulseData && gaps.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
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

          {pulseData && wins.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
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

          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-md shadow-slate-200/60 dark:shadow-none border border-slate-200/80 dark:border-slate-700 overflow-hidden">
            <div className="p-6 sm:p-8">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-5">What&apos;s next?</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
              Social handles were saved for scanning. To publish posts, connect your accounts with OAuth in Channels.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => clientId && router.push(`/dashboard/${clientId}/channels`)}
                className="group flex items-center gap-4 p-5 rounded-2xl border border-emerald-200 bg-gradient-to-br from-white to-emerald-50/50 hover:border-emerald-300 hover:shadow-md transition-all text-left sm:col-span-2"
              >
                <div className="w-11 h-11 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-xl flex items-center justify-center text-white shrink-0 shadow-md group-hover:scale-105 transition-transform">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
                </div>
                <div>
                  <p className="font-semibold text-slate-900 text-sm">Connect accounts to publish</p>
                  <p className="text-xs text-slate-500 mt-0.5">Link Facebook, Instagram, and other channels — required before scheduling posts</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => clientId && router.push(`/dashboard/${clientId}`)}
                className="group flex items-center gap-4 p-5 rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-indigo-50/50 hover:border-indigo-300 hover:shadow-md hover:shadow-indigo-500/10 transition-all text-left"
              >
                <div className="w-11 h-11 bg-gradient-to-br from-indigo-500 to-violet-500 rounded-xl flex items-center justify-center text-white shrink-0 shadow-md shadow-indigo-500/25 group-hover:scale-105 transition-transform">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                </div>
                <div>
                  <p className="font-semibold text-slate-900 text-sm">View brand dashboard</p>
                  <p className="text-xs text-slate-500 mt-0.5">Explore pulse, channels, and assets</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => clientId && router.push(`/dashboard/clients/new?clientId=${clientId}&step=discovery`)}
                className="group flex items-center gap-4 p-5 rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-violet-50/50 hover:border-violet-300 hover:shadow-md hover:shadow-violet-500/10 transition-all text-left"
              >
                <div className="w-11 h-11 bg-gradient-to-br from-violet-500 to-fuchsia-500 rounded-xl flex items-center justify-center text-white shrink-0 shadow-md shadow-violet-500/25 group-hover:scale-105 transition-transform">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
                </div>
                <div>
                  <p className="font-semibold text-slate-900 text-sm">Start 90-day discovery</p>
                  <p className="text-xs text-slate-500 mt-0.5">Build a strategy with AI (1 credit)</p>
                </div>
              </button>
            </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const detectedCount = autoDetectedPlatforms.size;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-indigo-50 dark:from-slate-950 dark:to-indigo-950 p-4 md:p-8">
      <div className="max-w-2xl mx-auto">
        <OnboardingProgress
          labels={['Business Profile', 'Confirm & Scan']}
          activeIndex={step === 'profile' ? 0 : 1}
          mode="full"
        />

        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-8">
          {brandLimitReached && (
            <div className="mb-6 p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-100 text-sm rounded-xl">
              {brandLimitMessage}{' '}
              <Link href="/dashboard/usage" className="font-semibold underline hover:no-underline">
                Upgrade plan
              </Link>
            </div>
          )}
          {error && (
            <div className="mb-6 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm rounded-xl">
              {error}
            </div>
          )}

          {step === 'profile' && (
            <>
              <div className="mb-6">
                <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Add a new brand</h1>
                <p className="text-slate-600 dark:text-slate-300 mt-1 text-sm">Tell us about the business and add their website. We&apos;ll automatically discover social profiles before you even get to the next step.</p>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">Business name *</label>
                  <input type="text" value={profile.businessName} onChange={(e) => setProfile((p) => ({ ...p, businessName: e.target.value }))}
                    className="w-full px-4 py-2.5 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" placeholder="e.g. Acme Brand" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">Industry</label>
                  <IndustryMultiSelect value={profile.industry} onChange={(v) => setProfile((p) => ({ ...p, industry: v }))} placeholder="Select industries..." />
                </div>

                {/* Website URL — moved to step 1 for early social discovery */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">Website URL</label>
                  <p className="text-xs text-slate-500 mb-1.5">Add a website here, or one social handle on the next step. Pulse starts after the brand is created.</p>
                  <div className="relative">
                    <input type="url" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)}
                      className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent pr-10" placeholder="https://yourwebsite.com" />
                    {fetchingSocial && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        <div className="w-5 h-5 border-2 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
                      </div>
                    )}
                  </div>
                  {fetchingSocial && <p className="text-xs text-indigo-600 mt-1 flex items-center gap-1">Scanning website for social profiles...</p>}
                  {discoveryComplete && detectedCount > 0 && !fetchingSocial && (
                    <div className="mt-2 p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl">
                      <p className="text-xs font-medium text-emerald-800 flex items-center gap-1.5">
                        <svg className="w-3.5 h-3.5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                        Found {detectedCount} social profile{detectedCount !== 1 ? 's' : ''} from your website
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {Array.from(autoDetectedPlatforms).map((plat) => {
                          const p = SOCIAL_PLATFORMS.find((sp) => sp.id === plat);
                          const fc = followerCounts[plat];
                          return (
                            <span key={plat} className="inline-flex items-center gap-1 px-2 py-0.5 bg-white dark:bg-slate-950 border border-emerald-200 dark:border-emerald-800 rounded-full text-xs text-slate-700 dark:text-slate-200">
                              <span className="font-medium">{p?.label ?? plat}</span>
                              {fc != null && fc > 0 && <span className="text-emerald-600 font-semibold">{formatFollowers(fc)}</span>}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  {socialFetchNote && !fetchingSocial && !discoveryComplete && <p className="text-xs text-slate-500 mt-1">{socialFetchNote}</p>}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">Description</label>
                  <textarea value={profile.businessDescription} onChange={(e) => setProfile((p) => ({ ...p, businessDescription: e.target.value }))} rows={3}
                    className="w-full px-4 py-2.5 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" placeholder="What does this business do?" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">Location</label>
                    <input type="text" value={profile.businessLocation} onChange={(e) => setProfile((p) => ({ ...p, businessLocation: e.target.value }))}
                      className="w-full px-4 py-2.5 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" placeholder="Mumbai, India" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">Legal entity name</label>
                    <input type="text" value={profile.legalName} onChange={(e) => setProfile((p) => ({ ...p, legalName: e.target.value }))}
                      className="w-full px-4 py-2.5 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" placeholder="e.g. Growth Studio" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">Contact name</label>
                    <input type="text" value={profile.contactName} onChange={(e) => setProfile((p) => ({ ...p, contactName: e.target.value }))}
                      className="w-full px-4 py-2.5 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" placeholder="John Doe" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">Business contact email</label>
                    <input type="email" value={profile.contactEmail} onChange={(e) => setProfile((p) => ({ ...p, contactEmail: e.target.value }))}
                      className="w-full px-4 py-2.5 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent" placeholder="hello@yourcompany.com" />
                    <p className="text-xs text-slate-500 mt-1">Optional. If you add one, it must be a valid address.</p>
                  </div>
                </div>
              </div>
              <div className="mt-8 flex justify-between">
                <button type="button" onClick={() => router.push('/dashboard/clients')} className="text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-200">Cancel</button>
                <button type="button" onClick={() => {
                  if (brandLimitReached) { setError(brandLimitMessage); return; }
                  if (!profile.businessName.trim()) { setError('Business name is required'); return; }
                  const email = profile.contactEmail.trim();
                  if (email && !emailRegex.test(email)) { setError('Enter a valid business contact email.'); return; }
                  setError('');
                  setStep('presence');
                }}
                  disabled={brandLimitReached}
                  className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm">
                  Next: Confirm Social Profiles
                </button>
              </div>
            </>
          )}

          {step === 'presence' && (
            <>
              <div className="mb-6">
                <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Confirm social profiles</h1>
                <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">Review auto-detected handles and add any missing ones. Edit as needed before scanning.</p>
              </div>

              {/* Discovery summary card */}
              {detectedCount > 0 && (
                <div className="mb-6 p-4 bg-gradient-to-r from-emerald-50 to-teal-50 rounded-xl border border-emerald-200">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center shrink-0">
                      <svg className="w-5 h-5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-emerald-900">We found your social presence!</p>
                      <p className="text-xs text-emerald-700 mt-0.5">{detectedCount} social profile{detectedCount !== 1 ? 's' : ''} auto-detected from <span className="font-medium">{websiteUrl}</span>. Review below and adjust if needed.</p>
                      <div className="flex flex-wrap gap-2 mt-2">
                        {Array.from(autoDetectedPlatforms).map((plat) => {
                          const p = SOCIAL_PLATFORMS.find((sp) => sp.id === plat);
                          const fc = followerCounts[plat];
                          return (
                            <div key={plat} className="flex items-center gap-1.5 px-2.5 py-1 bg-white dark:bg-slate-950 border border-emerald-200 dark:border-emerald-800 rounded-lg shadow-sm">
                              <svg className="w-4 h-4 text-slate-600 dark:text-slate-300" viewBox="0 0 24 24" fill="currentColor"><path d={p?.icon ?? ''} /></svg>
                              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{p?.label}</span>
                              <span className="text-xs text-slate-500 dark:text-slate-400">@{handles[plat]}</span>
                              {fc != null && fc > 0 && (
                                <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">{formatFollowers(fc)}</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-3">Social handles</label>
                  <div className="space-y-3">
                    {SOCIAL_PLATFORMS.map((p) => {
                      const isDetected = autoDetectedPlatforms.has(p.id);
                      const fc = followerCounts[p.id];
                      return (
                        <div key={p.id} className={`flex items-center gap-3 p-2.5 rounded-xl transition-colors ${isDetected ? 'bg-emerald-50 border border-emerald-100' : ''}`}>
                          <div className="flex items-center gap-2 w-28 shrink-0">
                            <svg className="w-4 h-4 text-slate-600" viewBox="0 0 24 24" fill="currentColor"><path d={p.icon} /></svg>
                            <span className="text-sm font-medium text-slate-600">{p.label}</span>
                          </div>
                          <div className="flex-1 relative">
                            <input type="text" value={handles[p.id] || ''} onChange={(e) => updateHandle(p.id, e.target.value)}
                              className={`w-full px-4 py-2 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-slate-900 dark:text-slate-100 ${isDetected ? 'border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-950' : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950'}`} placeholder={p.placeholder} />
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 min-w-[80px] justify-end">
                            {isDetected && (
                              <span className="text-[10px] font-medium text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded-full whitespace-nowrap">Auto-detected</span>
                            )}
                            {fc != null && fc > 0 && (
                              <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded-full whitespace-nowrap">{formatFollowers(fc)} followers</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
              {!hasPulseInput && (
                <p className="mt-6 text-sm text-amber-800 dark:text-amber-200">
                  Add at least one social handle above, or go back and add a website. Pulse needs one of them to scan.
                </p>
              )}
              <div className="mt-8 flex justify-between">
                <button type="button" onClick={() => setStep('profile')} className="text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-200">Back</button>
                <div className="flex gap-3">
                  <button type="button" onClick={handleCreateClient} disabled={loading || !hasPulseInput}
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
  const { canCreate, isLoading } = useAuthSessionCapabilities();
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950"><p className="text-slate-500 dark:text-slate-400">Loading...</p></div>}>
      {isLoading ? (
        <div className="min-h-[50vh] flex items-center justify-center bg-slate-50 dark:bg-slate-950">
          <p className="text-slate-500 dark:text-slate-400 text-sm">Checking access…</p>
        </div>
      ) : !canCreate ? (
        <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center gap-4">
          <p className="text-slate-900 dark:text-slate-100 text-lg font-medium">You don’t have permission to create brands.</p>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md">
            Ask your agency admin for the <strong>clients.create</strong> permission or use Team Hub if you manage roles.
          </p>
          <Link href="/dashboard" className="text-indigo-600 hover:underline text-sm font-medium">
            Back to dashboard
          </Link>
        </div>
      ) : (
        <OnboardingWizardContent />
      )}
    </Suspense>
  );
}
