'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { queryKeys } from '@/lib/query-client';
import type { Client } from '@/types/client-detail';

type StepStatus = 'completed' | 'current' | 'locked';

type Step = {
  id: string;
  label: string;
  description: string;
  done: boolean;
  href: string;
  status: StepStatus;
};

export function ActivationChecklist({ clientId, client }: { clientId: string; client: Client }) {
  const apiFetch = useDashboardFetch();
  const [hasBrandVoice, setHasBrandVoice] = useState<boolean | null>(null);
  const [dismissed, setDismissed] = useState(false);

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
    const connected = socialConnections.length;
    const channelsDone = connected > 0;
    const voiceDone = hasBrandVoice === true;
    const strategyDone = !!client.marketingStrategy;
    const cal = client.contentCalendar ?? [];
    const batchDone = cal.length >= 1;
    const scheduledDone = cal.some((it) => !!it.scheduledFor && !it.posted);
    const base = `/dashboard/${clientId}`;
    const raw = [
      {
        id: 'channel',
        label: 'Connect a channel',
        description: 'Link at least one social account for publishing.',
        done: channelsDone,
        href: `${base}/channels`,
      },
      {
        id: 'voice',
        label: 'Set brand voice',
        description: 'Generate Brand Voice DNA so AI matches your tone.',
        done: voiceDone,
        href: `${base}/strategy/voice`,
      },
      {
        id: 'strategy',
        label: 'Confirm strategy',
        description: 'Approve or refine the 90-day marketing strategy.',
        done: strategyDone,
        href: `${base}/strategy`,
      },
      {
        id: 'batch',
        label: 'Generate first batch',
        description: 'Create your first AI content drafts in Studio.',
        done: batchDone,
        href: `${base}/studio`,
      },
      {
        id: 'schedule',
        label: 'Schedule a post',
        description: 'Put at least one item on the calendar with a date & time.',
        done: scheduledDone,
        href: `${base}/studio`,
      },
    ];
    const firstIncomplete = raw.findIndex((s) => !s.done);
    return raw.map((s, index) => {
      let status: StepStatus = 'completed';
      if (!s.done) {
        status = firstIncomplete === index ? 'current' : 'locked';
      }
      return { ...s, status };
    });
  }, [client, clientId, hasBrandVoice, socialConnections]);

  const doneCount = steps.filter((s) => s.done).length;
  const allDone = doneCount >= 5;

  if (hasBrandVoice === null || connectionsLoading || dismissed) return null;
  if (allDone) {
    return (
      <section className="mb-8 rounded-2xl border border-emerald-200/80 dark:border-emerald-800/80 bg-gradient-to-br from-emerald-50/90 to-white dark:from-emerald-950/40 dark:to-slate-900 p-6 shadow-sm">
        <h2 className="text-base font-semibold text-emerald-900 dark:text-emerald-100">Brand activated</h2>
        <p className="text-sm text-emerald-800/90 dark:text-emerald-300/90 mt-1">
          You&apos;re ready to publish. Try a{' '}
          <Link href={`/dashboard/${clientId}/channels/campaign-planner`} className="font-medium underline hover:no-underline">
            campaign
          </Link>{' '}
          or keep scheduling in{' '}
          <Link href={`/dashboard/${clientId}/studio`} className="font-medium underline hover:no-underline">
            Studio
          </Link>
          .
        </p>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="mt-3 text-xs text-emerald-700 dark:text-emerald-400 hover:underline"
        >
          Dismiss
        </button>
      </section>
    );
  }

  const progressPct = Math.round((doneCount / steps.length) * 100);
  const milestones = [0, 20, 40, 60, 80, 100];

  return (
    <section className="mb-8 rounded-2xl border border-indigo-200/80 dark:border-indigo-800/80 bg-gradient-to-br from-indigo-50/90 to-white dark:from-indigo-950/40 dark:to-slate-900 p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Activate this brand</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {doneCount} of {steps.length} completed · {progressPct}%
          </p>
          <div className="mt-2">
            <div className="h-2.5 w-full max-w-md rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div
                className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="mt-1.5 flex w-full max-w-md justify-between text-[10px] font-medium text-slate-500 dark:text-slate-400">
              {milestones.map((m) => (
                <span key={m} className={progressPct >= m ? 'text-indigo-600 dark:text-indigo-300' : ''}>
                  {m}%
                </span>
              ))}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
        >
          Dismiss
        </button>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {steps.map((s, index) => {
          const cardClass =
            s.status === 'completed'
              ? 'border-emerald-200 bg-emerald-50/80 dark:border-emerald-900 dark:bg-emerald-950/30'
              : s.status === 'current'
                ? 'border-indigo-400 bg-indigo-50 ring-2 ring-indigo-200 dark:border-indigo-500 dark:bg-indigo-950/50 dark:ring-indigo-800 hover:shadow-md'
                : 'border-slate-200 bg-slate-50/80 opacity-70 cursor-not-allowed dark:border-slate-800 dark:bg-slate-950/40';
          const inner = (
            <>
              <div className="flex items-center gap-2 font-medium text-slate-900 dark:text-slate-100">
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                    s.status === 'completed'
                      ? 'bg-emerald-500 text-white'
                      : s.status === 'current'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
                  }`}
                  aria-hidden
                >
                  {s.status === 'completed' ? '✓' : index + 1}
                </span>
                {s.label}
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-snug">{s.description}</p>
              <p className="mt-2 text-[10px] font-semibold uppercase tracking-wide">
                {s.status === 'completed' && (
                  <span className="text-emerald-700 dark:text-emerald-400">Completed</span>
                )}
                {s.status === 'current' && (
                  <span className="text-indigo-700 dark:text-indigo-300">Recommended next</span>
                )}
                {s.status === 'locked' && (
                  <span className="text-slate-500 dark:text-slate-500">Locked — finish previous step</span>
                )}
              </p>
            </>
          );
          return (
            <li key={s.id}>
              {s.status === 'locked' ? (
                <div className={`block rounded-xl border px-3 py-2.5 text-sm ${cardClass}`} aria-disabled="true">
                  {inner}
                </div>
              ) : (
                <Link href={s.href} className={`block rounded-xl border px-3 py-2.5 text-sm transition ${cardClass}`}>
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
