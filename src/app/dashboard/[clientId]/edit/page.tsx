'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { IndustryMultiSelect } from '@/components/ui/IndustryMultiSelect';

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
}

const CURRENCIES = ['USD', 'AED', 'SAR', 'INR', 'PKR', 'BDT', 'GBP', 'EUR'];
const PLATFORMS = ['instagram', 'facebook', 'linkedin', 'twitter', 'tiktok', 'youtube', 'threads', 'whatsapp'];
const TONES = ['professional', 'casual', 'friendly', 'authoritative', 'playful', 'inspirational', 'witty', 'formal'];

export default function ClientEditPage() {
  const params = useParams();
  const router = useRouter();
  const apiFetch = useDashboardFetch();
  const clientId = params.clientId as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});

  const fetchClient = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/clients/${clientId}`);
      if (!res.ok) throw new Error('Failed to load client');
      const data = await res.json();
      setProfile(data);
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
      });
    } catch {
      setError('Failed to load client details');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, clientId]);

  useEffect(() => { fetchClient(); }, [fetchClient]);

  const updateField = (field: string, value: unknown) => {
    setForm((prev) => ({ ...prev, [field]: value }));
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
      setTimeout(() => router.push(`/dashboard/${clientId}`), 1200);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-4 border-indigo-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white rounded-xl p-8 shadow text-center">
          <p className="text-red-600 mb-4">{error || 'Client not found'}</p>
          <Link href="/dashboard" className="text-indigo-600 hover:underline">Back to Dashboard</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <Link href={`/dashboard/${clientId}`} className="text-sm text-indigo-600 hover:underline mb-1 inline-block">
              &larr; Back to {profile.businessName}
            </Link>
            <h1 className="text-2xl font-bold text-gray-900">Edit Client Profile</h1>
          </div>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-2.5 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>

        {error && <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">{error}</div>}
        {success && <div className="mb-4 p-3 bg-green-50 border border-green-200 text-green-700 rounded-lg text-sm">{success}</div>}

        <div className="space-y-6">
          {/* Basic Info */}
          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Basic Information</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Business Name *</label>
                <input
                  type="text"
                  value={(form.businessName as string) ?? ''}
                  onChange={(e) => updateField('businessName', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Legal Name</label>
                <input
                  type="text"
                  value={(form.legalName as string) ?? ''}
                  onChange={(e) => updateField('legalName', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Industry</label>
                <IndustryMultiSelect
                  value={typeof form.industry === 'string' ? (form.industry ? [form.industry] : []) : (form.industry as string[] ?? [])}
                  onChange={(vals) => updateField('industry', vals.join(', '))}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Business Description</label>
                <textarea
                  rows={3}
                  value={(form.businessDescription as string) ?? ''}
                  onChange={(e) => updateField('businessDescription', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Target Audience</label>
                <textarea
                  rows={2}
                  value={(form.targetAudience as string) ?? ''}
                  onChange={(e) => updateField('targetAudience', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Website URL</label>
                <input
                  type="url"
                  value={(form.websiteUrl as string) ?? ''}
                  onChange={(e) => updateField('websiteUrl', e.target.value)}
                  placeholder="https://yourwebsite.com"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Primary Goal</label>
                <input
                  type="text"
                  value={(form.primaryGoal as string) ?? ''}
                  onChange={(e) => updateField('primaryGoal', e.target.value)}
                  placeholder="e.g., Increase brand awareness"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>
          </section>

          {/* Contact Info */}
          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Contact & Location</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Contact Name</label>
                <input
                  type="text"
                  value={(form.contactName as string) ?? ''}
                  onChange={(e) => updateField('contactName', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Contact Email</label>
                <input
                  type="email"
                  value={(form.contactEmail as string) ?? ''}
                  onChange={(e) => updateField('contactEmail', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Business Location</label>
                <input
                  type="text"
                  value={(form.businessLocation as string) ?? ''}
                  onChange={(e) => updateField('businessLocation', e.target.value)}
                  placeholder="e.g., Dubai, UAE"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Service Area</label>
                <input
                  type="text"
                  value={(form.serviceArea as string) ?? ''}
                  onChange={(e) => updateField('serviceArea', e.target.value)}
                  placeholder="e.g., UAE, GCC"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
                <select
                  value={(form.currency as string) ?? 'USD'}
                  onChange={(e) => updateField('currency', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Timezone</label>
                <input
                  type="text"
                  value={(form.timezone as string) ?? ''}
                  onChange={(e) => updateField('timezone', e.target.value)}
                  placeholder="e.g., Asia/Dubai"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>
          </section>

          {/* Brand & Strategy */}
          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Brand & Strategy</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Brand Tone</label>
                <div className="flex flex-wrap gap-2">
                  {TONES.map((tone) => (
                    <button
                      key={tone}
                      onClick={() => updateField('brandTone', tone)}
                      className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                        form.brandTone === tone
                          ? 'bg-indigo-600 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {tone}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Preferred Platforms</label>
                <div className="flex flex-wrap gap-2">
                  {PLATFORMS.map((p) => (
                    <button
                      key={p}
                      onClick={() => toggleInList('preferredPlatforms', p)}
                      className={`px-3 py-1.5 rounded-full text-sm font-medium capitalize transition-colors ${
                        ((form.preferredPlatforms as string[]) ?? []).includes(p)
                          ? 'bg-indigo-600 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Marketing Goals</label>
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
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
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
                <label className="block text-sm font-medium text-gray-700 mb-2">Competitor Websites</label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {((form.competitorWebsites as string[]) ?? []).map((url, i) => (
                    <span key={i} className="inline-flex items-center gap-1 px-3 py-1 bg-orange-50 text-orange-700 rounded-full text-sm">
                      {url}
                      <button onClick={() => removeFromList('competitorWebsites', i)} className="text-orange-400 hover:text-orange-700">&times;</button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="url"
                    placeholder="https://competitor.com"
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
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
                <label className="block text-sm font-medium text-gray-700 mb-2">Target Geographies</label>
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
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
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
                <label className="block text-sm font-medium text-gray-700 mb-2">Languages</label>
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
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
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
          </section>
        </div>

        <div className="flex items-center justify-between mt-8 pt-6 border-t border-gray-200">
          <Link href={`/dashboard/${clientId}`} className="text-gray-600 hover:text-gray-900">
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
    </div>
  );
}
