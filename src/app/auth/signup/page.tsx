'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { validatePassword } from '@/lib/passwordValidation';
import Link from 'next/link';
import { useFormValidation } from '@/lib/useFormValidation';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { messageFromApi } from '@/lib/errors';
import { useAuthBranding } from '@/components/providers/AuthBrandingProvider';
import { normalizeExternalImageUrlForDisplay } from '@/lib/external-image-url';

export default function SignupPage() {
  const brand = useAuthBranding();
  const searchParams = useSearchParams();
  const logoSrc =
    normalizeExternalImageUrlForDisplay(brand.logoUrl ?? '') ||
    brand.logoUrl?.trim() ||
    '/sabuji-icon.png';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'business' | 'agency'>('business');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [gdprConsent, setGdprConsent] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponStatus, setCouponStatus] = useState<'idle' | 'valid' | 'invalid' | 'checking'>('idle');
  const [couponMessage, setCouponMessage] = useState('');
  const router = useRouter();
  const ref = searchParams.get('ref') ?? '';
  const pulseLeadParam = searchParams.get('pulseLead') ?? '';
  const [pulseLeadToken, setPulseLeadToken] = useState<string | null>(null);
  const [inviteHint, setInviteHint] = useState<string | null>(null);
  const { errors, validate } = useFormValidation({
    email: true,
    password: true,
    minLength: 8,
  });

  useEffect(() => {
    if (!couponCode.trim()) {
      setCouponStatus('idle');
      setCouponMessage('');
      return;
    }
    const timer = setTimeout(async () => {
      setCouponStatus('checking');
      try {
        const res = await fetch(`/api/coupons/validate/${encodeURIComponent(couponCode.trim().toUpperCase())}`);
        if (res.ok) {
          const data = await res.json();
          setCouponStatus('valid');
          const desc = data.discountType === 'percent'
            ? `${data.discountValue}% off`
            : data.discountType === 'credits'
              ? `${data.discountValue} bonus credits`
              : `$${(data.discountValue / 100).toFixed(0)} off`;
          setCouponMessage(data.description || desc);
        } else {
          const data = await res.json().catch(() => ({}));
          setCouponStatus('invalid');
          setCouponMessage(data.error || 'Invalid coupon');
        }
      } catch {
        setCouponStatus('invalid');
        setCouponMessage('Could not validate coupon');
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [couponCode]);

  useEffect(() => {
    if (!pulseLeadParam || pulseLeadParam.length < 32) return;
    let cancelled = false;
    void (async () => {
      try {
        const r = await fetch(
          `/api/public/pulse-leads/registration-preview?token=${encodeURIComponent(pulseLeadParam)}`
        );
        const data = await r.json().catch(() => ({}));
        if (cancelled) return;
        if (!r.ok) {
          setError(typeof data.error === 'string' ? data.error : 'This signup link is invalid or expired.');
          return;
        }
        setPulseLeadToken(pulseLeadParam);
        if (typeof data.name === 'string') setName(data.name);
        if (typeof data.email === 'string') setEmail(data.email);
        if (data.mode === 'agency' || data.mode === 'business') setMode(data.mode);
        if (typeof data.businessName === 'string' && data.businessName) {
          setInviteHint(
            `${data.businessName}${typeof data.industry === 'string' && data.industry ? ` · ${data.industry}` : ''}`
          );
        }
      } catch {
        if (!cancelled) setError('Could not load invitation details.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pulseLeadParam]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { valid } = validate({ email, password });
    if (!valid) return;
    if (!gdprConsent) {
      setError('You must accept the privacy policy and terms of service to create an account.');
      return;
    }
    const pwCheck = validatePassword(password);
    if (!pwCheck.valid) {
      setError(pwCheck.message ?? 'Invalid password');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const payload: Record<string, string | boolean> = { name, email, password, mode, gdprConsent: true };
      if (ref && !pulseLeadToken) payload.ref = ref;
      if (couponCode.trim() && couponStatus === 'valid') payload.couponCode = couponCode.trim().toUpperCase();
      if (pulseLeadToken) payload.pulseLeadToken = pulseLeadToken;

      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json();
        setError(messageFromApi(response.status, data?.error));
        return;
      }

      const loginRes = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (loginRes.ok) {
        router.push('/dashboard/welcome');
      } else {
        router.push('/auth/login');
      }
    } catch (err) {
      setError('An error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50">
      <Link href="/" prefetch={false} className="flex items-center gap-3 mb-8">
        <img src={logoSrc} alt={brand.name} className="h-10 w-10 rounded-xl shadow-md object-contain" />
        <span className="text-xl font-extrabold bg-gradient-to-r from-indigo-700 to-violet-600 bg-clip-text text-transparent font-brand">{brand.name}</span>
      </Link>
      <form onSubmit={handleSubmit} className="w-full max-w-md p-8 bg-white rounded-xl shadow-sm border border-slate-200">
        <h1 className="text-2xl font-bold text-slate-900 mb-6">Create your account</h1>

        {pulseLeadToken && (
          <div className="mb-5 flex items-center gap-2.5 rounded-xl bg-emerald-50 border border-emerald-200 p-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0" aria-hidden>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-emerald-900">Pulse chat invitation</p>
              <p className="text-xs text-emerald-800">
                {inviteHint ? (
                  <>
                    Complete signup for <span className="font-medium">{inviteHint}</span>. Use the invited email address.
                  </>
                ) : (
                  <>Complete your account using the email you gave in the chat.</>
                )}
              </p>
            </div>
          </div>
        )}

        {ref && !pulseLeadToken && (
          <div className="mb-5 flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-indigo-50 to-violet-50 border border-indigo-200 p-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" /></svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-indigo-900">You were referred!</p>
              <p className="text-xs text-indigo-700">Your referrer will be credited when you sign up.</p>
            </div>
          </div>
        )}

        <div className="mb-5">
          <label className="block text-gray-700 font-semibold mb-2">I am a...</label>
          <div className={`grid grid-cols-2 gap-3 ${pulseLeadToken ? 'opacity-90' : ''}`}>
            <button
              type="button"
              onClick={() => setMode('business')}
              disabled={!!pulseLeadToken}
              className={`flex flex-col items-center gap-1.5 p-4 rounded-xl border-2 transition-all ${
                mode === 'business'
                  ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-200'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              } ${pulseLeadToken ? 'cursor-not-allowed' : ''}`}
            >
              <span className="text-2xl" role="img" aria-label="Business">&#x1F3E2;</span>
              <span className="text-sm font-semibold text-slate-800">Business Owner</span>
              <span className="text-xs text-slate-500 text-center">Manage my own brand</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('agency')}
              disabled={!!pulseLeadToken}
              className={`flex flex-col items-center gap-1.5 p-4 rounded-xl border-2 transition-all ${
                mode === 'agency'
                  ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-200'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              } ${pulseLeadToken ? 'cursor-not-allowed' : ''}`}
            >
              <span className="text-2xl" role="img" aria-label="Agency">&#x1F3D7;&#xFE0F;</span>
              <span className="text-sm font-semibold text-slate-800">Agency / Freelancer</span>
              <span className="text-xs text-slate-500 text-center">Manage multiple brands</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-4 bg-red-100 text-red-700 rounded">
            {error}
          </div>
        )}

        <div className="mb-4">
          <label className="block text-gray-700 font-semibold mb-2">
            Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>

        <div className="mb-4">
          <label className="block text-gray-700 font-semibold mb-2">
            Email
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            readOnly={!!pulseLeadToken}
            className={`w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${pulseLeadToken ? 'bg-slate-50 text-slate-700' : ''}`}
          />
          {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email}</p>}
        </div>

        <div className="mb-4">
          <label className="block text-gray-700 font-semibold mb-2">
            Password
          </label>
          <PasswordInput
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {errors.password && <p className="mt-1 text-sm text-red-600">{errors.password}</p>}
        </div>

        <div className="mb-6">
          <label className="block text-gray-700 font-semibold mb-2">
            Coupon code <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <div className="relative">
            <input
              type="text"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              placeholder="e.g. WELCOME20"
              className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
                couponStatus === 'valid'
                  ? 'border-emerald-400 focus:ring-emerald-300 bg-emerald-50/50'
                  : couponStatus === 'invalid'
                    ? 'border-red-300 focus:ring-red-300'
                    : 'border-gray-300 focus:ring-blue-500'
              }`}
            />
            {couponStatus === 'checking' && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                <div className="w-4 h-4 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
              </div>
            )}
            {couponStatus === 'valid' && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-600">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
              </div>
            )}
          </div>
          {couponMessage && (
            <p className={`mt-1 text-xs ${couponStatus === 'valid' ? 'text-emerald-600' : 'text-red-500'}`}>
              {couponMessage}
            </p>
          )}
        </div>

        <div className="mb-6">
          <label className="flex items-start gap-3 cursor-pointer group">
            <input
              type="checkbox"
              checked={gdprConsent}
              onChange={(e) => setGdprConsent(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 shrink-0"
            />
            <span className="text-sm text-gray-600 leading-relaxed">
              I agree to the{' '}
              <Link href="/terms" target="_blank" className="text-indigo-600 hover:underline">Terms of Service</Link>
              {' '}and{' '}
              <Link href="/privacy" target="_blank" className="text-indigo-600 hover:underline">Privacy Policy</Link>.
              I consent to the processing of my data as described in the Privacy Policy.
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={loading || !gdprConsent}
          className="w-full py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Signing up...' : 'Sign Up'}
        </button>

        <p className="mt-4 text-center text-gray-600">
          Already have an account?{' '}
          <Link href="/auth/login" className="text-blue-600 hover:underline">Partner</Link>
          {' · '}
          <Link href="/portal/login" className="text-blue-600 hover:underline">Brand Portal</Link>
          {' · '}
          <Link href="/auth/admin-login" className="text-blue-600 hover:underline">Admin</Link>
        </p>
      </form>
    </div>
  );
}
