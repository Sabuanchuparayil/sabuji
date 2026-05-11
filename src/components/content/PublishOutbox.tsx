'use client';

import { notify } from '@/lib/notify';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { parseApiError } from '@/lib/api-error';
import type { ContentItem } from '@/components/content/ContentCalendar';

export type OutboxItem = ContentItem & { status?: string; publishError?: string | null };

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

  const out = items.filter((i) => {
    const st = (i.status ?? 'draft').toLowerCase();
    return (
      st === 'scheduled' ||
      st === 'publishing' ||
      st === 'failed' ||
      st === 'in_review' ||
      st === 'approved' ||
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

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--text-secondary)]">
        Pipeline view for scheduled, in-review, publishing, and failed posts. Use the calendar to edit captions and reschedule.
      </p>
      <ul className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900">
        {out.length === 0 ? (
          <li className="p-8 text-center text-slate-500 dark:text-slate-400">Nothing in the outbox right now.</li>
        ) : (
          out.map((it) => {
            const st = (it.status ?? 'draft').toLowerCase();
            const pill =
              st === 'failed'
                ? 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300'
                : st === 'publishing'
                  ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                  : st === 'scheduled'
                    ? 'bg-sky-100 text-sky-900 dark:bg-sky-950/50 dark:text-sky-200'
                    : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200';
            return (
              <li key={it.id} className="p-4 flex flex-col lg:flex-row lg:items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${pill}`}>
                      {st}
                    </span>
                    <span className="text-xs font-medium capitalize text-slate-700 dark:text-slate-200">{it.platform}</span>
                    {it.scheduledFor && (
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
                  {(st === 'failed' || it.publishError) && (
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
