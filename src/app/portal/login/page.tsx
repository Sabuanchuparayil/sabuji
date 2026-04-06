'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useFormValidation } from '@/lib/useFormValidation';
import { PasswordInput } from '@/components/ui/PasswordInput';
import {
  performLogin,
  getSession,
  getPostLoginRedirect,
} from '@/lib/loginHelper';
import { messageFromApi } from '@/lib/errors';

export default function PortalLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [magicLinkMode, setMagicLinkMode] = useState(false);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [magicLinkLoading, setMagicLinkLoading] = useState(false);
  const router = useRouter();
  const { errors, validate } = useFormValidation({ email: true, password: true });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { valid } = validate({ email, password });
    if (!valid) return;
    setLoading(true);
    setError('');

    const result = await performLogin(email, password);

    if (!result.ok) {
      if (result.status === 503 && result.code === 'SERVICE_UNREACHABLE') {
        setError('Auth service is not running. Please try again later.');
      } else {
        setError(messageFromApi(result.status ?? 500, result?.error));
      }
      setLoading(false);
      return;
    }

    const session = result.session ?? await getSession();
    const redirect = getPostLoginRedirect(session, 'client');

    if (redirect.denied && redirect.message) {
      setError(redirect.message);
      setLoading(false);
      return;
    }

    router.push(redirect.path);
    router.refresh();
    setLoading(false);
  };

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) { setError('Email is required'); return; }
    setMagicLinkLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/magic-link/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (res.ok) {
        setMagicLinkSent(true);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(typeof data.error === 'string' ? data.error : 'Failed to send magic link');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setMagicLinkLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100">
      <div className="w-full max-w-md p-8 bg-white rounded-xl shadow-sm border border-slate-200">
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Brand Portal</h1>
        <p className="text-slate-600 text-sm mb-6">
          Sign in to view your brand projects and assets. Growth partner?{' '}
          <Link href="/auth/login" className="text-blue-600 hover:underline">
            Partner login
          </Link>
        </p>

        {error && (
          <div className="mb-4 p-4 bg-red-50 text-red-700 rounded-lg border border-red-200">
            {error}
          </div>
        )}

        {magicLinkSent ? (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-center">
            <p className="text-emerald-800 font-medium">Check your email</p>
            <p className="text-sm text-emerald-700 mt-1">If that email is registered, you will receive a login link. Click it to sign in.</p>
            <button type="button" onClick={() => { setMagicLinkSent(false); setMagicLinkMode(false); }} className="mt-3 text-sm text-blue-600 hover:underline">
              Back to sign in
            </button>
          </div>
        ) : magicLinkMode ? (
          <form onSubmit={handleMagicLink}>
            <div className="mb-4">
              <label className="block text-slate-700 font-medium mb-2">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="you@company.com"
              />
            </div>
            <button type="submit" disabled={magicLinkLoading} className="w-full py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium">
              {magicLinkLoading ? 'Sending...' : 'Send magic link'}
            </button>
            <p className="mt-3 text-center text-sm text-slate-500">
              <button type="button" onClick={() => setMagicLinkMode(false)} className="text-blue-600 hover:underline">
                Sign in with password instead
              </button>
            </p>
          </form>
        ) : (
          <>
            <form onSubmit={handleSubmit}>
              <div className="mb-4">
                <label className="block text-slate-700 font-medium mb-2">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                {errors.email && (
                  <p className="mt-1 text-sm text-red-600">{errors.email}</p>
                )}
              </div>

              <div className="mb-6">
                <label className="block text-slate-700 font-medium mb-2">
                  Password
                </label>
                <PasswordInput
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                {errors.password && (
                  <p className="mt-1 text-sm text-red-600">{errors.password}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium"
              >
                {loading ? 'Signing in...' : 'Sign in'}
              </button>
            </form>

            <div className="mt-4 pt-4 border-t border-slate-200">
              <button type="button" onClick={() => setMagicLinkMode(true)} className="w-full py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50">
                Sign in with magic link
              </button>
            </div>
          </>
        )}

        <p className="mt-4 text-center text-slate-500 text-sm">
          <Link href="/auth/login" className="text-blue-600 hover:underline">
            Partner or team login
          </Link>
        </p>
      </div>
    </div>
  );
}
