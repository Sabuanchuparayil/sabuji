'use client';

import { useQuery } from '@tanstack/react-query';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { queryKeys } from '@/lib/query-client';

export function useAuthSessionCapabilities() {
  const apiFetch = useDashboardFetch();

  const canEditQuery = useQuery({
    queryKey: [...queryKeys.authSession(), 'canEdit'],
    queryFn: async () => {
      const r = await apiFetch('/api/auth/session');
      if (!r.ok) return { canEdit: false, canCreate: false };
      const data = (await r.json()) as {
        agencyRole?: string | null;
        agencyId?: string | null;
        isPlatformAdmin?: boolean;
        permissions?: string[];
      };
      const isViewer = data.agencyRole === 'AGENCY_VIEWER';
      const canEdit =
        data.isPlatformAdmin === true || (!!data.agencyId && !isViewer);
      const perms: string[] = Array.isArray(data.permissions) ? data.permissions : [];
      const canCreate = data.isPlatformAdmin === true || perms.includes('clients.create');
      return { canEdit, canCreate };
    },
    staleTime: 60_000,
  });

  return {
    canEdit: canEditQuery.data?.canEdit ?? false,
    canCreate: canEditQuery.data?.canCreate ?? false,
    isLoading: canEditQuery.isLoading,
  };
}
