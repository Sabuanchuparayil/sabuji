'use client';

import { useState, Suspense, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { messageFromApi } from '@/lib/errors';
import { validatePassword, PASSWORD_REQUIREMENTS_SUMMARY } from '@/lib/passwordValidation';
import { useAuthBranding } from '@/components/providers/AuthBrandingProvider';
import { normalizeExternalImageUrlForDisplay } from '@/lib/external-image-url';

function parseTokenFromHash(): string {
  if (typeof window === 'undefined') return '';
  const h = window.location.hash.replace(/^#/, '');
  const params = new URLSearchParams(h);
  return params.get('token')?.trim() || '';
}

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const tokenParam = searchParams.get('token');
  useEffect(() => {
    const fromQuery = tokenParam?.trim() || '';
    const fromHash = parseTokenFromHash();
    setToken(fromHash || fromQuery);
  }, [tokenParam]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pwCheck = validatePassword(password);
    if (!pwCheck.valid) {
      setError(pwCheck.message ?? 'Invalid password');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match');
      return;
    }
    if (!token) {
      setError('Invalid reset link. Use the link from your email.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword: password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(messageFromApi(res.status, data?.error));
        return;
      }
      setSuccess(true);
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch {
      setError('Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="w-full max-w-md p-8 bg-white rounded-xl shadow-sm border border-slate-200">
        <h1 className="text-2xl font-bold text-slate-900 mb-4">Password updated</h1>
        <p className="text-slate-600 mb-4">You can sign in with your new password.</p>
        <Link
          href="/auth/login"
          className="inline-block py-2 px-4 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Sign in
        </Link>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="w-full max-w-md p-8 bg-white rounded-xl shadow-sm border border-slate-200">
        <h1 className="text-2xl font-bold text-slate-900 mb-4">Invalid link</h1>
        <p className="text-slate-600 mb-4">
          This reset link is missing or invalid. Request a new one from the forgot password page.
        </p>
        <Link href="/auth/forgot-password" className="text-blue-600 hover:underline">Forgot password</Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-md p-8 bg-white rounded-xl shadow-sm border border-slate-200">
      <h1 className="text-2xl font-bold text-slate-900 mb-2">Set new password</h1>
      <p className="text-slate-600 mb-6">{PASSWORD_REQUIREMENTS_SUMMARY}</p>

      {error && (
        <div className="mb-4 p-4 bg-red-100 text-red-700 rounded text-sm">{error}</div>
      )}

      <div className="mb-4">
        <label className="block text-gray-700 font-semibold mb-2">New password</label>
        <PasswordInput
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={8}
          required
        />
      </div>
      <div className="mb-6">
        <label className="block text-gray-700 font-semibold mb-2">Confirm password</label>
        <PasswordInput
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          minLength={8}
          required
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
      >
        {loading ? 'Updating...' : 'Update password'}
      </button>

      <p className="mt-4 text-center text-gray-600">
        <Link href="/auth/login" className="text-blue-600 hover:underline">Back to login</Link>
      </p>
    </form>
  );
}

export default function ResetPasswordPage() {
  const brand = useAuthBranding();
  const logoSrc =
    normalizeExternalImageUrlForDisplay(brand.logoUrl ?? "") ||
    brand.logoUrl?.trim() ||
    "/sabuji-icon.png";
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4">
      <Link href="/" prefetch={false} className="flex items-center gap-3 mb-8">
        <img src={logoSrc} alt={brand.name} className="h-10 w-10 rounded-xl shadow-md object-contain" />
        <span className="text-xl font-extrabold bg-gradient-to-r from-indigo-700 to-violet-600 bg-clip-text text-transparent font-brand">{brand.name}</span>
      </Link>
      <Suspense fallback={<div className="text-slate-600">Loading...</div>}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
