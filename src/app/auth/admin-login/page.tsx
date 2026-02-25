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

export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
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
        setError('Auth service is not running. Start it in a terminal: npm run dev:auth');
      } else {
        setError(messageFromApi(result.status ?? 500, result?.error));
      }
      setLoading(false);
      return;
    }

    const session = result.session ?? await getSession();
    const redirect = getPostLoginRedirect(session, 'admin');

    if (redirect.denied && redirect.message) {
      setError(redirect.message);
      setLoading(false);
      return;
    }

    router.push(redirect.path);
    router.refresh();
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-900">
      <div className="w-full max-w-md p-8 bg-slate-800 rounded-xl shadow-xl border border-slate-700">
        <div className="flex items-center gap-2 mb-6">
          <span className="px-2 py-0.5 text-xs font-semibold uppercase tracking-wider bg-amber-500/20 text-amber-400 rounded">
            Platform Admin
          </span>
        </div>
        <h1 className="text-2xl font-bold text-white mb-2">Admin sign in</h1>
        <p className="text-slate-400 text-sm mb-6">
          Platform administrators only. Not an admin?{' '}
          <Link href="/auth/login" className="text-amber-400 hover:underline">
            Agency login
          </Link>
        </p>

        {error && (
          <div className="mb-4 p-4 bg-red-900/40 text-red-300 rounded-lg border border-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-slate-300 font-medium mb-2">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            {errors.email && (
              <p className="mt-1 text-sm text-red-400">{errors.email}</p>
            )}
          </div>

          <div className="mb-6">
            <label className="block text-slate-300 font-medium mb-2">
              Password
            </label>
            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            {errors.password && (
              <p className="mt-1 text-sm text-red-400">{errors.password}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 bg-amber-600 text-slate-900 font-semibold rounded-lg hover:bg-amber-500 disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="mt-4 text-center text-slate-500 text-sm">
          <Link href="/auth/login" className="text-amber-400 hover:underline">
            Agency or team login
          </Link>
          {' · '}
          <Link href="/portal/login" className="text-slate-400 hover:underline">
            Client portal
          </Link>
        </p>
      </div>
    </div>
  );
}
