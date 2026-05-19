'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { notify } from '@/lib/notify';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { messageFromApi, toastApiError } from '@/lib/errors';
import { useConfirm } from '@/hooks/use-confirm';
import { useAgencyMe } from '@/hooks/useAgencyMe';
import { queryKeys } from '@/lib/query-client';
import { EmptyState } from '@/components/ui/EmptyState';

const ROLES = [
  { value: 'CLIENT_VIEWER', label: 'Viewer' },
  { value: 'CLIENT_EDITOR', label: 'Editor' },
  { value: 'CLIENT_ADMIN', label: 'Admin' },
];

interface Stakeholder {
  id: string;
  email: string;
  name: string;
  role: string;
}

interface Invite {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
}

export function StakeholdersTab({ clientId, canEdit = true }: { clientId: string; canEdit?: boolean }) {
  const { requestConfirm, dialog } = useConfirm();
  const apiFetch = useDashboardFetch();
  const queryClient = useQueryClient();
  const { data: agencyMe } = useAgencyMe();
  const clientPortalEnabled = agencyMe?.agency?.clientPortalEnabled ?? null;
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('CLIENT_VIEWER');
  const [inviting, setInviting] = useState(false);
  const [inviteLink, setInviteLink] = useState<string | null>(null);

  const { data: stakeholdersData, isLoading: loading } = useQuery<{
    stakeholders: Stakeholder[];
    invites: Invite[];
  }>({
    queryKey: queryKeys.stakeholders(clientId),
    queryFn: async () => {
      const r = await apiFetch(`/api/clients/${clientId}/stakeholders`);
      if (!r.ok) {
        toastApiError(r.status, (await r.json().catch(() => ({}))).error);
        return { stakeholders: [], invites: [] };
      }
      const data = await r.json();
      return { stakeholders: data.stakeholders || [], invites: data.invites || [] };
    },
  });
  const stakeholders = stakeholdersData?.stakeholders ?? [];
  const invites = stakeholdersData?.invites ?? [];
  const fetchData = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.stakeholders(clientId) });

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setInviting(true);
    setInviteLink(null);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/stakeholders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), role: inviteRole }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify.error(messageFromApi(res.status, data?.error));
        return;
      }
      setInviteLink(data.inviteLink);
      setEmail('');
      fetchData();
    } finally {
      setInviting(false);
    }
  };

  const handleRemove = async (id: string) => {
    const ok = await requestConfirm({
      title: 'Remove stakeholder',
      description: 'Remove this stakeholder from the brand portal?',
      confirmLabel: 'Remove',
      confirmVariant: 'destructive',
    });
    if (!ok) return;
    try {
      const res = await apiFetch(`/api/clients/${clientId}/stakeholders/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toastApiError(res.status, data?.error);
        return;
      }
      fetchData();
    } catch {
      notify.error('Network error removing stakeholder');
    }
  };

  if (loading || clientPortalEnabled === null) {
    return (
      <>
        {dialog}
        <div className="text-gray-500 dark:text-slate-400">Loading…</div>
      </>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 rounded-lg shadow p-6 max-w-2xl">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-slate-100 mb-2">Brand Portal team</h2>
      <p className="text-gray-600 dark:text-slate-400 mb-6">
        Invite brand users to the portal. They can submit requirements, social handles, and brand assets. Share the invite link after creating it.
      </p>
      <p className="text-sm text-gray-500 dark:text-slate-400 mb-4">
        {clientPortalEnabled ? (
          <>
            <Link href="/portal" className="text-blue-600 hover:underline">Brand Portal</Link> (for brand users)
          </>
        ) : (
          <span className="text-gray-400 dark:text-slate-500">Brand Portal link is available when Client Portal is enabled on your plan.</span>
        )}
      </p>

      {!clientPortalEnabled && (
        <div className="mb-6 p-4 rounded-lg border border-amber-200 bg-amber-50 text-amber-950 text-sm">
          <p className="font-medium mb-1">Client Portal is not on your current plan</p>
          <p className="text-amber-900/90">
            Upgrade to Enterprise (includes Brand Portal) or add the Client Portal add-on to invite stakeholders and share progress with your clients.
          </p>
          <Link href="/dashboard/usage" className="inline-block mt-2 text-amber-900 font-medium underline hover:no-underline">
            View plans &amp; usage
          </Link>
        </div>
      )}

      {canEdit && clientPortalEnabled && (
      <form onSubmit={handleInvite} className="mb-8 p-4 bg-gray-50 dark:bg-slate-950 rounded-lg border border-gray-200 dark:border-slate-700 space-y-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Email</label>
          <input
            id="stakeholder-invite-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500"
            required
            placeholder="brand@company.com"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Role</label>
          <select
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
          >
            {ROLES.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
        </div>
        <button type="submit" disabled={inviting} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
          {inviting ? 'Creating invite…' : 'Create invite link'}
        </button>
        {inviteLink && (
          <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-sm font-medium text-green-800 mb-1">Share this link with the brand:</p>
            <input type="text" readOnly value={inviteLink} className="w-full px-2 py-1 text-sm border border-green-300 dark:border-green-800 rounded bg-white dark:bg-slate-900 text-gray-900 dark:text-slate-100" />
          </div>
        )}
      </form>
      )}

      <h3 className="font-medium text-gray-900 dark:text-slate-100 mb-2">Stakeholders</h3>
      <ul className="space-y-2 mb-6">
        {stakeholders.filter((s): s is NonNullable<typeof s> => s != null).map((s) => (
          <li key={s.id} className="flex justify-between items-center p-3 bg-gray-50 dark:bg-slate-950 rounded-lg">
            <div>
              <p className="font-medium text-gray-900 dark:text-slate-100">{s?.name ?? s?.email ?? ''}</p>
              <p className="text-sm text-gray-600 dark:text-slate-400">{s?.email ?? ''} · {(s?.role ?? '').replace('CLIENT_', '').toLowerCase()}</p>
            </div>
            {canEdit && (
            <button type="button" onClick={() => handleRemove(s.id)} className="text-sm text-red-600 hover:underline">
              Remove
            </button>
            )}
          </li>
        ))}
      </ul>

      {invites.length > 0 && (
        <>
          <h3 className="font-medium text-gray-900 dark:text-slate-100 mb-2">Pending invites</h3>
          <ul className="space-y-2">
            {invites.map((i) => (
              <li key={i.id} className="p-3 bg-amber-50 rounded-lg text-sm text-amber-800">
                {i.email} · {i.role.replace('CLIENT_', '').toLowerCase()} · expires {new Date(i.expiresAt).toLocaleDateString()}
              </li>
            ))}
          </ul>
        </>
      )}

      {stakeholders.length === 0 && invites.length === 0 && (
        <EmptyState
          embedded
          title="No stakeholders yet"
          description={
            clientPortalEnabled && canEdit
              ? 'Use the form above to invite brand users to the portal.'
              : clientPortalEnabled
                ? 'Stakeholders you invite will appear here.'
                : 'Enable Client Portal on your plan to invite brand stakeholders.'
          }
          icon={
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          }
          action={
            clientPortalEnabled && canEdit
              ? {
                  label: 'Invite team member',
                  onClick: () => document.getElementById('stakeholder-invite-email')?.focus(),
                }
              : !clientPortalEnabled
                ? { label: 'View plans', href: '/dashboard/usage' }
                : undefined
          }
        />
      )}
      {dialog}
    </div>
  );
}
