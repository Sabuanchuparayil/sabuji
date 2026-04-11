'use client';

import { useState } from 'react';
import Link from 'next/link';
import { messageFromApi } from '@/lib/errors';
import { useAuthBranding } from '@/components/providers/AuthBrandingProvider';
import { normalizeExternalImageUrlForDisplay } from '@/lib/external-image-url';

export default function ForgotPasswordPage() {
  const brand = useAuthBranding();
  const logoSrc =
    normalizeExternalImageUrlForDisplay(brand.logoUrl ?? '') ||
    brand.logoUrl?.trim() ||
    '/sabuji-icon.png';
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [devLink, setDevLink] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError('');
    setDevLink(null);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(messageFromApi(res.status, data?.error));
        return;
      }
      setSent(true);
      if (data.resetLink) setDevLink(data.resetLink);
    } catch {
      setError('Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4">
        <Link href="/" prefetch={false} className="flex items-center gap-3 mb-8">
          <img src={logoSrc} alt={brand.name} className="h-10 w-10 rounded-xl shadow-md object-contain" />
          <span className="text-xl font-extrabold bg-gradient-to-r from-indigo-700 to-violet-600 bg-clip-text text-transparent font-brand">{brand.name}</span>
        </Link>
        <div className="w-full max-w-md p-8 bg-white rounded-xl shadow-sm border border-slate-200">
          <h1 className="text-2xl font-bold text-slate-900 mb-4">Check your email</h1>
          <p className="text-slate-600 mb-4">
            If an account exists for that email, we sent a password reset link. It expires in 1 hour.
          </p>
          {devLink && (
            <p className="text-sm text-amber-800 bg-amber-50 p-3 rounded mb-4">
              Dev: <a href={devLink} className="underline break-all">{devLink}</a>
            </p>
          )}
          <Link href="/auth/login" className="text-blue-600 hover:underline">Back to login</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4">
      <Link href="/" prefetch={false} className="flex items-center gap-3 mb-8">
        <img src={logoSrc} alt={brand.name} className="h-10 w-10 rounded-xl shadow-md object-contain" />
        <span className="text-xl font-extrabold bg-gradient-to-r from-indigo-700 to-violet-600 bg-clip-text text-transparent font-brand">{brand.name}</span>
      </Link>
      <form onSubmit={handleSubmit} className="w-full max-w-md p-8 bg-white rounded-xl shadow-sm border border-slate-200">
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Forgot password</h1>
        <p className="text-slate-600 mb-6">Enter your email and we’ll send a reset link.</p>

        {error && (
          <div className="mb-4 p-4 bg-red-100 text-red-700 rounded text-sm">{error}</div>
        )}

        <div className="mb-6">
          <label className="block text-gray-700 font-semibold mb-2">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Sending...' : 'Send reset link'}
        </button>

        <p className="mt-4 text-center text-gray-600">
          <Link href="/auth/login" className="text-blue-600 hover:underline">Back to login</Link>
        </p>
      </form>
    </div>
  );
}
