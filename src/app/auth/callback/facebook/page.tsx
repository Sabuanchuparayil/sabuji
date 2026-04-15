'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { getSafeCallbackUrl } from '@/lib/safe-callback-url';

function FacebookCallbackContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const [err, setErr] = useState<string | null>(null);

  const errorParam = searchParams.get('error');
  const errorDescParam = searchParams.get('error_description');
  const codeParam = searchParams.get('code');
  const stateParam = searchParams.get('state');

  useEffect(() => {
    if (errorParam) {
      setErr(errorDescParam || errorParam);
      return;
    }
    if (!codeParam || !stateParam) {
      setErr('Missing authorization response. Return to login and try again.');
      return;
    }
    const redirectUri = `${window.location.origin}/auth/callback/facebook`;
    fetch('/api/auth/oauth/facebook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ code: codeParam, state: stateParam, redirectUri }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErr(typeof data.error === 'string' ? data.error : 'Sign-in failed');
          return;
        }
        const stored =
          typeof window !== 'undefined' ? sessionStorage.getItem('sabuji_oauth_return') : null;
        if (typeof window !== 'undefined') sessionStorage.removeItem('sabuji_oauth_return');
        routerRef.current.push(getSafeCallbackUrl(stored));
        routerRef.current.refresh();
      })
      .catch(() => setErr('Network error'));
  }, [errorParam, errorDescParam, codeParam, stateParam]);

  if (err) {
    return (
      <div className="max-w-md text-center space-y-4 p-6">
        <p className="text-red-600 dark:text-red-400">{err}</p>
        <Link href="/auth/login" className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium">
          Back to sign in
        </Link>
      </div>
    );
  }

  return <p className="text-slate-600 dark:text-slate-300">Signing you in…</p>;
}

export default function FacebookCallbackPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
      <Suspense fallback={<p className="text-slate-600 dark:text-slate-300">Loading…</p>}>
        <FacebookCallbackContent />
      </Suspense>
    </div>
  );
}
