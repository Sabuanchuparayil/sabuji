'use client';

import { useEffect, useState } from 'react';
import { notify } from '@/lib/notify';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';

interface Webhook {
  id: string;
  name: string;
  url: string;
  platform: string;
  isActive: boolean;
  eventTypes: string;
  createdAt: string;
  logs?: Array<{ statusCode?: number; error?: string; createdAt: string }>;
}

interface WebhookManagementProps {
  agencyId: string;
}

export function WebhookManagement({ agencyId }: WebhookManagementProps) {
  const [webhooks, setWebhooks] = useState<Webhook[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [selectedWebhook, setSelectedWebhook] = useState<Webhook | null>(null);
  const [formData, setFormData] = useState({ name: '', url: '', platform: 'webhook' });
  const [submitting, setSubmitting] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);

  useEffect(() => {
    fetchWebhooks();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agencyId]);

  const fetchWebhooks = async () => {
    try {
      const res = await fetch(`/api/admin/agencies/${agencyId}/webhooks`);
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      setWebhooks(data);
    } catch (error) {
      notify.error('Failed to load webhooks');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleTestWebhook = async (webhookId: string) => {
    setTestingId(webhookId);
    try {
      const res = await fetch(`/api/admin/agencies/${agencyId}/webhooks/${webhookId}/test`, {
        method: 'POST',
      });
      const data = await res.json();
      if (res.ok) {
        notify.success(`Webhook test sent (HTTP ${data.statusCode})`);
      } else {
        notify.error(`Webhook test failed: ${data.details}`);
      }
    } catch (error) {
      notify.error('Failed to test webhook');
      console.error(error);
    } finally {
      setTestingId(null);
    }
  };

  const handleDeleteWebhook = async (webhookId: string) => {
    if (!confirm('Delete this webhook?')) return;

    try {
      const res = await fetch(`/api/admin/agencies/${agencyId}/webhooks/${webhookId}`, {
        method: 'DELETE',
      });

      if (!res.ok) throw new Error('Failed to delete');
      notify.success('Webhook deleted');
      await fetchWebhooks();
    } catch (error) {
      notify.error('Failed to delete webhook');
      console.error(error);
    }
  };


  const handleSaveWebhook = async () => {
    if (!formData.name || !formData.url || !formData.platform) {
      notify.error('Name, URL, and platform are required');
      return;
    }

    setSubmitting(true);
    try {
      if (selectedWebhook) {
        // Update existing webhook
        const res = await fetch(`/api/admin/agencies/${agencyId}/webhooks/${selectedWebhook.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...formData,
            eventTypes: ['test'], // Default events
            reason: 'Updated via admin dashboard',
          }),
        });

        if (!res.ok) throw new Error('Failed to update');
        notify.success('Webhook updated successfully');
      } else {
        // Create new webhook
        const res = await fetch(`/api/admin/agencies/${agencyId}/webhooks`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...formData,
            eventTypes: ['test'], // Default events
            reason: 'Created via admin dashboard',
          }),
        });

        if (!res.ok) throw new Error('Failed to create');
        notify.success('Webhook created successfully');
      }

      setShowModal(false);
      setFormData({ name: '', url: '', platform: 'webhook' });
      setSelectedWebhook(null);
      await fetchWebhooks();
    } catch (error) {
      notify.error(selectedWebhook ? 'Failed to update webhook' : 'Failed to create webhook');
      console.error(error);
    } finally {
      setSubmitting(false);
    }
  };

    if (loading) return <div className="flex justify-center p-8"><Spinner /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Webhook Management</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">Manage webhooks and integrations</p>
        </div>
        <Button onClick={() => { setShowModal(true); setSelectedWebhook(null); setFormData({ name: '', url: '', platform: 'webhook' }); }}>
          + Add Webhook
        </Button>
      </div>

      <div className="space-y-3">
        {webhooks.length === 0 && (
          <div className="text-center py-8 text-slate-500">No webhooks configured yet</div>
        )}
        {webhooks.map((webhook) => (
          <div key={webhook.id} className="border rounded-lg p-4 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <p className="font-medium truncate">{webhook.name}</p>
                  <span className={`px-2 py-1 text-xs rounded-full ${webhook.isActive ? 'bg-green-100 text-green-700 dark:bg-green-900/30' : 'bg-slate-100 text-slate-600 dark:bg-slate-800'}`}>
                    {webhook.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 truncate">{webhook.url}</p>
                <p className="text-xs text-slate-600 mt-1">
                  {webhook.logs?.length ? `Last status: ${webhook.logs[0].statusCode || 'Error'}` : 'No executions yet'}
                </p>
              </div>

              <div className="flex gap-2 flex-shrink-0">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleTestWebhook(webhook.id)}
                  disabled={testingId === webhook.id}
                >
                  {testingId === webhook.id ? <Spinner className="w-4 h-4" /> : 'Test'}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setSelectedWebhook(webhook);
                    setFormData({ name: webhook.name, url: webhook.url, platform: webhook.platform });
                    setShowModal(true);
                  }}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => handleDeleteWebhook(webhook.id)}
                >
                  Delete
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={selectedWebhook ? 'Edit Webhook' : 'Add Webhook'}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Name</label>
            <Input
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g., Slack Notifications"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Webhook URL</label>
            <Input
              value={formData.url}
              onChange={(e) => setFormData({ ...formData, url: e.target.value })}
              placeholder="https://..."
              type="url"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Platform</label>
            <select
              value={formData.platform}
              onChange={(e) => setFormData({ ...formData, platform: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg dark:bg-slate-800 dark:border-slate-700"
            >
              <option value="webhook">Custom Webhook</option>
              <option value="slack">Slack</option>
              <option value="discord">Discord</option>
            </select>
          </div>

          <div className="flex gap-3 justify-end pt-4">
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button onClick={handleSaveWebhook} disabled={submitting}>
              {submitting ? <Spinner /> : 'Save Webhook'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
