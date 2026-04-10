import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { validateCsrf, ensureCsrfCookie } from "@/lib/csrf";

const SABUJI_TOKEN_COOKIE = "sabuji_token";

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

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const csrfError = validateCsrf(request);
  if (csrfError) return csrfError;

  if (pathname.startsWith("/portal/login")) {
    const response = NextResponse.next();
    response.headers.set("x-pathname", pathname);
    return ensureCsrfCookie(request, response);
  }

  if (pathname.startsWith("/dashboard") || pathname.startsWith("/admin")) {
    if (!hasAuthCookie(request)) {
      const loginUrl = new URL("/auth/login", request.url);
      const callbackPath = pathname + request.nextUrl.search;
      if (callbackPath.startsWith("/") && !callbackPath.startsWith("//")) {
        loginUrl.searchParams.set("callbackUrl", callbackPath);
      }
      return NextResponse.redirect(loginUrl);
    }
    return ensureCsrfCookie(request, NextResponse.next());
  }

  if (pathname.startsWith("/portal")) {
    if (!hasAuthCookie(request)) {
      const loginUrl = new URL("/portal/login", request.url);
      const callbackPath = pathname + request.nextUrl.search;
      if (callbackPath.startsWith("/") && !callbackPath.startsWith("//")) {
        loginUrl.searchParams.set("callbackUrl", callbackPath);
      }
      return NextResponse.redirect(loginUrl);
    }
    const response = NextResponse.next();
    response.headers.set("x-pathname", pathname);
    return ensureCsrfCookie(request, response);
  }

  return ensureCsrfCookie(request, NextResponse.next());
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|images/|uploads/|sabuji-logo\\.svg).*)",
  ],
};
