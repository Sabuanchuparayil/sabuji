'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import type { Client } from '@/types/client-detail';
import { queryKeys } from '@/lib/query-client';

export function useClientDetail(clientId: string) {
  const apiFetch = useDashboardFetch();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: queryKeys.client(clientId),
    queryFn: async () => {
      const res = await apiFetch(`/api/clients/${clientId}`);
      if (res.status === 401) {
        if (typeof window !== 'undefined') {
          window.location.href = '/auth/login';
        }
        throw new Error('Unauthorized');
      }
      if (!res.ok) {
        const msg =
          res.status === 502 || res.status === 503
            ? 'Backend service is temporarily unavailable.'
            : res.status === 404
              ? 'Brand not found.'
              : `Failed to load brand (${res.status}).`;
        throw new Error(msg);
      }
      return res.json() as Promise<Client>;
    },
    enabled: !!clientId,
    placeholderData: () => {
      // Use cached clients-list data for instant shell render while full detail loads.
      const listsCache = queryClient.getQueriesData<{ items?: Client[] }>({
        queryKey: ['clients-list'],
      });
      for (const [, data] of listsCache) {
        const match = data?.items?.find((c) => c.id === clientId);
        if (match) return match as Client;
      }
      return undefined;
    },
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.client(clientId) });

  return { ...query, invalidate };
}
