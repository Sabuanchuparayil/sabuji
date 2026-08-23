'use client';

import { Suspense, useState, useEffect, useMemo } from 'react';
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
import { resolveLoginCallbackParam } from '@/lib/safe-callback-url';
import { purchaseIntentFromCallback, purchaseLoginMessage } from '@/lib/billing-checkout-links';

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
  const [oauthBusy, setOauthBusy] = useState<'google' | 'facebook' | 'github' | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const reason = searchParams.get('reason');
  const callbackPath = useMemo(
    () => resolveLoginCallbackParam((key) => searchParams.get(key)),
    [searchParams],
  );
  const purchaseMessage = purchaseLoginMessage(purchaseIntentFromCallback(callbackPath));
  const signupHref = `/auth/signup?callbackUrl=${encodeURIComponent(callbackPath)}`;

  const errorParam = searchParams.get("error");
  useEffect(() => {
    if (errorParam) {
      setError(AUTH_ERROR_MESSAGES[errorParam] ?? AUTH_ERROR_MESSAGES.Default);
      window.history.replaceState({}, "", "/auth/login");
    }
  }, [errorParam]);

  const startOAuth = async (provider: 'google' | 'facebook' | 'github') => {
    setError('');
    setOauthBusy(provider);
    try {
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('sabuji_oauth_return', callbackPath);
      }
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
          const redirect = getPostLoginRedirect(fallback.session, 'agency', callbackPath !== '/dashboard' ? callbackPath : undefined);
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
    const redirect = getPostLoginRedirect(session, 'agency', callbackPath !== '/dashboard' ? callbackPath : undefined);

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
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950">
      <Link href="/" prefetch={false} className="flex items-center gap-3 mb-8 group">
        <img src={logoSrc} alt="" className="h-12 w-12 rounded-2xl shadow-lg ring-2 ring-white dark:ring-slate-800 group-hover:scale-[1.02] transition-transform object-contain" />
        <div className="flex flex-col leading-tight">
          <span className="text-2xl font-extrabold bg-gradient-to-r from-indigo-700 to-violet-600 bg-clip-text text-transparent font-brand">{brand.name}</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Partner sign-in</span>
        </div>
      </Link>
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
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
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-br from-indigo-50/40 via-transparent to-violet-50/30 dark:from-indigo-950/30 dark:to-violet-950/20" aria-hidden />
        <form onSubmit={handleSubmit} className="relative z-10 w-full p-8 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2">Partner sign in</h1>
        {reason === 'expired' && (
          <div className="mb-4 p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg text-sm text-amber-900 dark:text-amber-100" role="status">
            Your session expired. Please sign in again.
          </div>
        )}
        {(reason === 'purchase' || purchaseMessage) && (
          <div className="mb-4 p-3 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-lg text-sm text-indigo-950 dark:text-indigo-100" role="status">
            {purchaseMessage ?? 'Sign in to continue your purchase. If you don’t have an account yet, create one first.'}
          </div>
        )}
        <p className="text-slate-600 dark:text-slate-300 text-sm mb-6">
          Sign in to your partner or team account. Not a partner?{' '}
          <Link href="/portal/login" className="text-blue-600 dark:text-blue-400 hover:underline">Brand Portal</Link>
          {' · '}
          <Link href="/auth/admin-login" className="text-blue-600 dark:text-blue-400 hover:underline">Admin</Link>
        </p>

        {error && (
          <div className="mb-4 p-4 bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-300 rounded">
            {error}
          </div>
        )}

        <div className="mb-4">
          <label htmlFor="login-email" className="block text-gray-700 dark:text-slate-300 font-semibold mb-2">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400"
          />
          {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email}</p>}
        </div>

        <div className="mb-6">
          <label htmlFor="login-password" className="block text-gray-700 dark:text-slate-300 font-semibold mb-2">
            Password
          </label>
          <PasswordInput
            id="login-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="dark:bg-slate-800 dark:text-slate-100 dark:border-slate-600 dark:placeholder:text-slate-500 dark:focus:ring-blue-400"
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

        <p className="mt-3 text-center text-sm text-gray-500 dark:text-slate-400">
          <Link href="/auth/forgot-password" className="text-blue-600 dark:text-blue-400 hover:underline">Forgot password?</Link>
        </p>

        <p className="mt-4 text-center text-gray-600 dark:text-slate-300">
          Don&apos;t have an account?{' '}
          <Link href={signupHref} className="text-blue-600 dark:text-blue-400 hover:underline">
            Sign up
          </Link>
        </p>

        <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-700">
          <p className="text-center text-sm text-slate-500 dark:text-slate-400 mb-3">Or continue with</p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => startOAuth('google')}
              disabled={!!oauthBusy || loading}
              className="w-full py-2 px-4 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 text-sm font-medium"
            >
              {oauthBusy === 'google' ? 'Redirecting…' : 'Google'}
            </button>
            <button
              type="button"
              onClick={() => startOAuth('facebook')}
              disabled={!!oauthBusy || loading}
              className="w-full py-2 px-4 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 text-sm font-medium"
            >
              {oauthBusy === 'facebook' ? 'Redirecting…' : 'Facebook'}
            </button>
            <button
              type="button"
              onClick={() => startOAuth('github')}
              disabled={!!oauthBusy || loading}
              className="w-full py-2 px-4 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 text-sm font-medium"
            >
              {oauthBusy === 'github' ? 'Redirecting…' : 'GitHub'}
            </button>
          </div>
          <p className="mt-3 text-xs text-slate-400 dark:text-slate-500 text-center">Uses OAuth 2.0 with PKCE.</p>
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
