'use client';

import { useState, Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import DiscoveryChat from '@/components/discovery/DiscoveryChat';
import { IndustryMultiSelect } from '@/components/ui/IndustryMultiSelect';
import { messageFromApi } from '@/lib/errors';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';

function NewClientContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const apiFetch = useDashboardFetch();
  const existingClientId = searchParams.get('clientId');
  const [step, setStep] = useState<'form' | 'discovery'>(existingClientId ? 'discovery' : 'form');
  const [clientId, setClientId] = useState<string | null>(existingClientId);
  const [formData, setFormData] = useState({
    businessName: '',
    industry: [] as string[],
    businessDescription: '',
    targetAudience: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [creditsWarning, setCreditsWarning] = useState<string | null>(null);

  useEffect(() => {
    apiFetch('/api/agency/usage')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.agency && !data.agency.creditExempt) {
          const credits = data.agency.credits ?? 0;
          if (credits < 1) {
            setCreditsWarning('insufficient');
          } else if (credits < 3) {
            setCreditsWarning('low');
          }
        }
      })
      .catch(() => {});
  }, [apiFetch]);

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.industry.length === 0) {
      setError('Please select at least one industry');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: formData.businessName,
          industry: formData.industry.join(', '),
          businessDescription: formData.businessDescription,
          targetAudience: formData.targetAudience,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(messageFromApi(res.status, data.error));
        return;
      }
      const client = await res.json();
      setClientId(client.id);
      setStep('discovery');
    } catch {
      setError('Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  if (step === 'discovery' && clientId) {
    return (
      <div className="min-h-screen flex flex-col bg-gray-100">
        <div className="flex-1 flex flex-col max-w-4xl mx-auto w-full bg-white shadow-lg rounded-t-lg overflow-hidden">
          <DiscoveryChat
            clientId={clientId}
            onComplete={() => {
              router.push(`/dashboard/${clientId}`);
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-md bg-white rounded-lg shadow-md p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">New Brand</h1>
        {creditsWarning === 'insufficient' && (
          <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <p className="text-amber-800 font-medium">Insufficient credits</p>
            <p className="text-amber-700 text-sm mt-1">You need at least 1 credit to add a brand. Contact your admin or upgrade your plan.</p>
            <a href="/dashboard/usage" className="block mt-2 text-indigo-600 hover:underline font-medium">Credits & Plans</a>
          </div>
        )}
        {creditsWarning === 'low' && (
          <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
            You have few credits left. <a href="/dashboard/usage" className="underline">View usage</a>
          </div>
        )}
        <form onSubmit={handleCreateClient} className="space-y-4">
          {error && (
            <div className="p-3 bg-red-50 text-red-700 text-sm rounded-lg">
              {error}
              {error.toLowerCase().includes('credit') && (
                <a href="/dashboard/usage" className="block mt-2 text-indigo-600 hover:underline font-medium">Usage & billing</a>
              )}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Business name *
            </label>
            <input
              type="text"
              value={formData.businessName}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, businessName: e.target.value }))
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Industry *
            </label>
            <IndustryMultiSelect
              value={formData.industry}
              onChange={(v) => setFormData((prev) => ({ ...prev, industry: v }))}
              placeholder="Select industries..."
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description
            </label>
            <textarea
              value={formData.businessDescription}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, businessDescription: e.target.value }))
              }
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Target audience
            </label>
            <textarea
              value={formData.targetAudience}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, targetAudience: e.target.value }))
              }
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading || creditsWarning === 'insufficient'}
            className="w-full py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? 'Creating...' : 'Create & start discovery'}
          </button>
        </form>
        <p className="mt-4 text-center text-sm text-gray-500">
          <button
            type="button"
            onClick={() => router.push('/dashboard/clients')}
            className="text-blue-600 hover:underline"
          >
            Back to clients
          </button>
        </p>
      </div>
    </div>
  );
}

export default function NewClientPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-600">Loading…</p>
      </div>
    }>
      <NewClientContent />
    </Suspense>
  );
}
