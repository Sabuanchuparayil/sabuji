'use client';

import { useState } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import type { Client } from '@/types/client-detail';
import { EditField } from '@/components/dashboard/EditField';
import { INVALID_CONTACT_EMAIL_MESSAGE, isValidOptionalEmail } from '@/lib/validation/contact-email';

export function EditClientModal({ client, onSave, onClose, apiFetch }: { client: Client; onSave: (updated: Client) => void; onClose: () => void; apiFetch: (url: string, init?: RequestInit) => Promise<Response> }) {
  const [form, setForm] = useState({
    businessName: client.businessName,
    industry: client.industry,
    businessDescription: client.businessDescription || '',
    targetAudience: client.targetAudience || '',
    websiteUrl: client.websiteUrl || '',
    businessLocation: client.businessLocation || '',
    contactName: client.contactName || '',
    contactEmail: client.contactEmail || '',
    legalName: client.legalName || '',
    serviceArea: client.serviceArea || '',
    currency: client.currency || 'USD',
    timezone: client.timezone || 'UTC',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (field: string) => (v: string) => setForm((f) => ({ ...f, [field]: v }));

  const handleSave = async () => {
    if (!form.businessName.trim()) { setError('Business name is required'); return; }
    if (!isValidOptionalEmail(form.contactEmail)) { setError(INVALID_CONTACT_EMAIL_MESSAGE); return; }
    setSaving(true);
    setError('');
    try {
      const res = await apiFetch(`/api/clients/${client.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) { const d = await res.json().catch(() => ({})); setError(d.error || 'Failed to update'); return; }
      const updated = await res.json();
      onSave({ ...client, ...updated });
    } catch { setError('Network error'); } finally { setSaving(false); }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title="Edit brand details"
      maxWidth="max-w-lg"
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
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </>
      }
    >
      {error && <div className="p-3 bg-rose-50 text-rose-600 text-sm rounded-xl border border-rose-200 mb-4">{error}</div>}
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <EditField label="Business name *" value={form.businessName} onChange={set('businessName')} />
          <EditField label="Industry" value={form.industry} onChange={set('industry')} />
        </div>
        <EditField label="Description" value={form.businessDescription} onChange={set('businessDescription')} rows={3} />
        <EditField label="Target audience" value={form.targetAudience} onChange={set('targetAudience')} rows={2} />
        <div className="grid grid-cols-2 gap-4">
          <EditField label="Website URL" value={form.websiteUrl} onChange={set('websiteUrl')} type="url" />
          <EditField label="Location" value={form.businessLocation} onChange={set('businessLocation')} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <EditField label="Contact name" value={form.contactName} onChange={set('contactName')} />
          <EditField label="Contact email" value={form.contactEmail} onChange={set('contactEmail')} type="email" />
        </div>
        <div className="grid grid-cols-3 gap-4">
          <EditField label="Legal name" value={form.legalName} onChange={set('legalName')} />
          <EditField label="Currency" value={form.currency} onChange={set('currency')} />
          <EditField label="Timezone" value={form.timezone} onChange={set('timezone')} />
        </div>
        <EditField label="Service area" value={form.serviceArea} onChange={set('serviceArea')} />
      </div>
    </Dialog>
  );
}
