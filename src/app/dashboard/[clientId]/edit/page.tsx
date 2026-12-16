'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState, useCallback, useRef } from 'react';
import { notify } from '@/lib/notify';
import Link from 'next/link';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { IndustryMultiSelect } from '@/components/ui/IndustryMultiSelect';
import { CollapsibleSection } from '@/components/ui/CollapsibleSection';
import { Button } from '@/components/ui/Button';
import { useConfirm } from '@/hooks/use-confirm';
import { useClientDetail } from '@/hooks/use-client-detail';
import { INVALID_CONTACT_EMAIL_MESSAGE, isValidOptionalEmail } from '@/lib/validation/contact-email';

interface ClientProfile {
  id: string;
  businessName: string;
  industry: string;
  businessDescription: string;
  targetAudience: string;
  websiteUrl: string | null;
  competitorWebsites: string[];
  marketingGoals: string[];
  primaryGoal: string | null;
  contactEmail: string | null;
  contactName: string | null;
  legalName: string | null;
  businessLocation: string | null;
  serviceArea: string | null;
  currency: string | null;
  timezone: string | null;
  targetGeographies: string[];
  languages: string[];
  brandTone: string | null;
  preferredPlatforms: string[];
  clientNotes: string | null;
}

const CURRENCIES = ['USD', 'AED', 'SAR', 'INR', 'PKR', 'BDT', 'GBP', 'EUR'];
const PLATFORMS = ['instagram', 'facebook', 'linkedin', 'twitter', 'tiktok', 'youtube', 'threads', 'whatsapp'];
/** Saved social profiles (stored `platform` string); labels for the agency edit UI */
const SOCIAL_PROFILE_PLATFORM_OPTIONS: { value: string; label: string }[] = [
  { value: 'instagram', label: 'Instagram' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'twitter', label: 'Twitter / X' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'threads', label: 'Threads' },
  { value: 'whatsapp', label: 'WhatsApp' },
];
const TONES = ['professional', 'casual', 'friendly', 'authoritative', 'playful', 'inspirational', 'witty', 'formal'];

interface ClientSocialHandleRow {
  id: string;
  platform: string;
  handle: string | null;
  profileUrl: string | null;
}

export default function ClientEditPage() {
  const { requestConfirm, dialog } = useConfirm();
  const params = useParams();
  const router = useRouter();
  const apiFetch = useDashboardFetch();
  const clientId = params.clientId as string;
  const {
    data: cachedClient,
    isLoading: clientLoading,
    isError: clientFailed,
    invalidate: invalidateClient,
  } = useClientDetail(clientId);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestItems, setSuggestItems] = useState<
    Array<{ name: string; websiteUrl: string; reasoning: string; market: string; verified: boolean }>
  >([]);
  const [suggestSelected, setSuggestSelected] = useState<Set<string>>(new Set());

  const [socialHandles, setSocialHandles] = useState<ClientSocialHandleRow[]>([]);
  const [socialLoading, setSocialLoading] = useState(true);
  const [socialBusy, setSocialBusy] = useState(false);
  const [newSocialPlatform, setNewSocialPlatform] = useState('instagram');
  const [newSocialHandle, setNewSocialHandle] = useState('');
  const [newSocialProfileUrl, setNewSocialProfileUrl] = useState('');
  const [editingSocialId, setEditingSocialId] = useState<string | null>(null);
  const [editSocialPlatform, setEditSocialPlatform] = useState('');
  const [editSocialHandle, setEditSocialHandle] = useState('');
  const [editSocialProfileUrl, setEditSocialProfileUrl] = useState('');
  const [pulseProfilesHint, setPulseProfilesHint] = useState(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipAutosaveRef = useRef(true);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  const debouncedSave = useCallback(
    (formData: Record<string, unknown>) => {
      if (skipAutosaveRef.current) return;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      setAutoSaveStatus('idle');
      saveTimerRef.current = setTimeout(async () => {
        setAutoSaveStatus('saving');
        try {
          const res = await apiFetch(`/api/clients/${clientId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(formData),
          });
          if (res.ok) {
            setAutoSaveStatus('saved');
            setTimeout(() => setAutoSaveStatus('idle'), 2000);
          } else {
            setAutoSaveStatus('idle');
          }
        } catch {
          setAutoSaveStatus('idle');
        }
      }, 2000);
    },
    [apiFetch, clientId]
  );

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const loadSocialHandles = useCallback(async () => {
    setSocialLoading(true);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/social-handles`);
      if (!res.ok) return;
      const data = await res.json();
      setSocialHandles(Array.isArray(data) ? data : []);
    } catch {
      /* keep list empty */
    } finally {
      setSocialLoading(false);
    }
  }, [apiFetch, clientId]);

  useEffect(() => {
    void loadSocialHandles();
  }, [loadSocialHandles]);

  useEffect(() => {
    if (!cachedClient) {
      if (clientFailed) setError('Failed to load client details');
      return;
    }
    const data = cachedClient as unknown as ClientProfile;
    setProfile(data);
    skipAutosaveRef.current = true;
    setForm({
      businessName: data.businessName ?? '',
      industry: data.industry ?? '',
      businessDescription: data.businessDescription ?? '',
      targetAudience: data.targetAudience ?? '',
      websiteUrl: data.websiteUrl ?? '',
      competitorWebsites: data.competitorWebsites ?? [],
      marketingGoals: data.marketingGoals ?? [],
      primaryGoal: data.primaryGoal ?? '',
      contactEmail: data.contactEmail ?? '',
      contactName: data.contactName ?? '',
      legalName: data.legalName ?? '',
      businessLocation: data.businessLocation ?? '',
      serviceArea: data.serviceArea ?? '',
      currency: data.currency ?? 'USD',
      timezone: data.timezone ?? '',
      targetGeographies: data.targetGeographies ?? [],
      languages: data.languages ?? [],
      brandTone: data.brandTone ?? 'professional',
      preferredPlatforms: data.preferredPlatforms ?? [],
      clientNotes: data.clientNotes ?? '',
    });
    const t = setTimeout(() => {
      skipAutosaveRef.current = false;
    }, 400);
    return () => clearTimeout(t);
  }, [cachedClient, clientFailed]);

  const loading = clientLoading && !profile;

  const removeSocialProfile = async (rowId: string) => {
    const ok = await requestConfirm({
      title: 'Remove social profile',
      description: 'Remove this social profile from the brand?',
      confirmLabel: 'Remove',
      confirmVariant: 'destructive',
    });
    if (!ok) return;
    setSocialBusy(true);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/social-handles/${rowId}`, { method: 'DELETE' });
      if (!res.ok) {
        notify.error('Could not remove profile');
        return;
      }
      await loadSocialHandles();
      setPulseProfilesHint(true);
      notify.success('Profile removed');
    } finally {
      setSocialBusy(false);
    }
  };

  const updateField = (field: string, value: unknown) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      debouncedSave(next);
      return next;
    });
    setSuccess('');
  };

  const addToList = (field: string, value: string) => {
    if (!value.trim()) return;
    const list = (form[field] as string[]) ?? [];
    if (!list.includes(value.trim())) {
      updateField(field, [...list, value.trim()]);
    }
  };

  const removeFromList = (field: string, index: number) => {
    const list = [...((form[field] as string[]) ?? [])];
    list.splice(index, 1);
    updateField(field, list);
  };

  const toggleInList = (field: string, value: string) => {
    const list = (form[field] as string[]) ?? [];
    if (list.includes(value)) {
      updateField(field, list.filter((v) => v !== value));
    } else {
      updateField(field, [...list, value]);
    }
  };

  const handleSave = async () => {
    setError('');
    setSuccess('');
    if (!isValidOptionalEmail(form.contactEmail as string | null | undefined)) {
      setError(INVALID_CONTACT_EMAIL_MESSAGE);
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch(`/api/clients/${clientId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? 'Failed to save');
      }
      setSuccess('Client profile updated successfully');
      void invalidateClient();
      setTimeout(() => router.push(`/dashboard/${clientId}`), 1200);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <>
        {dialog}
        <div className="min-h-screen bg-gray-50 dark:bg-slate-950 flex items-center justify-center">
          <div className="animate-spin h-8 w-8 border-4 border-indigo-500 border-t-transparent rounded-full" />
        </div>
      </>
    );
  }

  if (!profile) {
    return (
      <>
        {dialog}
        <div className="min-h-screen bg-gray-50 dark:bg-slate-950 flex items-center justify-center">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-8 shadow text-center border border-slate-200 dark:border-slate-700">
            <p className="text-red-600 dark:text-red-400 mb-4">{error || 'Client not found'}</p>
            <Link href="/dashboard" className="text-indigo-600 hover:underline">Back to Dashboard</Link>
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <div className="space-y-2">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
              <Link href="/dashboard" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Dashboard</Link>
              <svg className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
              <Link href="/dashboard/clients" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Brands</Link>
              <svg className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
              <Link href={`/dashboard/${clientId}`} className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors truncate">{profile.businessName}</Link>
              <svg className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
              <span className="font-medium text-slate-700 dark:text-slate-300">Edit</span>
            </nav>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-slate-100">Edit Client Profile</h1>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500 min-h-[1.25rem]">
              {autoSaveStatus === 'saving' && (
                <>
                  <div className="w-3 h-3 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
                  Saving…
                </>
              )}
              {autoSaveStatus === 'saved' && (
                <>
                  <svg className="w-3 h-3 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  Saved
                </>
              )}
            </div>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-6 py-2.5 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>

        {error && <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">{error}</div>}
        {success && <div className="mb-4 p-3 bg-green-50 border border-green-200 text-green-700 rounded-lg text-sm">{success}</div>}

        <div className="space-y-6">
          {/* Basic Info */}
          <CollapsibleSection title="Basic Information" defaultOpen>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Business Name *</label>
                <input
                  type="text"
                  value={(form.businessName as string) ?? ''}
                  onChange={(e) => updateField('businessName', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Legal Name</label>
                <input
                  type="text"
                  value={(form.legalName as string) ?? ''}
                  onChange={(e) => updateField('legalName', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Industry</label>
                <IndustryMultiSelect
                  value={typeof form.industry === 'string' ? (form.industry ? [form.industry] : []) : (form.industry as string[] ?? [])}
                  onChange={(vals) => updateField('industry', vals.join(', '))}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Business Description</label>
                <textarea
                  rows={3}
                  value={(form.businessDescription as string) ?? ''}
                  onChange={(e) => updateField('businessDescription', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Target Audience</label>
                <textarea
                  rows={2}
                  value={(form.targetAudience as string) ?? ''}
                  onChange={(e) => updateField('targetAudience', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Website URL</label>
                <input
                  type="url"
                  value={(form.websiteUrl as string) ?? ''}
                  onChange={(e) => updateField('websiteUrl', e.target.value)}
                  placeholder="https://yourwebsite.com"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Primary Goal</label>
                <input
                  type="text"
                  value={(form.primaryGoal as string) ?? ''}
                  onChange={(e) => updateField('primaryGoal', e.target.value)}
                  placeholder="e.g., Increase brand awareness"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500"
                />
              </div>
            </div>
          </CollapsibleSection>

          {/* Social media profiles (saved immediately; not part of main Save) */}
          <CollapsibleSection
            title="Social Media Profiles"
            subtitle="Add or edit handles for this brand. Changes apply right away when you add, save, or remove a profile."
            defaultOpen
          >
            {pulseProfilesHint && (
              <p className="text-sm text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/40 rounded-lg px-3 py-2 mb-4">
                Re-run Pulse to include updated social profiles in your report.
              </p>
            )}
            {socialLoading ? (
              <p className="text-sm text-gray-500 dark:text-slate-400">Loading profiles…</p>
            ) : (
              <div className="space-y-4">
                {socialHandles.length > 0 && (
                  <ul className="divide-y divide-gray-100 dark:divide-slate-800 border border-gray-100 dark:border-slate-800 rounded-lg overflow-hidden">
                    {socialHandles.map((row) => (
                      <li key={row.id} className="p-4 bg-gray-50/50 dark:bg-slate-900/50">
                        {editingSocialId === row.id ? (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">Platform</label>
                              <select
                                value={editSocialPlatform}
                                onChange={(e) => setEditSocialPlatform(e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
                              >
                                {SOCIAL_PROFILE_PLATFORM_OPTIONS.map((o) => (
                                  <option key={o.value} value={o.value}>{o.label}</option>
                                ))}
                                {!SOCIAL_PROFILE_PLATFORM_OPTIONS.some((o) => o.value === editSocialPlatform) && editSocialPlatform ? (
                                  <option value={editSocialPlatform}>{editSocialPlatform}</option>
                                ) : null}
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">Handle / username</label>
                              <input
                                type="text"
                                value={editSocialHandle}
                                onChange={(e) => setEditSocialHandle(e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
                                placeholder="@brand"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">Profile URL</label>
                              <input
                                type="url"
                                value={editSocialProfileUrl}
                                onChange={(e) => setEditSocialProfileUrl(e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
                                placeholder="https://"
                              />
                            </div>
                            <div className="md:col-span-3 flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={socialBusy}
                                onClick={async () => {
                                  setSocialBusy(true);
                                  try {
                                    const res = await apiFetch(`/api/clients/${clientId}/social-handles/${row.id}`, {
                                      method: 'PATCH',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({
                                        platform: editSocialPlatform.trim(),
                                        handle: editSocialHandle.trim() || null,
                                        profileUrl: editSocialProfileUrl.trim() || null,
                                      }),
                                    });
                                    if (!res.ok) {
                                      const d = await res.json().catch(() => ({}));
                                      notify.error(typeof d.error === 'string' ? d.error : 'Could not update profile');
                                      return;
                                    }
                                    setEditingSocialId(null);
                                    await loadSocialHandles();
                                    setPulseProfilesHint(true);
                                    notify.success('Profile updated');
                                  } finally {
                                    setSocialBusy(false);
                                  }
                                }}
                                className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                disabled={socialBusy}
                                onClick={() => setEditingSocialId(null)}
                                className="px-4 py-2 border border-gray-200 dark:border-slate-700 text-sm rounded-lg text-gray-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div>
                              <p className="font-medium text-gray-900 dark:text-slate-100 capitalize">{row.platform}</p>
                              <p className="text-sm text-gray-600 dark:text-slate-300">{row.handle || '—'}</p>
                              {row.profileUrl ? (
                                <a href={row.profileUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-indigo-600 hover:underline break-all">
                                  {row.profileUrl}
                                </a>
                              ) : null}
                            </div>
                            <div className="flex gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={socialBusy}
                                onClick={() => {
                                  setEditingSocialId(row.id);
                                  setEditSocialPlatform(row.platform);
                                  setEditSocialHandle(row.handle ?? '');
                                  setEditSocialProfileUrl(row.profileUrl ?? '');
                                }}
                                className="px-3 py-1.5 text-sm font-medium text-indigo-700 bg-indigo-50 rounded-lg hover:bg-indigo-100"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={socialBusy}
                                onClick={() => void removeSocialProfile(row.id)}
                                className="px-3 py-1.5 text-sm font-medium text-red-700 bg-red-50 rounded-lg hover:bg-red-100"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="border border-dashed border-gray-200 dark:border-slate-700 rounded-lg p-4 space-y-3">
                  <p className="text-sm font-medium text-gray-700 dark:text-slate-300">Add social profile</p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">Platform</label>
                      <select
                        value={newSocialPlatform}
                        onChange={(e) => setNewSocialPlatform(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
                      >
                        {SOCIAL_PROFILE_PLATFORM_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">Handle / username</label>
                      <input
                        type="text"
                        value={newSocialHandle}
                        onChange={(e) => setNewSocialHandle(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
                        placeholder="@brand"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">Profile URL</label>
                      <input
                        type="url"
                        value={newSocialProfileUrl}
                        onChange={(e) => setNewSocialProfileUrl(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
                        placeholder="https://"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={socialBusy}
                    onClick={async () => {
                      setSocialBusy(true);
                      try {
                        const res = await apiFetch(`/api/clients/${clientId}/social-handles`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            platform: newSocialPlatform,
                            handle: newSocialHandle.trim() || null,
                            profileUrl: newSocialProfileUrl.trim() || null,
                          }),
                        });
                        if (!res.ok) {
                          const d = await res.json().catch(() => ({}));
                          notify.error(typeof d.error === 'string' ? d.error : 'Could not add profile');
                          return;
                        }
                        setNewSocialHandle('');
                        setNewSocialProfileUrl('');
                        await loadSocialHandles();
                        setPulseProfilesHint(true);
                        notify.success('Profile added');
                      } finally {
                        setSocialBusy(false);
                      }
                    }}
                    className="px-4 py-2 bg-gray-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm rounded-lg hover:bg-gray-800 dark:hover:bg-slate-200 disabled:opacity-50"
                  >
                    Add profile
                  </button>
                </div>
              </div>
            )}
          </CollapsibleSection>

          {/* Contact Info */}
          <CollapsibleSection title="Contact & Location" defaultOpen>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Contact Name</label>
                <input
                  type="text"
                  value={(form.contactName as string) ?? ''}
                  onChange={(e) => updateField('contactName', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Contact Email</label>
                <input
                  type="email"
                  value={(form.contactEmail as string) ?? ''}
                  onChange={(e) => updateField('contactEmail', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Business Location</label>
                <input
                  type="text"
                  value={(form.businessLocation as string) ?? ''}
                  onChange={(e) => updateField('businessLocation', e.target.value)}
                  placeholder="e.g., Dubai, UAE"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Service Area</label>
                <input
                  type="text"
                  value={(form.serviceArea as string) ?? ''}
                  onChange={(e) => updateField('serviceArea', e.target.value)}
                  placeholder="e.g., UAE, GCC"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Currency</label>
                <select
                  value={(form.currency as string) ?? 'USD'}
                  onChange={(e) => updateField('currency', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500"
                >
                  {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Timezone</label>
                <input
                  type="text"
                  value={(form.timezone as string) ?? ''}
                  onChange={(e) => updateField('timezone', e.target.value)}
                  placeholder="e.g., Asia/Dubai"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500"
                />
              </div>
            </div>
          </CollapsibleSection>

          {/* Brand & Strategy */}
          <CollapsibleSection title="Brand & Strategy" subtitle="Tone, platforms, goals, competitors, and markets" defaultOpen={false}>
            <div className="space-y-4">
              <div className="rounded-lg border border-dashed border-indigo-200 dark:border-indigo-800 p-4 text-center bg-indigo-50/50 dark:bg-indigo-950/20">
                <p className="text-sm text-muted-foreground mb-2 text-slate-600 dark:text-slate-400">
                  Set up your complete brand identity for AI-powered content generation
                </p>
                <Link href={`/dashboard/${clientId}/brand-blueprint`}>
                  <Button type="button" variant="secondary" size="sm">
                    Configure Brand Blueprint
                  </Button>
                </Link>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-2">Brand Tone</label>
                <div className="flex flex-wrap gap-2">
                  {TONES.map((tone) => (
                    <button
                      key={tone}
                      onClick={() => updateField('brandTone', tone)}
                      className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                        form.brandTone === tone
                          ? 'bg-indigo-600 text-white'
                          : 'bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-slate-300 hover:bg-gray-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {tone}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-2">Preferred Platforms</label>
                <div className="flex flex-wrap gap-2">
                  {PLATFORMS.map((p) => (
                    <button
                      key={p}
                      onClick={() => toggleInList('preferredPlatforms', p)}
                      className={`px-3 py-1.5 rounded-full text-sm font-medium capitalize transition-colors ${
                        ((form.preferredPlatforms as string[]) ?? []).includes(p)
                          ? 'bg-indigo-600 text-white'
                          : 'bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-slate-300 hover:bg-gray-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-2">Marketing Goals</label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {((form.marketingGoals as string[]) ?? []).map((goal, i) => (
                    <span key={i} className="inline-flex items-center gap-1 px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full text-sm">
                      {goal}
                      <button onClick={() => removeFromList('marketingGoals', i)} className="text-indigo-400 hover:text-indigo-700">&times;</button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Add a goal and press Enter"
                    className="flex-1 px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addToList('marketingGoals', (e.target as HTMLInputElement).value);
                        (e.target as HTMLInputElement).value = '';
                      }
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">Competitor Websites</label>
                  <button
                    type="button"
                    onClick={async () => {
                      setSuggestOpen(true);
                      setSuggestLoading(true);
                      try {
                        const res = await apiFetch(`/api/clients/${clientId}/competitors/suggest`, { method: 'POST' });
                        const data = await res.json().catch(() => ({}));
                        const items = Array.isArray(data.suggestions) ? data.suggestions : [];
                        setSuggestItems(items);
                        const sel = new Set<string>();
                        items.slice(0, 5).forEach((it: { websiteUrl: string }) => {
                          if (it.websiteUrl) sel.add(it.websiteUrl);
                        });
                        setSuggestSelected(sel);
                        if (typeof data.error === 'string' && items.length === 0) {
                          notify.info(data.error);
                        }
                      } catch {
                        notify.error('Could not load suggestions');
                      } finally {
                        setSuggestLoading(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-950/60 transition-colors"
                  >
                    <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M5 3a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2H5zM5 11a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2v-2a2 2 0 00-2-2H5zM11 5a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V5zM11 13a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                    </svg>
                    Suggest from my market
                  </button>
                </div>
                {suggestOpen && (
                  <div className="mb-3 p-4 rounded-xl border border-indigo-100 dark:border-indigo-900/40 bg-indigo-50/50 dark:bg-slate-900/80 space-y-2">
                    {suggestLoading ? (
                      <p className="text-sm text-indigo-800 dark:text-indigo-200 animate-pulse">Loading suggestions…</p>
                    ) : suggestItems.length === 0 ? (
                      <p className="text-sm text-slate-600 dark:text-slate-300">No suggestions available. Add URLs manually.</p>
                    ) : (
                      suggestItems.map((it) => (
                        <label key={it.websiteUrl} className="flex items-start gap-2 text-sm cursor-pointer">
                          <input
                            type="checkbox"
                            className="mt-0.5 rounded border-gray-300 dark:border-slate-600 text-indigo-600"
                            checked={suggestSelected.has(it.websiteUrl)}
                            onChange={() => {
                              setSuggestSelected((prev) => {
                                const n = new Set(prev);
                                if (n.has(it.websiteUrl)) n.delete(it.websiteUrl);
                                else n.add(it.websiteUrl);
                                return n;
                              });
                            }}
                          />
                          <span>
                            <span className="font-medium text-gray-900 dark:text-slate-100">{it.name}</span>
                            <span className="block text-xs text-indigo-600 truncate">{it.websiteUrl}</span>
                          </span>
                        </label>
                      ))
                    )}
                    {!suggestLoading && suggestItems.length > 0 && (
                      <div className="flex gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            const list = (form.competitorWebsites as string[]) ?? [];
                            const next = [...list];
                            for (const url of suggestSelected) {
                              const norm = url.trim().toLowerCase().replace(/\/+$/, '');
                              if (norm && !next.some((u) => u.toLowerCase().replace(/\/+$/, '') === norm)) {
                                next.push(norm.startsWith('http') ? norm : `https://${norm}`);
                              }
                            }
                            updateField('competitorWebsites', next);
                            notify.success('Added to list — save to apply.');
                            setSuggestOpen(false);
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
                        >
                          Add selected
                        </button>
                        <button
                          type="button"
                          onClick={() => setSuggestOpen(false)}
                          className="px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-slate-300 border border-gray-200 dark:border-slate-700 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800"
                        >
                          Close
                        </button>
                      </div>
                    )}
                  </div>
                )}
                <div className="flex flex-wrap gap-2 mb-2">
                  {((form.competitorWebsites as string[]) ?? []).map((url, i) => (
                    <span key={i} className="inline-flex items-center gap-1 px-3 py-1 bg-orange-50 text-orange-700 rounded-full text-sm">
                      {url}
                      <button type="button" onClick={() => removeFromList('competitorWebsites', i)} className="text-orange-400 hover:text-orange-700">&times;</button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="url"
                    placeholder="https://competitor.com"
                    className="flex-1 px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addToList('competitorWebsites', (e.target as HTMLInputElement).value);
                        (e.target as HTMLInputElement).value = '';
                      }
                    }}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-2">Target Geographies</label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {((form.targetGeographies as string[]) ?? []).map((geo, i) => (
                    <span key={i} className="inline-flex items-center gap-1 px-3 py-1 bg-green-50 text-green-700 rounded-full text-sm">
                      {geo}
                      <button onClick={() => removeFromList('targetGeographies', i)} className="text-green-400 hover:text-green-700">&times;</button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g., UAE"
                    className="flex-1 px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addToList('targetGeographies', (e.target as HTMLInputElement).value);
                        (e.target as HTMLInputElement).value = '';
                      }
                    }}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-2">Languages</label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {((form.languages as string[]) ?? []).map((lang, i) => (
                    <span key={i} className="inline-flex items-center gap-1 px-3 py-1 bg-purple-50 text-purple-700 rounded-full text-sm">
                      {lang}
                      <button onClick={() => removeFromList('languages', i)} className="text-purple-400 hover:text-purple-700">&times;</button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g., en, ar"
                    className="flex-1 px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addToList('languages', (e.target as HTMLInputElement).value);
                        (e.target as HTMLInputElement).value = '';
                      }
                    }}
                  />
                </div>
              </div>
            </div>
          </CollapsibleSection>

          {/* Client Notes / Marketing Vision */}
          <CollapsibleSection
            title="Marketing Vision & Notes"
            subtitle="Context for AI strategy: launches, seasons, founder positioning, and priorities."
            defaultOpen
          >
            <textarea
              rows={5}
              value={(form.clientNotes as string) ?? ''}
              onChange={(e) => updateField('clientNotes', e.target.value)}
              placeholder="e.g., We have a product launch in September. Ramadan is our peak season. We want our founder positioned as a thought leader on LinkedIn..."
              className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500 text-sm"
            />
          </CollapsibleSection>
        </div>

        <div className="flex items-center justify-between mt-8 pt-6 border-t border-gray-200 dark:border-slate-700">
          <Link href={`/dashboard/${clientId}`} className="text-gray-600 dark:text-slate-300 hover:text-gray-900 dark:hover:text-slate-100">
            Cancel
          </Link>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-8 py-2.5 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
      {dialog}
    </div>
  );
}
