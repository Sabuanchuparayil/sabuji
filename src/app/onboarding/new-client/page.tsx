'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import DiscoveryChat from '@/components/discovery/DiscoveryChat';
import { messageFromApi } from '@/lib/errors';

export default function NewClientPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const existingClientId = searchParams.get('clientId');
  const [step, setStep] = useState<'form' | 'discovery'>('form');
  const [clientId, setClientId] = useState<string | null>(existingClientId);
  const [formData, setFormData] = useState({
    businessName: '',
    industry: '',
    businessDescription: '',
    targetAudience: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: formData.businessName,
          industry: formData.industry,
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
        <h1 className="text-2xl font-bold text-gray-900 mb-6">New Client</h1>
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
            <input
              type="text"
              value={formData.industry}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, industry: e.target.value }))
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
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
            disabled={loading}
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
