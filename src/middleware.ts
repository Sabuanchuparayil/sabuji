import { NextRequest, NextResponse } from 'next/server';
import { validateCsrf, ensureCsrfCookie } from '@/lib/csrf';

export async function middleware(request: NextRequest) {
  // Let /api/login be handled by the route handler (Node.js runtime) - middleware
  // Edge runtime can cause 404 on some platforms (e.g. Railway) for POST requests.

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
