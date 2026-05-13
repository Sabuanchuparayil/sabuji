'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { notify } from '@/lib/notify';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { toastApiError } from '@/lib/errors';
import { queryKeys } from '@/lib/query-client';

interface ApprovalRequest {
  id: string;
  contentId: string | null;
  campaignId: string | null;
  type: string;
  status: string;
  requestedBy: string;
  createdAt: string;
}

interface PendingApprovalsProps {
  clientId: string;
  onUpdated?: () => void;
  canEdit?: boolean;
}

export function PendingApprovals({ clientId, onUpdated, canEdit = true }: PendingApprovalsProps) {
  const apiFetch = useDashboardFetch();
  const queryClient = useQueryClient();
  const [actionId, setActionId] = useState<string | null>(null);

  const { data: list = [], isLoading: loading } = useQuery<ApprovalRequest[]>({
    queryKey: queryKeys.approvals(clientId),
    queryFn: async () => {
      const r = await apiFetch(`/api/clients/${clientId}/approvals`);
      if (!r.ok) {
        toastApiError(r.status, (await r.json().catch(() => ({}))).error);
        return [];
      }
      const data = await r.json();
      const rows = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
      return rows.filter((a: ApprovalRequest) => a.status === 'pending');
    },
  });

  const handleReview = async (id: string, status: 'approved' | 'rejected') => {
    setActionId(id);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/approvals/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        queryClient.setQueryData<ApprovalRequest[]>(
          queryKeys.approvals(clientId),
          (prev) => (prev ?? []).filter((a) => a.id !== id),
        );
        notify.success(`Approval ${status}`);
        onUpdated?.();
      } else {
        const data = await res.json().catch(() => ({}));
        toastApiError(res.status, data?.error);
      }
    } catch {
      notify.error('Network error processing approval');
    } finally {
      setActionId(null);
    }
  };

  if (loading || list.length === 0) return null;

  return (
    <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg p-4 mb-4">
      <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-100 mb-2">Pending approvals</h3>
      <ul className="space-y-2">
        {list.map((a) => (
          <li key={a.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-amber-800 dark:text-amber-200">
                {a.type === 'content_publish' && a.contentId ? `Content publish (${a.contentId.slice(0, 8)}…)` : a.type}
              </span>
              {a.type === 'content_publish' && a.contentId && (
                <Link
                  href={`/dashboard/${clientId}?tab=studio&highlight=${encodeURIComponent(a.contentId)}`}
                  className="text-indigo-600 hover:underline text-xs font-medium w-fit"
                >
                  View in Studio →
                </Link>
              )}
            </div>
            {canEdit && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleReview(a.id, 'approved')}
                disabled={actionId === a.id}
                className="px-2 py-1 bg-emerald-600 text-white rounded text-xs font-medium hover:bg-emerald-700 disabled:opacity-50"
              >
                Approve
              </button>
              <button
                type="button"
                onClick={() => handleReview(a.id, 'rejected')}
                disabled={actionId === a.id}
                className="px-2 py-1 bg-gray-600 dark:bg-slate-600 text-white rounded text-xs font-medium hover:bg-gray-700 dark:hover:bg-slate-500 disabled:opacity-50"
              >
                Reject
              </button>
            </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
