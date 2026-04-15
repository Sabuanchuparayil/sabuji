'use client';

import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { validatePassword, PASSWORD_REQUIREMENTS_SUMMARY } from '@/lib/passwordValidation';
import { PasswordInput } from '@/components/ui/PasswordInput';

interface OnboardInfo {
  agencyName: string;
  agencyLogo: string | null;
  label: string | null;
}

type OnboardDraft = {
  step: number;
  name: string;
  email: string;
  password: string;
  businessName: string;
  industry: string;
  websiteUrl: string;
  businessDescription: string;
  socialHandles: string;
  goals: string;
};

const STEP_LABELS = ['Account & basics', 'Social & audience', 'Review'];

export default function OnboardPage() {
  const params = useParams();
  const token = params.token as string;

  const [info, setInfo] = useState<OnboardInfo | null>(null);
  const [error, setError] = useState('');
  const [pageError, setPageError] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [industry, setIndustry] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [businessDescription, setBusinessDescription] = useState('');
  const [socialHandles, setSocialHandles] = useState('');
  const [goals, setGoals] = useState('');

  const storageKey = token ? `onboard-${token}` : '';

  useEffect(() => {
    if (!token) {
      setPageError('Invalid onboarding link.');
      setLoading(false);
      return;
    }
    fetch(`/api/public/onboarding/verify/${encodeURIComponent(token)}`)
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setPageError(typeof data.error === 'string' ? data.error : 'This onboarding link is not valid.');
          return;
        }
        const data = await res.json();
        setInfo({ agencyName: data.agencyName, agencyLogo: data.agencyLogo, label: data.label });
      })
      .catch(() => setPageError('Network error. Please try again.'))
      .finally(() => setLoading(false));
  }, [token]);

  useEffect(() => {
    if (!storageKey || typeof window === 'undefined' || pageError) return;
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (!raw) return;
      const d = JSON.parse(raw) as Partial<OnboardDraft>;
      if (typeof d.step === 'number' && d.step >= 0 && d.step <= 2) setStep(d.step);
      if (typeof d.name === 'string') setName(d.name);
      if (typeof d.email === 'string') setEmail(d.email);
      if (typeof d.businessName === 'string') setBusinessName(d.businessName);
      if (typeof d.industry === 'string') setIndustry(d.industry);
      if (typeof d.websiteUrl === 'string') setWebsiteUrl(d.websiteUrl);
      if (typeof d.businessDescription === 'string') setBusinessDescription(d.businessDescription);
      if (typeof d.socialHandles === 'string') setSocialHandles(d.socialHandles);
      if (typeof d.goals === 'string') setGoals(d.goals);
    } catch {
      /* ignore corrupt draft */
    }
  }, [storageKey, pageError]);

  useEffect(() => {
    if (!storageKey || typeof window === 'undefined') return;
    const draft: Omit<OnboardDraft, 'password'> = {
      step,
      name,
      email,
      businessName,
      industry,
      websiteUrl,
      businessDescription,
      socialHandles,
      goals,
    };
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(draft));
    } catch {
      /* quota */
    }
  }, [storageKey, step, name, email, password, businessName, industry, websiteUrl, businessDescription, socialHandles, goals]);

  const buildDescriptionPayload = (): string | undefined => {
    const parts = [businessDescription.trim(), socialHandles.trim() && `Social handles: ${socialHandles.trim()}`, goals.trim() && `Goals: ${goals.trim()}`].filter(
      Boolean,
    ) as string[];
    const merged = parts.join('\n\n');
    return merged || undefined;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const pwCheck = validatePassword(password);
    if (!pwCheck.valid) {
      setError(pwCheck.message ?? 'Invalid password');
      return;
    }
    if (!name.trim() || !email.trim() || !businessName.trim() || !industry.trim()) {
      setError('Please fill in all required fields.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/public/onboarding/complete/${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          businessName: businessName.trim(),
          industry: industry.trim(),
          websiteUrl: websiteUrl.trim() || undefined,
          businessDescription: buildDescriptionPayload(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Something went wrong. Please try again.');
        return;
      }
      try {
        sessionStorage.removeItem(storageKey);
      } catch {
        /* ignore */
      }
      setDone(true);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const goNext = () => {
    setError('');
    if (step === 0) {
      const pwCheck = validatePassword(password);
      if (!pwCheck.valid) {
        setError(pwCheck.message ?? 'Invalid password');
        return;
      }
      if (!name.trim() || !email.trim() || !businessName.trim() || !industry.trim()) {
        setError('Please fill in all required fields in this step.');
        return;
      }
    }
    setStep((s) => Math.min(2, s + 1));
  };

  const goBack = () => {
    setError('');
    setStep((s) => Math.max(0, s - 1));
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="w-8 h-8 border-2 border-indigo-600 dark:border-indigo-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (pageError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 p-4 text-center">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-8">
          <div className="mx-auto w-10 h-10 rounded-full bg-red-100 dark:bg-red-950/50 flex items-center justify-center mb-4">
            <svg className="w-5 h-5 text-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-2">Onboarding link unavailable</h1>
          <p className="text-sm text-red-600 dark:text-red-400 mb-4">{pageError}</p>
          <Link href="/" className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium text-sm">Go to homepage</Link>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 p-4 text-center">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-8">
          <div className="mx-auto w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center mb-4">
            <svg className="w-5 h-5 text-emerald-600 dark:text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
          </div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-2">Welcome aboard!</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">Your account and brand profile have been created. Sign in to get started.</p>
          <Link href="/auth/login" className="inline-block px-6 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 dark:hover:bg-indigo-500">Sign in</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
      {info?.agencyLogo && (
        <img src={info.agencyLogo} alt={info.agencyName} className="h-12 w-12 rounded-xl shadow-md object-contain mb-4" />
      )}
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-8">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-1">
          Join {info?.agencyName ?? 'our team'}
        </h1>
        {info?.label && <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">{info.label}</p>}
        <p className="text-slate-600 dark:text-slate-300 text-sm mb-4">Create your account and set up your brand profile.</p>

        <div className="flex gap-2 mb-2" aria-label="Onboarding progress">
          {STEP_LABELS.map((label, i) => (
            <span
              key={label}
              title={label}
              className={`h-2 flex-1 rounded-full transition-colors ${i === step ? 'bg-indigo-600 dark:bg-indigo-500' : i < step ? 'bg-emerald-400 dark:bg-emerald-500' : 'bg-slate-200 dark:bg-slate-700'}`}
            />
          ))}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">{STEP_LABELS[step]}</p>

        {error && <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-sm rounded-lg border border-red-200 dark:border-red-900/60">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          {step === 0 && (
            <>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Your name *</label>
                  <input type="text" value={name} onChange={(e) => setName(e.target.value)} required className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Email *</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Password *</label>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-1.5">{PASSWORD_REQUIREMENTS_SUMMARY}</p>
                <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} className="px-3 py-2 text-sm dark:bg-slate-800 dark:text-slate-100 dark:border-slate-600 dark:placeholder:text-slate-500 dark:focus:ring-indigo-400" required minLength={8} />
              </div>
              <hr className="border-slate-200 dark:border-slate-700" />
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Business name *</label>
                  <input type="text" value={businessName} onChange={(e) => setBusinessName(e.target.value)} required className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Industry *</label>
                  <input type="text" value={industry} onChange={(e) => setIndustry(e.target.value)} required placeholder="e.g. Restaurant, SaaS, Retail" className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Website URL</label>
                <input type="url" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://..." className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 text-sm" />
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Social handles</label>
                <input type="text" value={socialHandles} onChange={(e) => setSocialHandles(e.target.value)} placeholder="@brand on Instagram, TikTok, etc." className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 text-sm" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Business description</label>
                <textarea value={businessDescription} onChange={(e) => setBusinessDescription(e.target.value)} rows={3} placeholder="Brief description of your business and audience..." className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 text-sm resize-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Goals</label>
                <textarea value={goals} onChange={(e) => setGoals(e.target.value)} rows={2} placeholder="What do you want to achieve in the next 90 days?" className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 text-sm resize-none" />
              </div>
            </>
          )}

          {step === 2 && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-4 text-sm text-slate-700 dark:text-slate-300 space-y-2">
              <p><span className="font-medium text-slate-900 dark:text-slate-100">Name:</span> {name}</p>
              <p><span className="font-medium text-slate-900 dark:text-slate-100">Email:</span> {email}</p>
              <p><span className="font-medium text-slate-900 dark:text-slate-100">Business:</span> {businessName}</p>
              <p><span className="font-medium text-slate-900 dark:text-slate-100">Industry:</span> {industry}</p>
              {websiteUrl.trim() && <p><span className="font-medium text-slate-900 dark:text-slate-100">Website:</span> {websiteUrl}</p>}
              {(businessDescription.trim() || socialHandles.trim() || goals.trim()) && (
                <p className="whitespace-pre-wrap pt-2 border-t border-slate-200 dark:border-slate-600 mt-2">{buildDescriptionPayload()}</p>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-2">
            {step > 0 && (
              <button type="button" onClick={goBack} className="px-4 py-2.5 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800">
                Back
              </button>
            )}
            {step < 2 && (
              <button type="button" onClick={goNext} className="px-4 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 dark:hover:bg-indigo-500">
                Continue
              </button>
            )}
            {step === 2 && (
              <button type="submit" disabled={submitting} className="px-4 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 dark:hover:bg-indigo-500 disabled:opacity-50">
                {submitting ? 'Creating account...' : 'Create account'}
              </button>
            )}
          </div>
        </form>

        <p className="mt-4 text-center text-sm text-slate-500 dark:text-slate-400">
          Already have an account?{' '}
          <Link href="/auth/login" className="text-indigo-600 dark:text-indigo-400 hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
