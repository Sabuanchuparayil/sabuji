'use client';

import { useEffect, useState } from 'react';
import { notify } from '@/lib/notify';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';

const PLATFORMS = [
  { id: 'twitter', label: 'Twitter/X', icon: '𝕏' },
  { id: 'tiktok', label: 'TikTok', icon: '♪' },
  { id: 'linkedin', label: 'LinkedIn', icon: 'in' },
  { id: 'instagram', label: 'Instagram', icon: '📷' },
  { id: 'facebook', label: 'Facebook', icon: 'f' },
];

interface Integration {
  id: string;
  platform: string;
  isActive: boolean;
  accountHandle?: string;
  expiresAt?: string;
  lastSyncedAt?: string;
  createdAt: string;
}

interface SocialIntegrationsProps {
  agencyId: string;
}

export function SocialIntegrations({ agencyId }: SocialIntegrationsProps) {
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [selectedPlatform, setSelectedPlatform] = useState('');
  const [formData, setFormData] = useState({ apiKey: '', apiSecret: '', accountHandle: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchIntegrations();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agencyId]);

  const fetchIntegrations = async () => {
    try {
      const res = await fetch(`/api/admin/agencies/${agencyId}/social-integrations`);
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      setIntegrations(data);
    } catch (error) {
      notify.error('Failed to load social integrations');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddIntegration = async () => {
    if (!selectedPlatform || !formData.apiKey) {
      notify.error('Platform and API Key are required');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/agencies/${agencyId}/social-integrations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: selectedPlatform,
          apiKey: formData.apiKey,
          apiSecret: formData.apiSecret,
          accountHandle: formData.accountHandle,
          reason: 'Added via admin dashboard',
        }),
      });

      if (!res.ok) throw new Error('Failed to save');
      notify.success('Integration added successfully');
      setShowModal(false);
      setFormData({ apiKey: '', apiSecret: '', accountHandle: '' });
      await fetchIntegrations();
    } catch (error) {
      notify.error('Failed to add integration');
      console.error(error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteIntegration = async (integrationId: string) => {
    if (!confirm('Are you sure? This will remove the integration.')) return;

    try {
      const res = await fetch(`/api/admin/agencies/${agencyId}/social-integrations/${integrationId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Deleted via admin dashboard' }),
      });

      if (!res.ok) throw new Error('Failed to delete');
      notify.success('Integration removed');
      await fetchIntegrations();
    } catch (error) {
      notify.error('Failed to delete integration');
      console.error(error);
    }
  };

  if (loading) return <div className="flex justify-center p-8"><Spinner /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Social Media Integrations</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">Manage API keys and platform connections</p>
        </div>
        <Button onClick={() => { setShowModal(true); setSelectedPlatform(''); }}>
          + Add Integration
        </Button>
      </div>

      <div className="grid gap-4">
        {PLATFORMS.map((platform) => {
          const integration = integrations.find((i) => i.platform === platform.id);
          return (
            <div key={platform.id} className="border rounded-lg p-4 dark:border-slate-700">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-slate-100 dark:bg-slate-800 rounded flex items-center justify-center text-lg">
                    {platform.icon}
                  </div>
                  <div>
                    <p className="font-medium">{platform.label}</p>
                    {integration ? (
                      <>
                        <p className="text-xs text-slate-500">
                          {integration.accountHandle ? `@${integration.accountHandle}` : 'Connected'}
                        </p>
                        {integration.expiresAt && (
                          <p className="text-xs text-amber-600">
                            Expires: {new Date(integration.expiresAt).toLocaleDateString()}
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="text-xs text-slate-500">Not connected</p>
                    )}
                  </div>
                </div>
                {integration ? (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => handleDeleteIntegration(integration.id)}
                  >
                    Remove
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => { setSelectedPlatform(platform.id); setShowModal(true); }}
                  >
                    Connect
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Add Social Integration">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Platform</label>
            <select
              value={selectedPlatform}
              onChange={(e) => setSelectedPlatform(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg dark:bg-slate-800 dark:border-slate-700"
            >
              <option value="">Select a platform...</option>
              {PLATFORMS.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">API Key</label>
            <Input
              type="password"
              value={formData.apiKey}
              onChange={(e) => setFormData({ ...formData, apiKey: e.target.value })}
              placeholder="Enter API key"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">API Secret (if needed)</label>
            <Input
              type="password"
              value={formData.apiSecret}
              onChange={(e) => setFormData({ ...formData, apiSecret: e.target.value })}
              placeholder="Enter API secret (optional)"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Account Handle</label>
            <Input
              value={formData.accountHandle}
              onChange={(e) => setFormData({ ...formData, accountHandle: e.target.value })}
              placeholder="@username (optional)"
            />
          </div>

          <div className="flex gap-3 justify-end pt-4">
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button onClick={handleAddIntegration} disabled={submitting}>
              {submitting ? <Spinner /> : 'Save Integration'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
