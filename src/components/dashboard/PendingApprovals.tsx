'use client';

import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { toastApiError } from '@/lib/errors';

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
  const [list, setList] = useState<ApprovalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);

  useEffect(() => {
    apiFetch(`/api/clients/${clientId}/approvals`)
      .then(async (r) => {
        if (!r.ok) { toastApiError(r.status, (await r.json().catch(() => ({}))).error); return []; }
        return r.json();
      })
      .then((data) => {
        const rows = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
        setList(rows.filter((a: ApprovalRequest) => a.status === 'pending'));
      })
      .catch(() => { toast.error('Network error loading approvals'); setList([]); })
      .finally(() => setLoading(false));
  }, [clientId, apiFetch]);

  const handleReview = async (id: string, status: 'approved' | 'rejected') => {
    setActionId(id);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/approvals/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setList((prev) => prev.filter((a) => a.id !== id));
        toast.success(`Approval ${status}`);
        onUpdated?.();
      } else {
        const data = await res.json().catch(() => ({}));
        toastApiError(res.status, data?.error);
      }
    } catch {
      toast.error('Network error processing approval');
    } finally {
      setActionId(null);
    }
  };

  if (loading || list.length === 0) return null;

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
      <h3 className="text-sm font-semibold text-amber-900 mb-2">Pending approvals</h3>
      <ul className="space-y-2">
        {list.map((a) => (
          <li key={a.id} className="flex items-center justify-between gap-4 text-sm">
            <span className="text-amber-800">
              {a.type === 'content_publish' && a.contentId ? `Content publish (${a.contentId.slice(0, 8)}…)` : a.type}
            </span>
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
                className="px-2 py-1 bg-gray-600 text-white rounded text-xs font-medium hover:bg-gray-700 disabled:opacity-50"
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
