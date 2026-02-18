import { NextRequest, NextResponse } from 'next/server';
import { validateCsrf, ensureCsrfCookie } from '@/lib/csrf';

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isPost = request.method === 'POST';

  // Validate CSRF for all state-changing API requests (including /api/login).
  // The actual login logic is handled by the route handler in Node.js runtime
  // which can reach internal Railway service URLs.
  const csrfError = validateCsrf(request);
  if (csrfError) return csrfError;

  // Use plain NextResponse.next() for all API POST/PUT/PATCH/DELETE routes.
  // Passing modified request headers via NextResponse.next({ request: { headers } })
  // causes 404 on Railway for POST requests.
  const isApiMutation = pathname.startsWith('/api/') && isPost;
  if (isApiMutation) {
    const response = NextResponse.next();
    return ensureCsrfCookie(request, response);
  }

  // For GET / page requests, forward x-pathname header for server components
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
