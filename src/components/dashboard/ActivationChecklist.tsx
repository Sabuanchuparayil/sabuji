'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { queryKeys } from '@/lib/query-client';
import type { Client } from '@/types/client-detail';

type Step = { id: string; label: string; description: string; done: boolean };

export function ActivationChecklist({ clientId, client }: { clientId: string; client: Client }) {
  const apiFetch = useDashboardFetch();
  const [hasBrandVoice, setHasBrandVoice] = useState<boolean | null>(null);

  // Fetch actual social connections from Social service (not legacy connectedPlatforms)
  const { data: socialConnections = [], isLoading: connectionsLoading } = useQuery<Array<{ id: string; platform: string }>>({
    queryKey: queryKeys.socialConnections(clientId),
    queryFn: async () => {
      const r = await apiFetch(`/api/social/connections?clientId=${encodeURIComponent(clientId)}`);
      if (!r.ok) return [];
      const data = await r.json();
      return Array.isArray(data) ? data : [];
    },
    retry: 1,
    staleTime: 30_000,
  });

  useEffect(() => {
    let alive = true;
    void apiFetch(`/api/clients/${clientId}/brand-voice`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { voiceDna?: unknown } | null) => {
        if (alive) setHasBrandVoice(!!d?.voiceDna);
      })
      .catch(() => {
        if (alive) setHasBrandVoice(false);
      });
    return () => {
      alive = false;
    };
  }, [apiFetch, clientId]);

  const steps: Step[] = useMemo(() => {
    // Use actual social connections, not legacy connectedPlatforms (which is never updated)
    const connected = socialConnections.length;
    const channelsDone = connected > 0;
    const voiceDone = hasBrandVoice === true;
    const strategyDone = !!client.marketingStrategy;
    const cal = client.contentCalendar ?? [];
    const batchDone = cal.length >= 1;
    const scheduledDone = cal.some((it) => !!it.scheduledFor && !it.posted);
    return [
      {
        id: 'channel',
        label: 'Connect a channel',
        description: 'Link at least one social account or handle for this brand.',
        done: channelsDone,
      },
      {
        id: 'voice',
        label: 'Set brand voice',
        description: 'Generate Brand Voice DNA so AI matches your tone.',
        done: voiceDone,
      },
      {
        id: 'strategy',
        label: 'Confirm strategy',
        description: 'Approve or refine the 90-day marketing strategy.',
        done: strategyDone,
      },
      {
        id: 'batch',
        label: 'Generate first batch',
        description: 'Create your first AI content drafts in Studio.',
        done: batchDone,
      },
      {
        id: 'schedule',
        label: 'Schedule a post',
        description: 'Put at least one item on the calendar.',
        done: scheduledDone,
      },
    ];
  }, [client, hasBrandVoice, socialConnections]);

  const doneCount = steps.filter((s) => s.done).length;
  const onboardingComplete = (client.onboardingStatus ?? '').toLowerCase() === 'complete';
  const showGuide = !onboardingComplete || doneCount < 3;

  // Wait for both brand voice and connections to load to avoid hydration mismatch
  if (hasBrandVoice === null || connectionsLoading) return null;
  if (!showGuide || doneCount >= 5) return null;

  const progressLabel = !onboardingComplete ? 'Finish activating this brand' : 'Almost there';

  return (
    <section className="mb-8 rounded-2xl border border-indigo-200/80 dark:border-indigo-800/80 bg-gradient-to-br from-indigo-50/90 to-white dark:from-indigo-950/40 dark:to-slate-900 p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{progressLabel}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">{doneCount}/5 checklist items complete.</p>
        </div>
        <Link href={`/dashboard/${clientId}/channels`} className="text-sm font-medium text-indigo-700 dark:text-indigo-300 hover:underline">
          Channels
        </Link>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {steps.map((s) => (
          <li
            key={s.id}
            className={`rounded-xl border px-3 py-2.5 text-sm ${
              s.done
                ? 'border-emerald-200 bg-emerald-50/80 dark:border-emerald-900 dark:bg-emerald-950/30'
                : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950/60'
            }`}
          >
            <div className="flex items-center gap-2 font-medium text-slate-900 dark:text-slate-100">
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                  s.done ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                }`}
                aria-hidden
              >
                {s.done ? '✓' : '·'}
              </span>
              {s.label}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-snug">{s.description}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
