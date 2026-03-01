'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

/**
 * When server returns no session (cookie not seen on initial request), try a
 * client-side fetch to /api/auth/session before redirecting.
 * Handles Railway/proxy cases where cookies are not sent on the initial HTML request
 * but are sent on subsequent fetch/XHR.
 */
export function SessionGuard({
  serverSession,
  children,
}: {
  serverSession: { user?: { id?: string } } | null;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<'checking' | 'redirect'>('checking');
  const retriedRef = useRef(false);

  useEffect(() => {
    if (serverSession?.user) return;
    // Already verified session via client fetch — waiting for router.refresh() to complete
    if (retriedRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/auth/session', { credentials: 'include' });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (data?.user?.id) {
          retriedRef.current = true;
          router.refresh();
        } else {
          setStatus('redirect');
        }
      } catch {
        if (!cancelled) setStatus('redirect');
      }
    })();
    return () => { cancelled = true; };
  }, [serverSession?.user, router]);

  useEffect(() => {
    if (status === 'redirect') {
      window.location.href = '/auth/login';
    }
  }, [status]);

  if (serverSession?.user) return <>{children}</>;
  if (status === 'redirect') return null;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center text-slate-600">
        <div className="inline-flex gap-1 mb-2">
          <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
        <p className="text-sm">Checking session...</p>
      </div>
    </div>
  );
}
