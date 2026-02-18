import { NextRequest, NextResponse } from 'next/server';
import { validateCsrf, ensureCsrfCookie } from '@/lib/csrf';
import { checkRateLimitAsync, recordAttempt, getClientIp } from '@/lib/rateLimit';

const TOKEN_COOKIE = 'sabuji_token';

export async function middleware(request: NextRequest) {
  // Handle POST /api/login in middleware (bypasses route resolution issues on some platforms)
  if (request.nextUrl.pathname === '/api/login' && request.method === 'POST') {
    const csrfError = validateCsrf(request);
    if (csrfError) return csrfError;

    const ip = getClientIp(request);
    const { allowed, retryAfter } = await checkRateLimitAsync(ip, 'login');
    if (!allowed) {
      return NextResponse.json(
        { error: 'Too many login attempts. Try again later.' },
        { status: 429, headers: retryAfter ? { 'Retry-After': String(retryAfter) } : undefined }
      );
    }
    recordAttempt(ip, 'login');

    const authUrl = process.env.AUTH_SERVICE_URL;
    if (!authUrl) {
      return NextResponse.json({ error: 'Auth service not configured' }, { status: 503 });
    }
    try {
      const body = await request.text();
      const res = await fetch(`${authUrl.replace(/\/$/, '')}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        return NextResponse.json(data, { status: res.status });
      }
      const token = data.token as string | undefined;
      if (!token || typeof token !== 'string') {
        return NextResponse.json(data, { status: res.status });
      }
      const response = NextResponse.json({ user: data.user ?? data });
      response.cookies.set(TOKEN_COOKIE, token, {
        httpOnly: true,
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
      });
      return response;
    } catch {
      return NextResponse.json(
        { error: 'Auth service unavailable', code: 'SERVICE_UNREACHABLE' },
        { status: 503 }
      );
    }
  }

  // 1. Validate CSRF on state-changing API requests
  const csrfError = validateCsrf(request);
  if (csrfError) return csrfError;

  // 2. Forward pathname so server components (e.g. portal layout) can read it
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-pathname', request.nextUrl.pathname);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  return ensureCsrfCookie(request, response);
}

export const config = {
  matcher: [
    // Run on all API routes and pages (exclude static files, images, favicon)
    '/((?!_next/static|_next/image|favicon.ico|images/|uploads/|futureglob-logo\\.png).*)',
  ],
};
