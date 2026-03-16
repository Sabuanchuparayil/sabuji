'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { messageFromApi } from '@/lib/errors';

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
  { id: 'tiktok', label: 'TikTok', supported: true },
  { id: 'youtube', label: 'YouTube', supported: true },
];

export function ConnectionsTab({ clientId, canEdit = true }: { clientId: string; canEdit?: boolean }) {
  const apiFetch = useDashboardFetch();
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(true);
  const [disconnecting, setDisconnecting] = useState<string | null>(null);

  useEffect(() => {
    apiFetch(`/api/social/connections?clientId=${encodeURIComponent(clientId)}`)
      .then((r) => {
        if (!r.ok) {
          if (r.status !== 401) toast.error(`Failed to load connections (${r.status})`);
          return [];
        }
        return r.json();
      })
      .then(setConnections)
      .catch((err) => {
        toast.error('Network error loading connections');
        console.error('[ConnectionsTab] fetch error:', err);
        setConnections([]);
      })
      .finally(() => setLoading(false));
  }, [clientId, apiFetch]);

  const handleConnect = async (platform: string) => {
    const res = await apiFetch(`/api/social/connections/auth-url?platform=${platform}&clientId=${encodeURIComponent(clientId)}`);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(messageFromApi(res.status, data?.error));
      return;
    }
    const { url } = await res.json();
    window.location.href = url;
  };

  const handleDisconnect = async (id: string) => {
    if (!confirm('Disconnect this account? You will need to reconnect to publish to it again.')) return;
    setDisconnecting(id);
    try {
      const res = await apiFetch(`/api/social/connections/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setConnections((prev) => prev.filter((c) => c.id !== id));
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(messageFromApi(res.status, data?.error));
      }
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

  const byPlatform = new Map(connections.map((c) => [c.platform, c]));

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-2">Platform connections</h2>
      <p className="text-sm text-gray-500 mb-6">
        Connect accounts to schedule and publish content. Connect Facebook to get both Facebook Pages and linked Instagram accounts.
      </p>
      <div className="space-y-4">
        {PLATFORMS.map((p) => {
          const conn = byPlatform.get(p.id);
          return (
            <div
              key={p.id}
              className="flex items-center justify-between py-3 px-4 rounded-lg border border-gray-200 bg-gray-50/50"
            >
              <div className="flex items-center gap-3">
                <span className="font-medium text-gray-900">{p.label}</span>
                {conn ? (
                  <>
                    <span className="text-sm text-gray-600">{conn.accountName}</span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded ${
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
                  </>
                ) : (
                  !p.supported && <span className="text-xs text-gray-400">Coming soon</span>
                )}
              </div>
              <div>
                {conn ? (
                  canEdit && (
                  <button
                    type="button"
                    onClick={() => handleDisconnect(conn.id)}
                    disabled={disconnecting === conn.id}
                    className="text-sm text-red-600 hover:underline disabled:opacity-50"
                  >
                    {disconnecting === conn.id ? 'Disconnecting...' : 'Disconnect'}
                  </button>
                  )
                ) : p.supported && canEdit ? (
                  <button
                    type="button"
                    onClick={() => handleConnect(p.id)}
                    className="text-sm text-blue-600 hover:underline font-medium"
                  >
                    Connect
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
