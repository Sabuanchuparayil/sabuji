import { NextRequest, NextResponse } from 'next/server';
import { validateCsrf, ensureCsrfCookie } from '@/lib/csrf';

const TOKEN_COOKIE = 'sabuji_token';

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isPost = request.method === 'POST';

  // Handle POST /api/login directly in middleware — NextResponse.next() causes
  // 404 on Railway/Next.js 16, so we proxy and return the response here.
  if (pathname === '/api/login' && isPost) {
    const csrfError = validateCsrf(request);
    if (csrfError) return csrfError;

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

  // For all other POST/PUT/PATCH/DELETE API requests: validate CSRF then pass through
  const csrfError = validateCsrf(request);
  if (csrfError) return csrfError;

  // Forward x-pathname header for server components (portal layout needs it).
  // Use plain NextResponse.next() for API POST routes to avoid Railway 404.
  const isApiPost = pathname.startsWith('/api/') && isPost;
  if (isApiPost) {
    const response = NextResponse.next();
    return ensureCsrfCookie(request, response);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-pathname', pathname);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  return ensureCsrfCookie(request, response);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|images/|uploads/|futureglob-logo\\.png).*)',
  ],
};
