'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { performLogin, getSession, getPostLoginRedirect } from '@/lib/loginHelper';
import { useAuthBranding } from '@/components/providers/AuthBrandingProvider';
import { normalizeExternalImageUrlForDisplay } from '@/lib/external-image-url';

function MagicLinkContent() {
  const brand = useAuthBranding();
  const logoSrc =
    normalizeExternalImageUrlForDisplay(brand.logoUrl ?? '') ||
    brand.logoUrl?.trim() ||
    '/sabuji-icon.png';
  const searchParams = useSearchParams();
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const token = searchParams.get('token');
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) {
      setError('Missing or invalid magic link token.');
      setStatus('error');
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const res = await fetch('/api/auth/magic-link/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        });
        if (cancelled) return;
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          setError(typeof data.error === 'string' ? data.error : 'Invalid or expired magic link.');
          setStatus('error');
          return;
        }

        if (data.token) {
          await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              token: data.token as string,
              ...(typeof data.refreshToken === 'string' ? { refreshToken: data.refreshToken } : {}),
            }),
          });
        }

        setStatus('success');

        const session = await getSession();
        const redirect = getPostLoginRedirect(session, 'agency');
        routerRef.current.push(redirect.path);
        routerRef.current.refresh();
      } catch {
        if (!cancelled) {
          setError('Network error. Please try again.');
          setStatus('error');
        }
      }
    })();

    return () => { cancelled = true; };
  }, [token]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4">
      <Link href="/" prefetch={false} className="flex items-center gap-3 mb-8">
        <img src={logoSrc} alt={brand.name} className="h-10 w-10 rounded-xl shadow-md object-contain" />
        <span className="text-xl font-extrabold bg-gradient-to-r from-indigo-700 to-violet-600 bg-clip-text text-transparent font-brand">{brand.name}</span>
      </Link>

      <div className="w-full max-w-md bg-white rounded-xl shadow-sm border border-slate-200 p-8 text-center">
        {status === 'verifying' && (
          <>
            <div className="mx-auto w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4" />
            <h1 className="text-xl font-semibold text-slate-900 mb-2">Verifying magic link</h1>
            <p className="text-sm text-slate-500">Please wait while we sign you in...</p>
          </>
        )}
        {status === 'success' && (
          <>
            <div className="mx-auto w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center mb-4">
              <svg className="w-5 h-5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 className="text-xl font-semibold text-slate-900 mb-2">Signed in</h1>
            <p className="text-sm text-slate-500">Redirecting to your dashboard...</p>
          </>
        )}
        {status === 'error' && (
          <>
            <div className="mx-auto w-10 h-10 rounded-full bg-red-100 flex items-center justify-center mb-4">
              <svg className="w-5 h-5 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <h1 className="text-xl font-semibold text-slate-900 mb-2">Magic link failed</h1>
            <p className="text-sm text-red-600 mb-4">{error}</p>
            <div className="flex justify-center gap-4">
              <Link href="/auth/login" className="text-indigo-600 hover:underline font-medium text-sm">Sign in</Link>
              <Link href="/" prefetch={false} className="text-slate-500 hover:underline text-sm">Home</Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function MagicLinkPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-slate-500">Loading...</p>
      </div>
    }>
      <MagicLinkContent />
    </Suspense>
  );
}
