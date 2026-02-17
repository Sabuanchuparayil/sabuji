'use client';

import { useEffect } from 'react';

/**
 * Patches the global fetch to automatically inject x-csrf-token header
 * on all state-changing requests (POST, PUT, PATCH, DELETE).
 *
 * This means ALL existing fetch() calls get CSRF protection automatically
 * with zero code changes in individual components.
 */

const STATE_CHANGING_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)csrf-token=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
}

let patched = false;

function patchFetch() {
  if (patched || typeof window === 'undefined') return;
  patched = true;

  const originalFetch = window.fetch.bind(window);

  window.fetch = async function (
    input: RequestInfo | URL,
    init?: RequestInit
  ): Promise<Response> {
    const method = (init?.method || 'GET').toUpperCase();

    // Only inject on state-changing methods to our own API
    if (STATE_CHANGING_METHODS.includes(method)) {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : (input as Request).url;
      const isApiRoute = url.startsWith('/api/') || url.includes('/api/');

      // Skip NextAuth routes (they have their own protection)
      const isAuthRoute = url.includes('/api/auth/callback') || url.includes('/api/auth/signin');

      if (isApiRoute && !isAuthRoute) {
        const csrfToken = getCsrfToken();
        if (csrfToken) {
          const headers = new Headers(init?.headers);
          if (!headers.has('x-csrf-token')) {
            headers.set('x-csrf-token', csrfToken);
          }
          return originalFetch(input, { ...init, headers });
        }
      }
    }

    return originalFetch(input, init);
  };
}

export function CsrfProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    patchFetch();
  }, []);

  return <>{children}</>;
}
