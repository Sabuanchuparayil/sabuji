import { NextRequest, NextResponse } from 'next/server';
import { validateCsrf, ensureCsrfCookie } from '@/lib/csrf';

const SUPPORTED_LOCALES = ["en", "ar", "hi", "ur", "bn", "ta", "te", "ml"];
const LOCALE_COOKIE = "sabuji-locale";

function detectLocale(request: NextRequest): string {
  const cookie = request.cookies.get(LOCALE_COOKIE)?.value;
  if (cookie && SUPPORTED_LOCALES.includes(cookie)) return cookie;
  const acceptLang = request.headers.get("accept-language");
  if (acceptLang) {
    const parts = acceptLang.split(",").map((p) => p.trim().split(";")[0].trim().split("-")[0].toLowerCase());
    for (const lang of parts) {
      if (SUPPORTED_LOCALES.includes(lang)) return lang;
    }
  }
  return "en";
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  const csrfError = validateCsrf(request);
  if (csrfError) return csrfError;

  const locale = detectLocale(request);

  // Use plain NextResponse.next() for API routes AND server action requests.
  // Passing modified request headers via NextResponse.next({ request: { headers } })
  // strips cookies on Railway, breaking auth for server actions.
  const isServerAction = request.headers.has('next-action');
  if (pathname.startsWith('/api/') || isServerAction) {
    const response = NextResponse.next();
    response.headers.set("x-sabuji-locale", locale);
    return ensureCsrfCookie(request, response);
  }

  // For page requests, forward x-pathname and locale headers for server components
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-pathname', pathname);
  requestHeaders.set('x-sabuji-locale', locale);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("x-sabuji-locale", locale);
  return ensureCsrfCookie(request, response);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|images/|uploads/|futureglob-logo\\.png).*)',
  ],
};
