'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';

function GoogleCallbackContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const error = searchParams.get('error');
    if (error) {
      setErr(searchParams.get('error_description') || error);
      return;
    }
    const code = searchParams.get('code');
    const state = searchParams.get('state');
    if (!code || !state) {
      setErr('Missing authorization response. Return to login and try again.');
      return;
    }
    const redirectUri = `${window.location.origin}/auth/callback/google`;
    fetch('/api/auth/oauth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ code, state, redirectUri }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErr(typeof data.error === 'string' ? data.error : 'Sign-in failed');
          return;
        }
        router.push('/dashboard');
        router.refresh();
      })
      .catch(() => setErr('Network error'));
  }, [searchParams, router]);

  if (err) {
    return (
      <div className="max-w-md text-center space-y-4 p-6">
        <p className="text-red-600">{err}</p>
        <Link href="/auth/login" className="text-indigo-600 hover:underline font-medium">
          Back to sign in
        </Link>
      </div>
    );
  }

  return <p className="text-slate-600">Signing you in…</p>;
}

export default function GoogleCallbackPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4">
      <Suspense fallback={<p className="text-slate-600">Loading…</p>}>
        <GoogleCallbackContent />
      </Suspense>
    </div>
  );
}
