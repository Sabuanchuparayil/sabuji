'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { validatePassword } from '@/lib/passwordValidation';
import Link from 'next/link';
import { useFormValidation } from '@/lib/useFormValidation';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { messageFromApi } from '@/lib/errors';
import { useAuthBranding } from '@/components/providers/AuthBrandingProvider';
import { normalizeExternalImageUrlForDisplay } from '@/lib/external-image-url';

export default function SignupPage() {
  const brand = useAuthBranding();
  const logoSrc =
    normalizeExternalImageUrlForDisplay(brand.logoUrl ?? '') ||
    brand.logoUrl?.trim() ||
    '/sabuji-icon.svg';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'business' | 'agency'>('business');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { errors, validate } = useFormValidation({
    email: true,
    password: true,
    minLength: 8,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { valid } = validate({ email, password });
    if (!valid) return;
    const pwCheck = validatePassword(password);
    if (!pwCheck.valid) {
      setError(pwCheck.message ?? 'Invalid password');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, mode }),
      });

      if (!response.ok) {
        const data = await response.json();
        setError(messageFromApi(response.status, data?.error));
        return;
      }

      const loginRes = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (loginRes.ok) {
        router.push('/dashboard/welcome');
      } else {
        router.push('/auth/login');
      }
    } catch (err) {
      setError('An error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50">
      <Link href="/" prefetch={false} className="flex items-center gap-3 mb-8">
        <img src={logoSrc} alt={brand.name} className="h-10 w-10 rounded-xl shadow-md object-contain" />
        <span className="text-xl font-extrabold bg-gradient-to-r from-indigo-700 to-violet-600 bg-clip-text text-transparent font-brand">{brand.name}</span>
      </Link>
      <form onSubmit={handleSubmit} className="w-full max-w-md p-8 bg-white rounded-xl shadow-sm border border-slate-200">
        <h1 className="text-2xl font-bold text-slate-900 mb-6">Create your account</h1>

        <div className="mb-5">
          <label className="block text-gray-700 font-semibold mb-2">I am a...</label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode('business')}
              className={`flex flex-col items-center gap-1.5 p-4 rounded-xl border-2 transition-all ${
                mode === 'business'
                  ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-200'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <span className="text-2xl">🏢</span>
              <span className="text-sm font-semibold text-slate-800">Business Owner</span>
              <span className="text-xs text-slate-500 text-center">Manage my own brand</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('agency')}
              className={`flex flex-col items-center gap-1.5 p-4 rounded-xl border-2 transition-all ${
                mode === 'agency'
                  ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-200'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <span className="text-2xl">🏗️</span>
              <span className="text-sm font-semibold text-slate-800">Agency / Freelancer</span>
              <span className="text-xs text-slate-500 text-center">Manage multiple brands</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-4 bg-red-100 text-red-700 rounded">
            {error}
          </div>
        )}

        <div className="mb-4">
          <label className="block text-gray-700 font-semibold mb-2">
            Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>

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
          <PasswordInput
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {errors.password && <p className="mt-1 text-sm text-red-600">{errors.password}</p>}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Signing up...' : 'Sign Up'}
        </button>

        <p className="mt-4 text-center text-gray-600">
          Already have an account?{' '}
          <Link href="/auth/login" className="text-blue-600 hover:underline">Partner</Link>
          {' · '}
          <Link href="/portal/login" className="text-blue-600 hover:underline">Brand Portal</Link>
          {' · '}
          <Link href="/auth/admin-login" className="text-blue-600 hover:underline">Admin</Link>
        </p>
      </form>
    </div>
  );
}
