'use client';

import { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { validatePassword, PASSWORD_REQUIREMENTS_SUMMARY } from '@/lib/passwordValidation';
import Link from 'next/link';
import { useFormValidation } from '@/lib/useFormValidation';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { messageFromApi } from '@/lib/errors';
import { useAuthBranding } from '@/components/providers/AuthBrandingProvider';
import { normalizeExternalImageUrlForDisplay } from '@/lib/external-image-url';
import { getSafeCallbackUrl } from '@/lib/safe-callback-url';
import { gtagEvent } from '@/lib/analytics/gtag';
import {
  isLaunchOfferParam,
  LAUNCH_OFFER_COUPON,
  LAUNCH_OFFER_PRICE_USD,
  LAUNCH_OFFER_REGULAR_PRICE_USD,
  signupCouponForSource,
} from '@/lib/launch-offer';

function SignupForm() {
  const brand = useAuthBranding();
  const searchParams = useSearchParams();
  const logoSrc =
    normalizeExternalImageUrlForDisplay(brand.logoUrl ?? '') ||
    brand.logoUrl?.trim() ||
    '/sabuji-icon.png';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [gdprConsent, setGdprConsent] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponStatus, setCouponStatus] = useState<'idle' | 'valid' | 'invalid' | 'checking'>('idle');
  const [couponMessage, setCouponMessage] = useState('');
  const [oauthBusy, setOauthBusy] = useState<'google' | 'facebook' | 'github' | null>(null);
  const [otpStep, setOtpStep] = useState<'form' | 'otp'>('form');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [otpResendSeconds, setOtpResendSeconds] = useState(0);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const router = useRouter();
  const ref = searchParams.get('ref') ?? '';
  const planParam = searchParams.get('plan') ?? '';
  const couponParam = searchParams.get('coupon') ?? '';
  const launchOfferActive = isLaunchOfferParam(planParam, couponParam);
  const emailFromQuery = searchParams.get('email') ?? '';
  const pulseLeadParam = searchParams.get('pulseLead') ?? '';
  const scanIdFromQuery = searchParams.get('scanId') ?? '';
  const callbackUrlParam = searchParams.get('callbackUrl');
  const callbackPath = useMemo(() => {
    return callbackUrlParam ? getSafeCallbackUrl(callbackUrlParam) : '/dashboard/welcome';
  }, [callbackUrlParam]);
  const [pulseLeadToken, setPulseLeadToken] = useState<string | null>(null);
  const [inviteHint, setInviteHint] = useState<string | null>(null);
  const { errors, validate } = useFormValidation({
    email: true,
    password: true,
    minLength: 8,
  });

  useEffect(() => {
    if (launchOfferActive && !couponCode.trim()) {
      setCouponCode(signupCouponForSource({ ref, plan: planParam, coupon: couponParam }));
    }
  }, [launchOfferActive, couponCode, ref, planParam, couponParam]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const scan = scanIdFromQuery.trim();
    if (!scan) return;
    try {
      sessionStorage.setItem('sabuji_pending_prospect_scan', scan);
    } catch {
      /* ignore */
    }
  }, [scanIdFromQuery]);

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
          const msg = data.error || 'Invalid coupon';
          setCouponMessage(res.status === 401 ? 'Could not validate coupon' : msg);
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

  useEffect(() => {
    if (!emailFromQuery.trim() || pulseLeadParam.length >= 32) return;
    setEmail((prev) => (prev.trim() ? prev : emailFromQuery.trim()));
  }, [emailFromQuery, pulseLeadParam]);

  useEffect(() => {
    if (otpStep !== 'otp' || otpResendSeconds <= 0) return;
    const t = setTimeout(() => setOtpResendSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [otpStep, otpResendSeconds]);

  useEffect(() => {
    if (otpStep === 'otp') {
      requestAnimationFrame(() => otpRefs.current[0]?.focus());
    }
  }, [otpStep]);

  const startOAuth = async (provider: 'google' | 'facebook' | 'github') => {
    setError('');
    setOauthBusy(provider);
    try {
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('sabuji_oauth_return', callbackPath);
      }
      const redirectUri = `${window.location.origin}/auth/callback/${provider}`;
      const res = await fetch(`/api/auth/oauth/${provider}/authorize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ redirectUri }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'OAuth is not configured');
        return;
      }
      if (data.authorizationUrl) {
        window.location.href = data.authorizationUrl as string;
        return;
      }
      setError('Invalid OAuth response');
    } catch {
      setError('Could not start sign-up with this provider');
    } finally {
      setOauthBusy(null);
    }
  };

  const validateFormFields = (): boolean => {
    if (!name.trim()) {
      setError('Please enter your name.');
      return false;
    }
    const { valid } = validate({ email, password });
    if (!valid) return false;
    if (!gdprConsent) {
      setError('You must accept the privacy policy and terms of service to create an account.');
      return false;
    }
    const pwCheck = validatePassword(password);
    if (!pwCheck.valid) {
      setError(pwCheck.message ?? 'Invalid password');
      return false;
    }
    return true;
  };

  const completeSignupWithToken = async (emailVerifyToken: string) => {
    const payload: Record<string, string | boolean> = {
      name,
      email,
      password,
      gdprConsent: true,
      emailVerifyToken,
    };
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
      return false;
    }

    const signupData = (await response.json().catch(() => ({}))) as { pulseClientId?: string };
    const pulseClientId =
      typeof signupData.pulseClientId === "string" ? signupData.pulseClientId : null;

    const loginRes = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (loginRes.ok) {
      gtagEvent('registration_complete', {
        source: ref ? 'referral' : pulseLeadToken ? 'pulse_lead' : scanIdFromQuery ? 'pulse_scan' : 'direct',
        ...(ref ? { referrer_slug: ref } : {}),
      });
      router.push(pulseClientId ? `/dashboard/${pulseClientId}` : '/dashboard/welcome');
    } else {
      router.push('/auth/login');
    }
    return true;
  };

  const sendVerificationCode = async () => {
    setError('');
    if (!validateFormFields()) return;
    setLoading(true);
    try {
      const r = await fetch('/api/auth/signup/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(messageFromApi(r.status, data?.error));
        return;
      }
      setOtpStep('otp');
      setOtpDigits(['', '', '', '', '', '']);
      setOtpResendSeconds(60);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send verification code.');
    } finally {
      setLoading(false);
    }
  };

  const verifyOtpAndSignup = async () => {
    const code = otpDigits.join('').replace(/\D/g, '');
    if (code.length !== 6) {
      setError('Enter the 6-digit code from your email.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const vr = await fetch('/api/auth/signup/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: code,
        }),
      });
      const vd = await vr.json().catch(() => ({}));
      if (!vr.ok || typeof vd.emailVerifyToken !== 'string') {
        setError(messageFromApi(vr.status, vd?.error));
        return;
      }
      await completeSignupWithToken(vd.emailVerifyToken);
    } catch {
      setError('Verification failed. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpStep === 'form') {
      await sendVerificationCode();
    } else {
      await verifyOtpAndSignup();
    }
  };

  const setOtpDigit = (index: number, raw: string) => {
    const d = raw.replace(/\D/g, '').slice(-1);
    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = d;
      return next;
    });
    if (d && index < 5) {
      requestAnimationFrame(() => otpRefs.current[index + 1]?.focus());
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (text.length === 0) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < text.length; i++) next[i] = text[i]!;
    setOtpDigits(next);
    requestAnimationFrame(() => otpRefs.current[Math.min(text.length, 5)]?.focus());
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950">
      <Link href="/" prefetch={false} className="flex items-center gap-3 mb-8">
        <img src={logoSrc} alt={brand.name} className="h-10 w-10 rounded-xl shadow-md object-contain" />
        <span className="text-xl font-extrabold bg-gradient-to-r from-indigo-700 to-violet-600 bg-clip-text text-transparent font-brand">{brand.name}</span>
      </Link>
      <form onSubmit={handleSubmit} className="w-full max-w-md p-8 bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-6">Create your account</h1>
        {launchOfferActive ? (
          <div className="mb-6 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 px-4 py-3 text-sm text-indigo-900 dark:text-indigo-100">
            <p className="font-semibold">Launch offer applied</p>
            <p className="mt-1 text-indigo-800 dark:text-indigo-200">
              <span className="text-lg font-bold">${LAUNCH_OFFER_PRICE_USD}/mo</span>
              <span className="line-through opacity-60 ml-2">${LAUNCH_OFFER_REGULAR_PRICE_USD}/mo</span>
              <span className="block text-xs mt-1 opacity-80">First 3 months on Pro — then standard pricing</span>
            </p>
          </div>
        ) : null}

        {pulseLeadToken && (
          <div className="mb-5 flex items-center gap-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0" aria-hidden>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-100">Pulse chat invitation</p>
              <p className="text-xs text-emerald-800 dark:text-emerald-200">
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
          <div className="mb-5 flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-indigo-50 to-violet-50 dark:from-indigo-950/50 dark:to-violet-950/50 border border-indigo-200 dark:border-indigo-800 p-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" /></svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-indigo-900 dark:text-indigo-100">You were referred!</p>
              <p className="text-xs text-indigo-700 dark:text-indigo-300">Your referrer will be credited when you sign up.</p>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-4 p-4 bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-300 rounded">
            {error}
          </div>
        )}

        {otpStep === 'form' ? (
          <>
            <div className="mb-4">
              <label className="block text-gray-700 dark:text-slate-300 font-semibold mb-2">
                Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400"
                required
              />
            </div>

            <div className="mb-4">
              <label className="block text-gray-700 dark:text-slate-300 font-semibold mb-2">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                readOnly={!!pulseLeadToken}
                className={`w-full px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 placeholder:text-slate-400 dark:placeholder:text-slate-500 ${
                  pulseLeadToken
                    ? 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200'
                    : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                }`}
              />
              {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email}</p>}
            </div>

            <div className="mb-4">
              <label className="block text-gray-700 dark:text-slate-300 font-semibold mb-2">
                Password
              </label>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">{PASSWORD_REQUIREMENTS_SUMMARY}</p>
              <PasswordInput
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="dark:bg-slate-800 dark:text-slate-100 dark:border-slate-600 dark:placeholder:text-slate-500 dark:focus:ring-blue-400"
              />
              {errors.password && <p className="mt-1 text-sm text-red-600">{errors.password}</p>}
            </div>

            <div className="mb-6">
              <label className="block text-gray-700 dark:text-slate-300 font-semibold mb-2">
                Coupon code <span className="text-slate-400 dark:text-slate-500 font-normal">(optional)</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="e.g. WELCOME20"
                  className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors dark:text-slate-100 dark:placeholder:text-slate-500 ${
                    couponStatus === 'valid'
                      ? 'border-emerald-400 dark:border-emerald-600 focus:ring-emerald-300 dark:focus:ring-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40'
                      : couponStatus === 'invalid'
                        ? 'border-red-300 dark:border-red-700 focus:ring-red-300 dark:focus:ring-red-500 bg-white dark:bg-slate-800'
                        : 'border-gray-300 dark:border-slate-600 focus:ring-blue-500 dark:focus:ring-blue-400 bg-white dark:bg-slate-800'
                  }`}
                />
                {couponStatus === 'checking' && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    <div className="w-4 h-4 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
                  </div>
                )}
                {couponStatus === 'valid' && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-600 dark:text-emerald-400">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </div>
                )}
              </div>
              {couponMessage && (
                <p className={`mt-1 text-xs ${couponStatus === 'valid' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500 dark:text-red-400'}`}>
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
                  className="mt-1 h-4 w-4 rounded border-gray-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 dark:focus:ring-indigo-400 shrink-0"
                />
                <span className="text-sm text-gray-600 dark:text-slate-300 leading-relaxed">
                  I agree to the{' '}
                  <Link href="/terms" target="_blank" className="text-indigo-600 dark:text-indigo-400 hover:underline">Terms of Service</Link>
                  {' '}and{' '}
                  <Link href="/privacy" target="_blank" className="text-indigo-600 dark:text-indigo-400 hover:underline">Privacy Policy</Link>.
                  I consent to the processing of my data as described in the Privacy Policy.
                </span>
              </label>
            </div>
          </>
        ) : (
          <div className="mb-6 space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              We sent a 6-digit code to{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">{email}</span>.{' '}
              <button
                type="button"
                className="text-indigo-600 dark:text-indigo-400 hover:underline text-sm font-medium"
                onClick={() => {
                  setOtpStep('form');
                  setOtpDigits(['', '', '', '', '', '']);
                  setError('');
                }}
              >
                Change email
              </button>
            </p>
            <div className="flex gap-2 justify-between sm:justify-center sm:gap-3">
              {otpDigits.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => {
                    otpRefs.current[i] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={i === 0 ? 'one-time-code' : 'off'}
                  maxLength={1}
                  value={d}
                  aria-label={`Digit ${i + 1}`}
                  onChange={(e) => setOtpDigit(i, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Backspace' && !otpDigits[i] && i > 0) {
                      otpRefs.current[i - 1]?.focus();
                    }
                  }}
                  onPaste={i === 0 ? handleOtpPaste : undefined}
                  className="w-10 sm:w-12 h-12 text-center text-lg font-semibold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400"
                />
              ))}
            </div>
            <button
              type="button"
              disabled={otpResendSeconds > 0 || loading}
              onClick={() => void sendVerificationCode()}
              className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50 disabled:no-underline"
            >
              {otpResendSeconds > 0 ? `Resend code in ${otpResendSeconds}s` : 'Resend code'}
            </button>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || (otpStep === 'form' && (!gdprConsent || !!oauthBusy)) || (otpStep === 'otp' && !!oauthBusy)}
          className="w-full py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {loading
            ? otpStep === 'otp'
              ? 'Creating account…'
              : 'Sending code…'
            : otpStep === 'otp'
              ? 'Verify and create account'
              : 'Send verification code'}
        </button>

        {otpStep === 'form' && (
        <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-700">
          <p className="text-center text-sm text-slate-500 dark:text-slate-400 mb-3">Or continue with</p>
          {!gdprConsent && (
            <div className="mb-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
              <p className="text-xs text-amber-700 dark:text-amber-300 text-center flex items-center justify-center gap-1.5">
                <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Accept the Terms of Service and Privacy Policy above to enable social sign-in
              </p>
            </div>
          )}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => startOAuth('google')}
              disabled={!!oauthBusy || loading || !gdprConsent}
              className="w-full py-2 px-4 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-colors"
            >
              {oauthBusy === 'google' ? 'Redirecting…' : 'Google'}
            </button>
            <button
              type="button"
              onClick={() => startOAuth('facebook')}
              disabled={!!oauthBusy || loading || !gdprConsent}
              className="w-full py-2 px-4 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-colors"
            >
              {oauthBusy === 'facebook' ? 'Redirecting…' : 'Facebook'}
            </button>
            <button
              type="button"
              onClick={() => startOAuth('github')}
              disabled={!!oauthBusy || loading || !gdprConsent}
              className="w-full py-2 px-4 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-colors"
            >
              {oauthBusy === 'github' ? 'Redirecting…' : 'GitHub'}
            </button>
          </div>
          <p className="mt-3 text-xs text-slate-400 dark:text-slate-500 text-center">Uses OAuth 2.0 with PKCE for secure authentication.</p>
        </div>
        )}

        <p className="mt-4 text-center text-gray-600 dark:text-slate-300">
          Already have an account?{' '}
          <Link href="/auth/login" className="text-blue-600 dark:text-blue-400 hover:underline">Partner</Link>
          {' · '}
          <Link href="/portal/login" className="text-blue-600 dark:text-blue-400 hover:underline">Brand Portal</Link>
          {' · '}
          <Link href="/auth/admin-login" className="text-blue-600 dark:text-blue-400 hover:underline">Admin</Link>
        </p>
      </form>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 text-sm">
          Loading…
        </div>
      }
    >
      <SignupForm />
    </Suspense>
  );
}
