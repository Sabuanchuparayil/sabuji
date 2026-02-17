'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { useFormValidation } from '@/lib/useFormValidation';

export default function LoginPage() {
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

    // When BFF uses auth service (AUTH_SERVICE_URL), login via /api/auth/login so JWT cookie is set
    const loginRes = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (loginRes.ok) {
      router.push('/dashboard');
      router.refresh();
      setLoading(false);
      return;
    }

    const data = await loginRes.json().catch(() => ({}));

    // 503 + SERVICE_UNREACHABLE = auth service not running
    if (loginRes.status === 503 && data.code === 'SERVICE_UNREACHABLE') {
      setError('Auth service is not running. Start it in a terminal: npm run dev:auth');
      setLoading(false);
      return;
    }

    // 503 = auth service not configured; fall back to NextAuth (single-DB mode)
    if (loginRes.status === 503) {
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false,
      });
      if (result?.error) {
        setError('Invalid email or password');
      } else {
        router.push('/dashboard');
        router.refresh();
      }
      setLoading(false);
      return;
    }

    setError(data.error || 'Invalid email or password');
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50">
      <Link href="/" className="flex items-center gap-2 mb-8">
        <Image src="/futureglob-logo.png" alt="Futureglob" width={140} height={32} className="h-8 w-auto" />
        <span className="text-xl font-semibold text-slate-800">Sabuji</span>
      </Link>
      <form onSubmit={handleSubmit} className="w-full max-w-md p-8 bg-white rounded-xl shadow-sm border border-slate-200">
        <h1 className="text-2xl font-bold text-slate-900 mb-6">Sign in</h1>
        <p className="text-slate-600 text-sm mb-6">Sign in to your Sabuji account (admin or agency)</p>

        {error && (
          <div className="mb-4 p-4 bg-red-100 text-red-700 rounded">
            {error}
          </div>
        )}

        <div className="mb-4">
          <label className="block text-gray-700 font-semibold mb-2">
            Email
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email}</p>}
        </div>

        <div className="mb-6">
          <label className="block text-gray-700 font-semibold mb-2">
            Password
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {errors.password && <p className="mt-1 text-sm text-red-600">{errors.password}</p>}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Logging in...' : 'Login'}
        </button>

        <p className="mt-3 text-center text-sm text-gray-500">
          <Link href="/auth/forgot-password" className="text-blue-600 hover:underline">Forgot password?</Link>
        </p>

        <p className="mt-4 text-center text-gray-600">
          Don't have an account?{' '}
          <a href="/auth/signup" className="text-blue-600 hover:underline">
            Sign up
          </a>
        </p>
      </form>
    </div>
  );
}
