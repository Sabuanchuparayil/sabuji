'use client';

import { useQuery } from '@tanstack/react-query';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { inferMarketFromClient, primaryIndustryForBenchmarks } from '@/lib/client-market';
import type { Client } from '@/types/client-detail';
import { queryKeys } from '@/lib/query-client';

export type PulseSupplementData = {
  pulseHistoryRows: Array<{ snapshotMonth: string; score: number }>;
  pulseDelta: {
    deltaVsPrevious: number | null;
    deltaVs3MonthsAgo: number | null;
    currentScore: number | null;
  } | null;
  benchmarkMedianLine: number | null;
};

const empty: PulseSupplementData = {
  pulseHistoryRows: [],
  pulseDelta: null,
  benchmarkMedianLine: null,
};

export function usePulseSupplement(clientId: string, client: Client | null) {
  const apiFetch = useDashboardFetch();

  return useQuery({
    queryKey: [
      ...queryKeys.pulseSupplement(clientId),
      client?.id,
      client?.industry,
      client?.businessLocation,
      JSON.stringify(client?.targetGeographies ?? null),
    ],
    queryFn: async (): Promise<PulseSupplementData> => {
      if (!clientId || !client) return empty;
      const market = inferMarketFromClient(client);
      const industryQ = primaryIndustryForBenchmarks(client.industry);
      const [hRes, dRes, bRes] = await Promise.all([
        apiFetch(`/api/clients/${clientId}/pulse-history`),
        apiFetch(`/api/clients/${clientId}/pulse-history/delta`),
        apiFetch(
          `/api/admin/benchmarks?industry=${encodeURIComponent(industryQ)}&market=${encodeURIComponent(market)}`,
        ),
      ]);

      let pulseHistoryRows: PulseSupplementData['pulseHistoryRows'] = [];
      if (hRes.ok) {
        const rows = await hRes.json();
        pulseHistoryRows = Array.isArray(rows)
          ? rows.map((r: { snapshotMonth: string; score: number }) => ({
              snapshotMonth: r.snapshotMonth,
              score: r.score,
            }))
          : [];
      }

      let pulseDelta: PulseSupplementData['pulseDelta'] = null;
      if (dRes.ok) {
        pulseDelta = await dRes.json();
      }

      let benchmarkMedianLine: number | null = null;
      if (bRes.ok) {
        const b = await bRes.json();
        benchmarkMedianLine =
          typeof b.median === 'number'
            ? b.median
            : typeof b.percentile50 === 'number'
              ? b.percentile50
              : null;
      }

      return { pulseHistoryRows, pulseDelta, benchmarkMedianLine };
    },
    enabled: !!clientId && !!client,
  });
}
