'use client';

import { useState } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import type { Client } from '@/types/client-detail';

export function DeleteClientModal({ client, onDeleted, onClose, apiFetch }: { client: Client; onDeleted: () => void; onClose: () => void; apiFetch: (url: string, init?: RequestInit) => Promise<Response> }) {
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const canConfirm = confirmText.toLowerCase() === client.businessName.toLowerCase();

  const handleDelete = async () => {
    if (!canConfirm) return;
    setDeleting(true);
    setError('');
    try {
      const res = await apiFetch(`/api/clients/${client.id}`, { method: 'DELETE' });
      if (!res.ok) { const d = await res.json().catch(() => ({})); setError(d.error || 'Failed to delete'); return; }
      onDeleted();
    } catch { setError('Network error'); } finally { setDeleting(false); }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title="Delete brand"
      maxWidth="max-w-md"
      actions={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={!canConfirm || deleting}
            className="px-5 py-2 text-sm font-medium text-white bg-rose-600 rounded-xl hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {deleting ? 'Deleting...' : 'Delete permanently'}
          </button>
        </>
      }
    >
      <div className="w-12 h-12 bg-rose-100 rounded-xl flex items-center justify-center mx-auto mb-4">
        <svg className="w-6 h-6 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </div>
      <p className="text-sm text-slate-500 text-center mb-1">
        This will permanently delete <strong className="text-slate-800">{client.businessName}</strong> and all associated data including strategies, content, creatives, and analytics.
      </p>
      <p className="text-sm text-rose-600 text-center font-medium mb-4">This action cannot be undone.</p>
      {error && <div className="p-3 bg-rose-50 text-rose-600 text-sm rounded-xl border border-rose-200 mb-4">{error}</div>}
      <label className="block text-sm font-medium text-slate-700 mb-1">
        Type <strong>&quot;{client.businessName}&quot;</strong> to confirm
      </label>
      <input
        type="text"
        value={confirmText}
        onChange={(e) => setConfirmText(e.target.value)}
        placeholder={client.businessName}
        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
      />
    </Dialog>
  );
}
