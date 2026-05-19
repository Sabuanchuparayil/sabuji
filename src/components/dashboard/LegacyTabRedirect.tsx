'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { legacyTabToWorkspacePath } from '@/lib/client-workspace-routes';

/** Redirects legacy `?tab=` URLs to canonical `/dashboard/[clientId]/[section]/...` paths. */
export function LegacyTabRedirect({ clientId }: { clientId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const tab = searchParams.get('tab') ?? searchParams.get('section');
    if (!tab) return;
    const path = legacyTabToWorkspacePath(clientId, tab);
    if (!path) return;

    const next = new URL(path, window.location.origin);
    const highlight = searchParams.get('highlight');
    const connected = searchParams.get('connected');
    const error = searchParams.get('error');
    const generate = searchParams.get('generate');
    if (highlight) next.searchParams.set('highlight', highlight);
    if (connected) next.searchParams.set('connected', connected);
    if (error) next.searchParams.set('error', error);
    if (generate) next.searchParams.set('generate', generate);

    router.replace(next.pathname + next.search);
  }, [clientId, router, searchParams]);

  return null;
}
