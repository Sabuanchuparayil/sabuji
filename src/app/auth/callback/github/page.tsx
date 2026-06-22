'use client';

import { Suspense, useEffect, useRef, useState, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { getSafeCallbackUrl } from '@/lib/safe-callback-url';
import { gtagEvent } from '@/lib/analytics/gtag';

function GitHubCallbackContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const [err, setErr] = useState<string | null>(null);
  const [errType, setErrType] = useState<'redirect_uri' | 'generic' | null>(null);

  const errorParam = searchParams.get('error');
  const errorDescParam = searchParams.get('error_description');
  const codeParam = searchParams.get('code');
  const stateParam = searchParams.get('state');

  const currentRedirectUri = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/auth/callback/github`;
  }, []);

  useEffect(() => {
    if (errorParam) {
      const isRedirectUriError =
        errorParam === 'redirect_uri_mismatch' ||
        errorDescParam?.toLowerCase().includes('redirect_uri') ||
        errorDescParam?.toLowerCase().includes('redirect uri') ||
        errorDescParam?.toLowerCase().includes('callback url');
      if (isRedirectUriError) {
        setErrType('redirect_uri');
        setErr('GitHub OAuth redirect URI mismatch');
      } else {
        setErrType('generic');
        setErr(errorDescParam || errorParam);
      }
      return;
    }
    if (!codeParam || !stateParam) {
      setErrType('generic');
      setErr('Missing authorization response. Return to login and try again.');
      return;
    }
    const redirectUri = `${window.location.origin}/auth/callback/github`;
    fetch('/api/auth/oauth/github', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ code: codeParam, state: stateParam, redirectUri }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErrType('generic');
          setErr(typeof data.error === 'string' ? data.error : 'Sign-in failed');
          return;
        }
        if (data?.isNewUser) {
          gtagEvent('registration_complete', { source: 'github_oauth' });
        }
        const stored =
          typeof window !== 'undefined' ? sessionStorage.getItem('sabuji_oauth_return') : null;
        if (typeof window !== 'undefined') sessionStorage.removeItem('sabuji_oauth_return');
        routerRef.current.push(getSafeCallbackUrl(stored));
        routerRef.current.refresh();
      })
      .catch(() => {
        setErrType('generic');
        setErr('Network error');
      });
  }, [errorParam, errorDescParam, codeParam, stateParam]);

  if (errType === 'redirect_uri') {
    return (
      <div className="max-w-lg text-center space-y-4 p-6">
        <div className="w-12 h-12 mx-auto rounded-full bg-red-100 dark:bg-red-950 flex items-center justify-center">
          <svg className="w-6 h-6 text-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">GitHub OAuth Configuration Error</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          The callback URL is not authorized in your GitHub OAuth App settings.
        </p>
        <div className="bg-slate-100 dark:bg-slate-800 rounded-lg p-4 text-left space-y-3">
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">Set this as the Authorization callback URL:</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-xs bg-white dark:bg-slate-900 px-3 py-2 rounded border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 break-all">
              {currentRedirectUri}
            </code>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(currentRedirectUri)}
              className="shrink-0 px-2 py-2 text-xs bg-indigo-600 text-white rounded hover:bg-indigo-700 transition-colors"
              title="Copy to clipboard"
            >
              Copy
            </button>
          </div>
          <ol className="text-xs text-slate-600 dark:text-slate-400 space-y-1.5 list-decimal list-inside">
            <li>Go to <a href="https://github.com/settings/developers" target="_blank" rel="noopener noreferrer" className="text-indigo-600 dark:text-indigo-400 hover:underline">GitHub Developer Settings</a></li>
            <li>Select your OAuth App</li>
            <li>Set the &quot;Authorization callback URL&quot; to the URI above</li>
            <li>Click Update, then try signing in again</li>
          </ol>
        </div>
        <Link href="/auth/login" className="inline-block text-indigo-600 dark:text-indigo-400 hover:underline font-medium text-sm">
          Back to sign in
        </Link>
      </div>
    );
  }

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

export default function GitHubCallbackPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
      <Suspense fallback={<p className="text-slate-600 dark:text-slate-300">Loading…</p>}>
        <GitHubCallbackContent />
      </Suspense>
    </div>
  );
}
