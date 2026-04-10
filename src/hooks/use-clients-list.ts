'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { messageFromApi } from '@/lib/errors';
import { queryKeys } from '@/lib/query-client';

export interface ClientsListItem {
  id: string;
  businessName: string;
  industry: string;
  createdAt: string;
  healthScore?: number;
  presenceScore?: number | null;
  onboardingStatus?: string;
  lifecycleStatus?: string;
  marketingStrategy?: { id: string } | null;
  agency?: { id: string; name: string; slug: string };
  logoUrl?: string | null;
  _count: { campaigns: number; contentCalendar: number };
}

export function useClientsList(
  includeArchived: boolean,
  options?: { enabled?: boolean },
) {
  const apiFetch = useDashboardFetch();
  const router = useRouter();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: queryKeys.clientsList(includeArchived),
    enabled: options?.enabled ?? true,
    queryFn: async () => {
      const q = includeArchived ? '?includeArchived=1' : '';
      const response = await apiFetch(`/api/clients${q}`);
      if (!response.ok) {
        if (response.status === 401) {
          router.push('/auth/login?callbackUrl=' + encodeURIComponent('/dashboard/clients'));
          throw new Error('Unauthorized');
        }
        const data = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
        const err = new Error(messageFromApi(response.status, data?.error)) as Error & { code?: string };
        if (typeof data.code === 'string') err.code = data.code;
        throw err;
      }
      const data = await response.json();
      return (Array.isArray(data) ? data : (data?.items ?? [])) as ClientsListItem[];
    },
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['clients-list'] });

  return { ...query, invalidate };
}
