import { NextRequest, NextResponse } from 'next/server';
import { validateCsrf, ensureCsrfCookie } from '@/lib/csrf';

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  const csrfError = validateCsrf(request);
  if (csrfError) return csrfError;

  // Use plain NextResponse.next() for API routes AND server action requests.
  // Passing modified request headers via NextResponse.next({ request: { headers } })
  // strips cookies on Railway, breaking auth for server actions.
  const isServerAction = request.headers.has('next-action');
  if (pathname.startsWith('/api/') || isServerAction) {
    const response = NextResponse.next();
    return ensureCsrfCookie(request, response);
  }

  // For page requests, forward x-pathname header for server components
  // (portal layout needs it to skip auth check on /portal/login).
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
