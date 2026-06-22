'use client';

import { logBackgroundError } from '@/lib/log-background-error';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { notify } from '@/lib/notify';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { parseApiError } from '@/lib/api-error';
import { queryKeys } from '@/lib/query-client';
import type { ContentItem } from '@/components/content/ContentCalendar';

export type OutboxItem = ContentItem & {
  status?: string;
  publishError?: string | null;
  posted?: boolean;
  postedAt?: string | null;
  connectionId?: string | null;
};

export function PublishOutbox({
  clientId,
  items,
  onRefresh,
}: {
  clientId: string;
  items: OutboxItem[];
  onRefresh: () => void;
}) {
  const apiFetch = useDashboardFetch();

  const { data: connections = [] } = useQuery<Array<{ id: string; platform: string; accountName?: string }>>({
    queryKey: queryKeys.socialConnections(clientId),
    queryFn: async () => {
      const r = await apiFetch(`/api/social/connections?clientId=${encodeURIComponent(clientId)}`);
      if (!r.ok) return [];
      const data = await r.json();
      return Array.isArray(data) ? data : [];
    },
    staleTime: 60_000,
  });
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());

  const out = items.filter((i) => {
    const st = (i.status ?? 'draft').toLowerCase();
    return (
      st === 'scheduled' ||
      st === 'publishing' ||
      st === 'failed' ||
      st === 'in_review' ||
      st === 'approved' ||
      st === 'posted' ||
      st === 'published' ||
      i.posted === true ||
      !!(i.publishError && i.publishError.trim())
    );
  });

  const setDraft = async (contentId: string) => {
    try {
      const res = await apiFetch(`/api/clients/${clientId}/content/${contentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'draft', publishError: null }),
      });
      if (res.ok) {
        notify.success('Moved back to drafts');
        onRefresh();
      } else {
        const data = await res.json().catch(() => ({}));
        notify.error(parseApiError(res, data));
      }
    } catch {
      notify.error('Could not update item');
    }
  };

  const copyForManualPost = async (item: OutboxItem) => {
    const text = [item.title, item.caption].filter(Boolean).join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      notify.success('Caption copied! Open the app and paste to post manually.');
    } catch {
      notify.error('Could not copy to clipboard');
    }
  };

  const queuePublish = async (item: OutboxItem, opts?: { resetFirst?: boolean }) => {
    const connId = item.connectionId || connections?.find((c) => c.platform === item.platform)?.id;
    if (!connId) {
      notify.error(`No ${item.platform} connection found. Use "Copy & post" to publish manually, or reconnect the channel.`);
      return;
    }
    setBusyIds((s) => new Set(s).add(item.id));
    try {
      if (opts?.resetFirst) {
        const resetRes = await apiFetch(`/api/clients/${clientId}/content/${item.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'scheduled', posted: false, publishError: null }),
        });
        if (!resetRes.ok) {
          const data = await resetRes.json().catch(() => ({}));
          notify.error(parseApiError(resetRes, data));
          return;
        }
      } else {
        await apiFetch(`/api/clients/${clientId}/content/${item.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'publishing', publishError: null }),
        }).catch((e) => logBackgroundError("background", e));
      }
      const res = await apiFetch('/api/social/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contentItemId: item.id, connectionId: connId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        notify.success(opts?.resetFirst ? 'Republish queued' : 'Retry queued');
        onRefresh();
      } else {
        notify.error(parseApiError(res, data));
      }
    } catch {
      notify.error('Could not queue publish');
    } finally {
      setBusyIds((s) => { const n = new Set(s); n.delete(item.id); return n; });
    }
  };

  const isPosted = (st: string, item: OutboxItem) =>
    st === 'posted' || st === 'published' || item.posted === true;

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--text-secondary)]">
        Pipeline view for scheduled, in-review, publishing, published, and failed posts.{' '}
        <Link href={`/dashboard/${clientId}/studio`} className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium">
          Open calendar
        </Link>{' '}
        to edit captions and reschedule.
      </p>
      <ul className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900">
        {out.length === 0 ? (
          <li className="p-8 text-center text-slate-500 dark:text-slate-400">
            Nothing in the outbox right now.{' '}
            <Link href={`/dashboard/${clientId}/studio`} className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium">
              Create or schedule posts in the calendar
            </Link>
            .
          </li>
        ) : (
          out.map((it) => {
            const st = (it.status ?? 'draft').toLowerCase();
            const posted = isPosted(st, it);
            const pill = posted
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
              : st === 'failed'
                ? 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300'
                : st === 'publishing'
                  ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200 animate-pulse'
                  : st === 'scheduled'
                    ? 'bg-sky-100 text-sky-900 dark:bg-sky-950/50 dark:text-sky-200'
                    : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200';
            return (
              <li key={it.id} className="p-4 flex flex-col lg:flex-row lg:items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${pill}`}>
                      {posted ? 'published' : st}
                    </span>
                    <span className="text-xs font-medium capitalize text-slate-700 dark:text-slate-200">{it.platform}</span>
                    {posted && it.postedAt && (
                      <span className="text-xs text-[var(--text-secondary)]">
                        Published {new Date(it.postedAt).toLocaleString()}
                      </span>
                    )}
                    {!posted && it.scheduledFor && (
                      <span className="text-xs text-[var(--text-secondary)]">
                        {new Date(it.scheduledFor).toLocaleString()}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{it.title || 'Untitled'}</p>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-3 whitespace-pre-wrap">{it.caption}</p>
                  {it.publishError && (
                    <p className="text-xs text-red-700 dark:text-red-400 mt-2 whitespace-pre-wrap">{it.publishError}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  {posted && (
                    <button
                      type="button"
                      disabled={busyIds.has(it.id)}
                      onClick={() => void queuePublish(it, { resetFirst: true })}
                      className="text-xs px-3 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {busyIds.has(it.id) ? 'Republishing...' : 'Republish'}
                    </button>
                  )}
                  {(st === 'failed' || it.publishError) && !posted && (
                    <>
                      <button
                        type="button"
                        disabled={busyIds.has(it.id)}
                        onClick={() => void queuePublish(it)}
                        className="text-xs px-3 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {busyIds.has(it.id) ? 'Retrying...' : 'Retry'}
                      </button>
                      <Link
                        href={`/dashboard/${clientId}/studio?highlight=${encodeURIComponent(it.id)}`}
                        className="text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center"
                      >
                        Edit in calendar
                      </Link>
                    </>
                  )}
                  {(st === 'scheduled' || st === 'failed' || it.publishError) && !posted && (
                    <button
                      type="button"
                      onClick={() => void copyForManualPost(it)}
                      className="text-xs px-3 py-1.5 rounded-lg border border-indigo-300 dark:border-indigo-600 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                      title="Copy caption to clipboard and post manually on the platform"
                    >
                      Copy &amp; post
                    </button>
                  )}
                  {(posted || st === 'failed' || it.publishError) && (
                    <button
                      type="button"
                      onClick={() => void setDraft(it.id)}
                      className="text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      Back to draft
                    </button>
                  )}
                </div>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
