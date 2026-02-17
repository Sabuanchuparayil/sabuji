import { NextRequest, NextResponse } from 'next/server';
import { validateCsrf, ensureCsrfCookie } from '@/lib/csrf';

export function middleware(request: NextRequest) {
  // 1. Validate CSRF on state-changing API requests
  const csrfError = validateCsrf(request);
  if (csrfError) return csrfError;

  // 2. Continue with normal response and ensure CSRF cookie is set
  const response = NextResponse.next();
  return ensureCsrfCookie(request, response);
}

export const config = {
  matcher: [
    // Run on all API routes and pages (exclude static files, images, favicon)
    '/((?!_next/static|_next/image|favicon.ico|images/|uploads/|futureglob-logo\\.png).*)',
  ],
};
