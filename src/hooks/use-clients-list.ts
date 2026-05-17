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
      const qBase = includeArchived ? "?includeArchived=1" : "";
      const PAGE = 100;
      const all: ClientsListItem[] = [];
      let offset = 0;
      let total = Infinity;
      while (offset < total) {
        const sep = qBase.includes("?") ? "&" : "?";
        const response = await apiFetch(`/api/clients${qBase}${sep}limit=${PAGE}&offset=${offset}`);
        if (!response.ok) {
          if (response.status === 401) {
            router.push("/auth/login?callbackUrl=" + encodeURIComponent("/dashboard/clients"));
            throw new Error("Unauthorized");
          }
          const data = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
          const err = new Error(messageFromApi(response.status, data?.error)) as Error & { code?: string };
          if (typeof data.code === "string") err.code = data.code;
          throw err;
        }
        const payload = await response.json();
        const items = (
          Array.isArray(payload)
            ? payload
            : (payload?.items ?? [])
        ) as ClientsListItem[];
        const declaredTotal =
          typeof payload === "object" && payload !== null && typeof payload.total === "number"
            ? payload.total
            : items.length;
        total = Math.max(declaredTotal, offset + items.length);
        all.push(...items);
        offset += items.length;
        if (items.length === 0 || items.length < PAGE) break;
      }
      return all;
    },
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['clients-list'] });

  return { ...query, invalidate };
}
