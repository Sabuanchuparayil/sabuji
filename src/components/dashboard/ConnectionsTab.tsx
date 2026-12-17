'use client';

import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { notify } from '@/lib/notify';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { toastApiError } from '@/lib/errors';
import { useConfirm } from '@/hooks/use-confirm';
import { AdAccountSelector } from './AdAccountSelector';
import { queryKeys } from '@/lib/query-client';

interface Connection {
  id: string;
  platform: string;
  accountName: string;
  accountHandle: string;
  tokenStatus: string;
  createdAt: string;
  linkedinEligibleOrganizations?: Array<{ urn: string; id: string; name: string }>;
  linkedinPostingAuthor?: string | null;
}

type ConnectMode = 'oauth' | 'bluesky';

const PLATFORMS: Array<{ id: string; label: string; connectMode?: ConnectMode }> = [
  { id: 'facebook', label: 'Facebook' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'twitter', label: 'Twitter / X' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'threads', label: 'Threads' },
  { id: 'bluesky', label: 'Bluesky', connectMode: 'bluesky' },
  { id: 'google_business', label: 'Google Business' },
  { id: 'whatsapp', label: 'WhatsApp Business' },
];

type UiPlatformRow = { id: string; hasAdapter: boolean; configured: boolean };

export function ConnectionsTab({ clientId, canEdit = true }: { clientId: string; canEdit?: boolean }) {
  const { requestConfirm, dialog } = useConfirm();
  const apiFetch = useDashboardFetch();
  const queryClient = useQueryClient();
  const [linkedinAuthorSaving, setLinkedinAuthorSaving] = useState<string | null>(null);
  const [disconnecting, setDisconnecting] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState<string | null>(null);
  const [blueskyOpen, setBlueskyOpen] = useState(false);
  const [bskyIdentifier, setBskyIdentifier] = useState('');
  const [bskyAppPassword, setBskyAppPassword] = useState('');
  const [bskyBusy, setBskyBusy] = useState(false);

  const {
    data: connections = [],
    isLoading: loading,
    error: queryErr,
  } = useQuery<Connection[]>({
    queryKey: queryKeys.socialConnections(clientId),
    queryFn: async () => {
      const r = await apiFetch(`/api/social/connections?clientId=${encodeURIComponent(clientId)}`);
      if (!r.ok) {
        const data = await r.json().catch(() => ({}));
        const base = typeof data?.error === 'string' ? data.error : `Failed to load connections (${r.status})`;
        const hint502 =
          r.status === 502 || r.status === 503
            ? " Usually means the Social microservice is down or SOCIAL_SERVICE_URL is wrong—check Railway logs for social-service."
            : "";
        if (r.status >= 500 || r.status === 502) notify.error(base);
        else if (r.status !== 401 && r.status !== 403) notify.error(base);
        const err = new Error(base + hint502) as Error & { status?: number };
        err.status = r.status;
        throw err;
      }
      const data = await r.json();
      return Array.isArray(data) ? data : [];
    },
  });

  const { data: platformRows, error: platformCfgErr } = useQuery<UiPlatformRow[]>({
    queryKey: queryKeys.socialPlatformConfig(),
    queryFn: async () => {
      const r = await apiFetch(`/api/social/connections/platform-config`);
      const dataUnknown: unknown = await r.json().catch(() => []);
      if (!r.ok) {
        const msg =
          typeof (dataUnknown as { error?: string })?.error === 'string'
            ? (dataUnknown as { error: string }).error
            : `Could not load platform config (${r.status})`;
        throw new Error(msg);
      }
      return Array.isArray(dataUnknown) ? (dataUnknown as UiPlatformRow[]) : [];
    },
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const loadError = queryErr instanceof Error ? queryErr.message : null;

  const platformRowById = useMemo(() => {
    const m = new Map<string, UiPlatformRow>();
    for (const row of platformRows ?? []) m.set(row.id, row);
    return m;
  }, [platformRows]);

  /** Fallback permissive when config hasn't loaded — avoids disabling Connect unnecessarily. */
  const connectUx = (pid: string) => {
    if (platformCfgErr || platformRows === undefined)
      return { showConnect: true as const, footnote: null as string | null };
    if (platformRows.length === 0) return { showConnect: true as const, footnote: null as string | null };
    const row = platformRowById.get(pid);
    if (!row?.hasAdapter) {
      return { showConnect: false as const, footnote: 'coming_soon' as const };
    }
    if (!row.configured) {
      return { showConnect: false as const, footnote: 'not_configured' as const };
    }
    return { showConnect: true as const, footnote: null };
  };

  const reloadConnections = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.socialConnections(clientId) });

  const patchLinkedInPostingAuthor = async (connectionId: string, urn: string | null) => {
    setLinkedinAuthorSaving(connectionId);
    try {
      const res = await apiFetch(`/api/social/connections/${connectionId}/linkedin-posting-author`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postingAuthorUrn: urn }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        notify.success(urn ? 'Posting as organization page' : 'Posting as your personal profile');
        await reloadConnections();
      } else {
        toastApiError(res.status, typeof data?.error === 'string' ? data.error : null);
      }
    } catch {
      notify.error('Could not update LinkedIn posting target');
    } finally {
      setLinkedinAuthorSaving(null);
    }
  };


  const handleConnect = async (platform: string, connectMode?: ConnectMode) => {
    if (connectMode === 'bluesky') {
      setBskyIdentifier('');
      setBskyAppPassword('');
      setBlueskyOpen(true);
      return;
    }
    try {
      const res = await apiFetch(`/api/social/connections/auth-url?platform=${platform}&clientId=${encodeURIComponent(clientId)}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toastApiError(res.status, data?.error, { retryAfter: data?.retryAfter });
        return;
      }
      const { url } = await res.json();
      window.location.href = url;
    } catch {
      notify.error('Network error starting connection');
    }
  };

  const submitBluesky = async () => {
    const identifier = bskyIdentifier.trim();
    const appPassword = bskyAppPassword.trim();
    if (!identifier || !appPassword) {
      notify.error('Enter your Bluesky handle and app password');
      return;
    }
    setBskyBusy(true);
    try {
      const res = await apiFetch('/api/social/connections/bluesky', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId, identifier, appPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        notify.success('Bluesky connected');
        setBlueskyOpen(false);
        await reloadConnections();
      } else {
        toastApiError(res.status, typeof data?.error === 'string' ? data.error : null);
      }
    } catch {
      notify.error('Network error connecting Bluesky');
    } finally {
      setBskyBusy(false);
    }
  };

  const handleRefresh = async (id: string) => {
    setRefreshing(id);
    try {
      const res = await apiFetch(`/api/social/connections/${id}/refresh`, { method: 'POST' });
      if (res.ok) {
        notify.success('Connection refreshed');
        await reloadConnections();
      } else {
        const data = await res.json().catch(() => ({}));
        toastApiError(res.status, data?.error);
      }
    } catch {
      notify.error('Could not refresh connection');
    } finally {
      setRefreshing(null);
    }
  };

  const handleDisconnect = async (id: string) => {
    const ok = await requestConfirm({
      title: 'Disconnect account',
      description: 'Disconnect this account? You will need to reconnect to publish to it again.',
      confirmLabel: 'Disconnect',
      confirmVariant: 'destructive',
    });
    if (!ok) return;
    setDisconnecting(id);
    try {
      const res = await apiFetch(`/api/social/connections/${id}`, { method: 'DELETE' });
      if (res.ok) {
        queryClient.setQueryData<Connection[]>(
          queryKeys.socialConnections(clientId),
          (prev) => (prev ?? []).filter((c) => c.id !== id),
        );
        notify.success('Account disconnected');
      } else {
        const data = await res.json().catch(() => ({}));
        toastApiError(res.status, data?.error);
      }
    } catch {
      notify.error('Network error disconnecting account');
    } finally {
      setDisconnecting(null);
    }
  };

  if (loading) {
    return (
      <>
        {dialog}
        <div className="bg-white dark:bg-slate-900 rounded-lg shadow p-6">
          <p className="text-gray-500 dark:text-slate-400">Loading connections...</p>
        </div>
      </>
    );
  }

  if (loadError) {
    return (
      <>
        {dialog}
        <div className="bg-white dark:bg-slate-900 rounded-lg shadow p-6">
        <div className="flex items-center gap-3 p-4 bg-amber-50 border border-amber-200 rounded-lg">
          <svg className="w-5 h-5 text-amber-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
          <div>
            <p className="text-sm font-medium text-amber-800">Unable to load platform connections</p>
            <p className="text-xs text-amber-800 mt-0.5 whitespace-pre-wrap">{loadError}</p>
            <button
              onClick={() => { void reloadConnections(); }}
              className="mt-2 text-xs font-medium text-amber-700 hover:text-amber-900 underline"
            >
              Try again
            </button>
          </div>
        </div>
      </div>
      </>
    );
  }

  const connectionsForPlatform = (platformId: string) =>
    connections.filter((c) => c.platform === platformId);

  return (
    <>
      {dialog}
    <div className="bg-white dark:bg-slate-900 rounded-lg shadow p-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-slate-100 mb-2">Platform connections</h2>
      <p className="text-sm text-gray-500 dark:text-slate-400 mb-6">
        Connect accounts to schedule and publish content. Connect Facebook to get both Facebook Pages and linked Instagram accounts. You can connect multiple accounts per platform when needed.
        Bluesky uses an app password (create one in Bluesky settings — never your main account password).
      </p>
      <div className="space-y-4">
        {PLATFORMS.map((p) => {
          const conns = connectionsForPlatform(p.id);
          const ux = connectUx(p.id);
          return (
            <div
              key={p.id}
              className="rounded-lg border border-gray-200 dark:border-slate-700 bg-gray-50/50 dark:bg-slate-950/50 overflow-hidden"
            >
              <div className="flex items-center justify-between px-4 py-2 border-b border-gray-100 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-medium text-gray-900 dark:text-slate-100">{p.label}</span>
                  {ux.footnote === 'not_configured' && (
                    <span className="text-[11px] text-amber-700 dark:text-amber-400/90 leading-snug">
                      OAuth keys for this channel are not set on the server yet. Ask your administrator to configure credentials.
                    </span>
                  )}
                </div>
                {canEdit && ux.showConnect && (
                  <button
                    type="button"
                    onClick={() => handleConnect(p.id, p.connectMode)}
                    className="text-sm text-blue-600 hover:underline font-medium shrink-0"
                  >
                    {conns.length ? 'Add another' : 'Connect'}
                  </button>
                )}
              </div>
              <div className="divide-y divide-gray-100 dark:divide-slate-800">
                {conns.length === 0 ? (
                  <div className="px-4 py-3 text-sm text-gray-500 dark:text-slate-400">
                    {ux.footnote === 'coming_soon' ? (
                      <span className="text-gray-400 dark:text-slate-500">Coming soon</span>
                    ) : ux.footnote === 'not_configured' ? (
                      <span className="text-gray-400 dark:text-slate-500">Connect is unavailable until the integration is configured.</span>
                    ) : (
                      'No account connected yet.'
                    )}
                  </div>
                ) : (
                  conns.map((conn) => (
                    <div key={conn.id} className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span className="text-sm text-gray-700 dark:text-slate-300 truncate">{conn.accountName}</span>
                          <span
                            className={`text-xs px-2 py-0.5 rounded shrink-0 ${
                              conn.tokenStatus === 'active'
                                ? 'bg-green-100 text-green-800'
                                : conn.tokenStatus === 'expiring_soon'
                                  ? 'bg-amber-100 text-amber-800'
                                  : conn.tokenStatus === 'expired'
                                    ? 'bg-red-100 text-red-800'
                                    : 'bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {conn.tokenStatus.replace('_', ' ')}
                          </span>
                        </div>
                        {canEdit && (
                          <div className="flex items-center gap-2 shrink-0">
                            {(conn.tokenStatus === 'expiring_soon' || conn.tokenStatus === 'expired' || conn.tokenStatus === 'unknown') && (
                              <button
                                type="button"
                                onClick={() => handleRefresh(conn.id)}
                                disabled={refreshing === conn.id}
                                className="text-sm text-indigo-600 hover:underline disabled:opacity-50"
                              >
                                {refreshing === conn.id ? 'Refreshing…' : 'Refresh token'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDisconnect(conn.id)}
                              disabled={disconnecting === conn.id}
                              className="text-sm text-red-600 hover:underline disabled:opacity-50"
                            >
                              {disconnecting === conn.id ? 'Disconnecting...' : 'Disconnect'}
                            </button>
                          </div>
                        )}
                      </div>
                      {/* Ad Account Selector for Meta platforms */}
                      {canEdit && ['facebook', 'instagram', 'meta', 'google_ads', 'tiktok_ads'].includes(conn.platform) && (
                        <AdAccountSelector
                          connectionId={conn.id}
                          connectionPlatform={conn.platform}
                          onUpdate={reloadConnections}
                        />
                      )}
                      {canEdit &&
                        conn.platform === 'linkedin' &&
                        Array.isArray(conn.linkedinEligibleOrganizations) &&
                        conn.linkedinEligibleOrganizations.length > 0 && (
                          <div className="mt-2 space-y-1">
                            <label className="text-xs font-medium text-gray-600 dark:text-slate-400">
                              LinkedIn publishing as
                            </label>
                            <select
                              className="w-full max-w-sm text-sm rounded-lg border border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 px-2 py-1.5"
                              value={
                                (() => {
                                  const raw = conn.linkedinPostingAuthor ?? "";
                                  const has = conn.linkedinEligibleOrganizations?.some((o) => o.urn === raw);
                                  return raw && has ? raw : "";
                                })()
                              }
                              disabled={linkedinAuthorSaving === conn.id}
                              onChange={(e) => {
                                const v = e.target.value;
                                void patchLinkedInPostingAuthor(conn.id, v === '' ? null : v);
                              }}
                              aria-busy={linkedinAuthorSaving === conn.id}
                            >
                              <option value="">Personal profile</option>
                              {conn.linkedinEligibleOrganizations.map((org) => (
                                <option key={org.urn} value={org.urn}>
                                  {org.name}
                                </option>
                              ))}
                            </select>
                            <p className="text-xs text-gray-500 dark:text-slate-500">
                              Requires LinkedIn scopes for organization posting. If empty after connecting, reconnect
                              LinkedIn.
                            </p>
                          </div>
                        )}
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {blueskyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" role="dialog" aria-modal="true" aria-labelledby="bluesky-dialog-title">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <h3 id="bluesky-dialog-title" className="text-lg font-semibold text-gray-900 dark:text-slate-100">Connect Bluesky</h3>
            <p className="text-sm text-gray-600 dark:text-slate-400">
              Use your handle (e.g. <code className="text-xs bg-gray-100 dark:bg-slate-800 px-1 rounded">you.bsky.social</code>) and an{' '}
              <strong>app password</strong> from Bluesky settings. Credentials are sent securely to create a session.
            </p>
            <div>
              <label className="block text-xs font-medium text-gray-500 dark:text-slate-400 mb-1">Handle</label>
              <input
                value={bskyIdentifier}
                onChange={(e) => setBskyIdentifier(e.target.value)}
                className="w-full border border-gray-200 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
                placeholder="handle.bsky.social"
                autoComplete="username"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 dark:text-slate-400 mb-1">App password</label>
              <input
                type="password"
                value={bskyAppPassword}
                onChange={(e) => setBskyAppPassword(e.target.value)}
                className="w-full border border-gray-200 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
                placeholder="xxxx-xxxx-xxxx-xxxx"
                autoComplete="current-password"
              />
            </div>
            <div className="flex flex-wrap gap-2 justify-end pt-2">
              <button
                type="button"
                onClick={() => setBlueskyOpen(false)}
                className="px-4 py-2 text-sm text-gray-700 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg"
                disabled={bskyBusy}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void submitBluesky()}
                disabled={bskyBusy}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50"
              >
                {bskyBusy ? 'Connecting…' : 'Connect'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </>
  );
}
