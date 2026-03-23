'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { toastApiError } from '@/lib/errors';

interface Connection {
  id: string;
  platform: string;
  accountName: string;
  accountHandle: string;
  tokenStatus: string;
  createdAt: string;
}

const PLATFORMS = [
  { id: 'facebook', label: 'Facebook', supported: true },
  { id: 'instagram', label: 'Instagram', supported: true },
  { id: 'twitter', label: 'Twitter/X', supported: false },
  { id: 'linkedin', label: 'LinkedIn', supported: false },
  { id: 'tiktok', label: 'TikTok', supported: false },
  { id: 'youtube', label: 'YouTube', supported: true },
];

export function ConnectionsTab({ clientId, canEdit = true }: { clientId: string; canEdit?: boolean }) {
  const apiFetch = useDashboardFetch();
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [disconnecting, setDisconnecting] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState<string | null>(null);

  useEffect(() => {
    setLoadError(null);
    apiFetch(`/api/social/connections?clientId=${encodeURIComponent(clientId)}`)
      .then(async (r) => {
        if (!r.ok) {
          const data = await r.json().catch(() => ({}));
          const base = typeof data?.error === 'string' ? data.error : `Failed to load connections (${r.status})`;
          const hint502 =
            r.status === 502 || r.status === 503
              ? " Usually means the Social microservice is down or SOCIAL_SERVICE_URL is wrong—check Railway logs for social-service."
              : "";
          const msg = base + hint502;
          if (r.status === 401 || r.status === 403) {
            setLoadError(msg);
          } else if (r.status >= 500 || r.status === 502) {
            setLoadError(msg);
            toast.error(base);
          } else {
            toast.error(base);
          }
          return [];
        }
        return r.json();
      })
      .then(setConnections)
      .catch((err) => {
        toast.error('Network error loading connections');
        console.error('[ConnectionsTab] fetch error:', err);
        setLoadError('Could not reach the app. Check your network, then use Try again below.');
        setConnections([]);
      })
      .finally(() => setLoading(false));
  }, [clientId, apiFetch]);

  const handleConnect = async (platform: string) => {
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
      toast.error('Network error starting connection');
    }
  };

  const handleRefresh = async (id: string) => {
    setRefreshing(id);
    try {
      const res = await apiFetch(`/api/social/connections/${id}/refresh`, { method: 'POST' });
      if (res.ok) {
        toast.success('Connection refreshed');
        const listRes = await apiFetch(`/api/social/connections?clientId=${encodeURIComponent(clientId)}`);
        if (listRes.ok) setConnections(await listRes.json());
      } else {
        const data = await res.json().catch(() => ({}));
        toastApiError(res.status, data?.error);
      }
    } catch {
      toast.error('Could not refresh connection');
    } finally {
      setRefreshing(null);
    }
  };

  const handleDisconnect = async (id: string) => {
    if (!confirm('Disconnect this account? You will need to reconnect to publish to it again.')) return;
    setDisconnecting(id);
    try {
      const res = await apiFetch(`/api/social/connections/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setConnections((prev) => prev.filter((c) => c.id !== id));
        toast.success('Account disconnected');
      } else {
        const data = await res.json().catch(() => ({}));
        toastApiError(res.status, data?.error);
      }
    } catch {
      toast.error('Network error disconnecting account');
    } finally {
      setDisconnecting(null);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <p className="text-gray-500">Loading connections...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center gap-3 p-4 bg-amber-50 border border-amber-200 rounded-lg">
          <svg className="w-5 h-5 text-amber-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
          <div>
            <p className="text-sm font-medium text-amber-800">Unable to load platform connections</p>
            <p className="text-xs text-amber-800 mt-0.5 whitespace-pre-wrap">{loadError}</p>
            <button
              onClick={() => { setLoading(true); setLoadError(null); apiFetch(`/api/social/connections?clientId=${encodeURIComponent(clientId)}`).then(async (r) => { if (!r.ok) { const d = await r.json().catch(() => ({})); setLoadError(typeof d?.error === 'string' ? d.error : `Error ${r.status}`); return []; } return r.json(); }).then(setConnections).catch(() => setConnections([])).finally(() => setLoading(false)); }}
              className="mt-2 text-xs font-medium text-amber-700 hover:text-amber-900 underline"
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const connectionsForPlatform = (platformId: string) =>
    connections.filter((c) => c.platform === platformId);

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-2">Platform connections</h2>
      <p className="text-sm text-gray-500 mb-6">
        Connect accounts to schedule and publish content. Connect Facebook to get both Facebook Pages and linked Instagram accounts. You can connect multiple accounts per platform when needed.
      </p>
      <div className="space-y-4">
        {PLATFORMS.map((p) => {
          const conns = connectionsForPlatform(p.id);
          return (
            <div
              key={p.id}
              className="rounded-lg border border-gray-200 bg-gray-50/50 overflow-hidden"
            >
              <div className="flex items-center justify-between px-4 py-2 border-b border-gray-100 bg-white/60">
                <span className="font-medium text-gray-900">{p.label}</span>
                {p.supported && canEdit && (
                  <button
                    type="button"
                    onClick={() => handleConnect(p.id)}
                    className="text-sm text-blue-600 hover:underline font-medium"
                  >
                    {conns.length ? 'Add another' : 'Connect'}
                  </button>
                )}
              </div>
              <div className="divide-y divide-gray-100">
                {conns.length === 0 ? (
                  <div className="px-4 py-3 text-sm text-gray-500">
                    {p.supported ? 'No account connected yet.' : <span className="text-gray-400">Coming soon</span>}
                  </div>
                ) : (
                  conns.map((conn) => (
                    <div key={conn.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="text-sm text-gray-700 truncate">{conn.accountName}</span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded shrink-0 ${
                            conn.tokenStatus === 'active'
                              ? 'bg-green-100 text-green-800'
                              : conn.tokenStatus === 'expiring_soon'
                                ? 'bg-amber-100 text-amber-800'
                                : conn.tokenStatus === 'expired'
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-gray-100 text-gray-600'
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
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
