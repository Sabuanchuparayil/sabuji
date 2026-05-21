'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';

type CrisisRow = {
  id: string;
  clientId: string;
  businessName: string;
  severity: string;
  title?: string;
  mentionCount?: number;
};

export function CrisisDashboardBanner({ clients }: { clients: Array<{ id: string; businessName: string }> }) {
  const apiFetch = useDashboardFetch();
  const [crises, setCrises] = useState<CrisisRow[]>([]);

  useEffect(() => {
    if (clients.length === 0) return;
    let cancelled = false;
    void (async () => {
      const rows: CrisisRow[] = [];
      const slice = clients.slice(0, 8);
      await Promise.all(
        slice.map(async (c) => {
          try {
            const r = await apiFetch(`/api/clients/${c.id}/listening/crisis-alerts`);
            if (!r.ok) return;
            const data = await r.json();
            if (!Array.isArray(data)) return;
            for (const alert of data as Array<{ id: string; severity?: string; title?: string; mentionCount?: number; resolvedAt?: string | null }>) {
              if (alert.resolvedAt) continue;
              rows.push({
                id: alert.id,
                clientId: c.id,
                businessName: c.businessName,
                severity: alert.severity ?? 'high',
                title: alert.title,
                mentionCount: alert.mentionCount,
              });
            }
          } catch {
            /* ignore per-brand */
          }
        }),
      );
      if (!cancelled) setCrises(rows.slice(0, 5));
    })();
    return () => {
      cancelled = true;
    };
  }, [apiFetch, clients]);

  if (crises.length === 0) return null;

  return (
    <div className="mb-6 rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-red-900 dark:text-red-200">Active crisis alerts</h2>
          <p className="text-xs text-red-800/90 dark:text-red-300/90 mt-0.5">
            {crises.length} unresolved alert{crises.length === 1 ? '' : 's'} need attention.
          </p>
        </div>
      </div>
      <ul className="mt-3 space-y-2">
        {crises.map((c) => (
          <li key={`${c.clientId}-${c.id}`} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-red-900 dark:text-red-100">
              <span className="font-medium">{c.businessName}</span>
              {c.title ? ` — ${c.title}` : ''}
              {c.mentionCount != null ? ` (${c.mentionCount} mentions)` : ''}
            </span>
            <div className="flex gap-2 shrink-0">
              <Link
                href={`/dashboard/${c.clientId}/listening?tab=crisis`}
                className="text-xs font-medium text-red-800 dark:text-red-300 hover:underline"
              >
                View crisis
              </Link>
              <Link
                href={`/dashboard/${c.clientId}/studio`}
                onClick={() => {
                  try {
                    sessionStorage.setItem(
                      'sabuji_studio_prefill_prompt',
                      `Draft a timely response post addressing: ${c.title ?? 'recent negative sentiment'}. Keep tone professional and empathetic.`,
                    );
                  } catch {
                    /* ignore */
                  }
                }}
                className="text-xs font-medium px-2.5 py-1 rounded-lg bg-red-700 text-white hover:bg-red-800"
              >
                Respond
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
