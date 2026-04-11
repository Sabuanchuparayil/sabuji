'use client';

import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useFormValidation } from '@/lib/useFormValidation';
import { PasswordInput } from '@/components/ui/PasswordInput';
import {
  performLogin,
  getSession,
  getPostLoginRedirect,
  tryCredentialsSignInViaNextAuth,
} from '@/lib/loginHelper';
import { messageFromApi } from '@/lib/errors';
import { useAuthBranding } from '@/components/providers/AuthBrandingProvider';
import { normalizeExternalImageUrlForDisplay } from '@/lib/external-image-url';

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  OAuthSignin: "Could not start sign-in with this provider. Please try again.",
  OAuthCallback: "Sign-in was interrupted. Please try again.",
  OAuthAccountNotLinked: "This email is already linked to another sign-in method. Use your original method.",
  CredentialsSignin: "Invalid email or password.",
  SessionRequired: "Please sign in to continue.",
  Default: "An authentication error occurred. Please try again.",
};

function LoginForm() {
  const brand = useAuthBranding();
  const logoSrc =
    normalizeExternalImageUrlForDisplay(brand.logoUrl ?? '') ||
    brand.logoUrl?.trim() ||
    '/sabuji-icon.png';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [oauthBusy, setOauthBusy] = useState<'google' | 'github' | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const errCode = searchParams.get("error");
    if (errCode) {
      setError(AUTH_ERROR_MESSAGES[errCode] ?? AUTH_ERROR_MESSAGES.Default);
      window.history.replaceState({}, "", "/auth/login");
    }
  }, [searchParams]);

  const startOAuth = async (provider: 'google' | 'github') => {
    setError('');
    setOauthBusy(provider);
    try {
      const redirectUri = `${window.location.origin}/auth/callback/${provider}`;
      const res = await fetch(`/api/auth/oauth/${provider}/authorize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ redirectUri }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'OAuth is not configured');
        return;
      }
      if (data.authorizationUrl) {
        window.location.href = data.authorizationUrl as string;
        return;
      }
      setError('Invalid OAuth response');
    } catch {
      setError('Could not start sign-in');
    } finally {
      setOauthBusy(null);
    }
  };
  const { errors, validate } = useFormValidation({ email: true, password: true });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { valid } = validate({ email, password });
    if (!valid) return;
    setLoading(true);
    setError('');

    const result = await performLogin(email, password);

    if (!result.ok) {
      const authUnavailable =
        result.status === 503 ||
        result.code === 'SERVICE_UNREACHABLE';
      if (authUnavailable) {
        const fallback = await tryCredentialsSignInViaNextAuth(email, password);
        if (fallback?.ok && fallback.session) {
          const redirect = getPostLoginRedirect(fallback.session, 'agency');
          if (redirect.denied && redirect.message) {
            setError(redirect.message);
            setLoading(false);
            return;
          }
          router.push(redirect.path);
          router.refresh();
          setLoading(false);
          return;
        }
      }
      if (result.status === 503 && result.code === 'SERVICE_UNREACHABLE') {
        setError(
          'Auth service is not running. Start it in a terminal: npm run dev:auth — or use local NextAuth DB if configured.'
        );
        setLoading(false);
        return;
      }
      if (result.status === 503) {
        setError(
          'Sign-in service is temporarily unavailable. If you use a local database with NextAuth, ensure NEXTAUTH_SECRET is set; otherwise try again later.'
        );
        setLoading(false);
        return;
      }
      setError(messageFromApi(result.status ?? 500, result?.error));
      setLoading(false);
      return;
    }

    const session = result.session ?? await getSession();
    const redirect = getPostLoginRedirect(session, 'agency');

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
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50">
      <Link href="/" prefetch={false} className="flex items-center gap-3 mb-8 group">
        <img src={logoSrc} alt="" className="h-12 w-12 rounded-2xl shadow-lg ring-2 ring-white group-hover:scale-[1.02] transition-transform object-contain" />
        <div className="flex flex-col leading-tight">
          <span className="text-2xl font-extrabold bg-gradient-to-r from-indigo-700 to-violet-600 bg-clip-text text-transparent font-brand">{brand.name}</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Partner sign-in</span>
        </div>
      </Link>
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.07]"
          style={{
            backgroundImage: `url(${JSON.stringify(logoSrc)})`,
            backgroundRepeat: "repeat",
            backgroundSize: "80px 80px",
            backgroundPosition: "12px 8px",
          }}
          aria-hidden
        />
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-br from-indigo-50/40 via-transparent to-violet-50/30" aria-hidden />
        <form onSubmit={handleSubmit} className="relative z-10 w-full p-8 bg-white/95 backdrop-blur-sm">
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Partner sign in</h1>
        <p className="text-slate-600 text-sm mb-6">
          Sign in to your partner or team account. Not a partner?{' '}
          <Link href="/portal/login" className="text-blue-600 hover:underline">Brand Portal</Link>
          {' · '}
          <Link href="/auth/admin-login" className="text-blue-600 hover:underline">Admin</Link>
        </p>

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
          {loading ? 'Signing in...' : 'Sign in'}
        </button>

        <p className="mt-3 text-center text-sm text-gray-500">
          <Link href="/auth/forgot-password" className="text-blue-600 hover:underline">Forgot password?</Link>
        </p>

        <p className="mt-4 text-center text-gray-600">
          Don&apos;t have an account?{' '}
          <Link href="/auth/signup" className="text-blue-600 hover:underline">
            Sign up
          </Link>
        </p>

        <div className="mt-8 pt-6 border-t border-slate-200">
          <p className="text-center text-sm text-slate-500 mb-3">Or continue with</p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => startOAuth('google')}
              disabled={!!oauthBusy || loading}
              className="w-full py-2 px-4 border border-slate-300 rounded-lg text-slate-800 hover:bg-slate-50 disabled:opacity-50 text-sm font-medium"
            >
              {oauthBusy === 'google' ? 'Redirecting…' : 'Google'}
            </button>
            <button
              type="button"
              onClick={() => startOAuth('github')}
              disabled={!!oauthBusy || loading}
              className="w-full py-2 px-4 border border-slate-300 rounded-lg text-slate-800 hover:bg-slate-50 disabled:opacity-50 text-sm font-medium"
            >
              {oauthBusy === 'github' ? 'Redirecting…' : 'GitHub'}
            </button>
          </div>
          <p className="mt-3 text-xs text-slate-400 text-center">Uses OAuth 2.0 with PKCE.</p>
        </div>
      </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
