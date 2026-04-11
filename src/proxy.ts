import { NextRequest, NextResponse } from 'next/server';
import { validateCsrf, ensureCsrfCookie } from '@/lib/csrf';

const SABUJI_TOKEN_COOKIE = "sabuji_token";
const SUPPORTED_LOCALES = ["en", "ar", "hi", "ur", "bn", "ta", "te", "ml"];
const LOCALE_COOKIE = "sabuji-locale";

function hasAuthCookie(request: NextRequest): boolean {
  if (request.cookies.get(SABUJI_TOKEN_COOKIE)?.value) return true;
  const names = request.cookies.getAll().map((c) => c.name);
  return names.some(
    (n) =>
      n === "next-auth.session-token" ||
      n === "__Secure-next-auth.session-token" ||
      n === "__Host-next-auth.session-token" ||
      n.startsWith("authjs.") ||
      (n.includes("next-auth") && n.includes("session"))
  );
}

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

  // Auth guards — redirect unauthenticated users to login
  if (pathname.startsWith("/dashboard") || pathname.startsWith("/admin")) {
    if (!hasAuthCookie(request)) {
      const loginUrl = new URL("/auth/login", request.url);
      const callbackPath = pathname + request.nextUrl.search;
      if (callbackPath.startsWith("/") && !callbackPath.startsWith("//")) {
        loginUrl.searchParams.set("callbackUrl", callbackPath);
      }
      return NextResponse.redirect(loginUrl);
    }
  }

  if (pathname.startsWith("/portal") && !pathname.startsWith("/portal/login")) {
    if (!hasAuthCookie(request)) {
      const loginUrl = new URL("/portal/login", request.url);
      const callbackPath = pathname + request.nextUrl.search;
      if (callbackPath.startsWith("/") && !callbackPath.startsWith("//")) {
        loginUrl.searchParams.set("callbackUrl", callbackPath);
      }
      return NextResponse.redirect(loginUrl);
    }
  }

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
    '/((?!_next/static|_next/image|favicon.ico|images/|uploads/|sabuji-icon\\.png|sabuji-icon\\.svg|sabuji-logo\\.png|sabuji-logo\\.svg).*)',
  ],
};
