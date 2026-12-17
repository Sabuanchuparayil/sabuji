import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { validateCsrf, ensureCsrfCookie } from "@/lib/csrf";

const TOKEN_COOKIE = "sabuji_token";

const PUBLIC_PATHS = [
  "/",
  "/auth",
  "/auth/login",
  "/auth/signup",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/magic-link",
  "/auth/callback",
  "/auth/accept-invite",
  "/auth/accept-agency-invite",
  "/pricing",
  // Sabuji Social OS (single-business product) marketing and the product chooser.
  "/business",
  "/compare",
  "/privacy",
  "/terms",
  "/pulse",
  "/pulse-scan",
  "/strategy",
  "/onboard",
  "/data-deletion",
  "/ref",
  // Stakeholder sign-in; the rest of /portal requires a session.
  "/portal/login",
  // Railway healthcheck path; must answer 200 without a session.
  "/health",
];

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.includes(pathname)) return true;
  return PUBLIC_PATHS.some((p) => pathname.startsWith(p + "/"));
}

function isApiOrAssetPath(pathname: string): boolean {
  return (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/static/") ||
    pathname.includes(".")
  );
}

function isPortalPath(pathname: string): boolean {
  return pathname === "/portal" || pathname.startsWith("/portal/");
}

/** Server layouts read `x-pathname` (e.g. the portal layout skips its auth gate on /portal/login). */
function nextWithPathname(request: NextRequest): NextResponse {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip API routes and static assets for auth check (API routes handle their own auth)
  if (isApiOrAssetPath(pathname)) {
    const csrfError = validateCsrf(request);
    if (csrfError) return csrfError;

    const response = NextResponse.next();
    return ensureCsrfCookie(request, response);
  }

  // Public pages — let through
  if (isPublicPath(pathname)) {
    return ensureCsrfCookie(request, nextWithPathname(request));
  }

  const loginPath = isPortalPath(pathname) ? "/portal/login" : "/auth/login";

  // Protected pages: /dashboard/*, /admin/*, /portal/*
  const token = request.cookies.get(TOKEN_COOKIE)?.value;
  if (!token) {
    const loginUrl = new URL(loginPath, request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Validate JWT expiry in edge runtime (without full verification, since
  // we can't access the secret in edge middleware — the server layout
  // does full verification). This catches obviously expired tokens early.
  try {
    const parts = token.split(".");
    if (parts.length === 3) {
      const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
      if (payload.exp && payload.exp * 1000 < Date.now()) {
        const loginUrl = new URL(loginPath, request.url);
        loginUrl.searchParams.set("callbackUrl", pathname);
        loginUrl.searchParams.set("reason", "expired");
        const response = NextResponse.redirect(loginUrl);
        response.cookies.set(TOKEN_COOKIE, "", { path: "/", maxAge: 0 });
        return response;
      }
    }
  } catch {
    // Can't parse — let server-side handle it
  }

  // Admin routes require platform admin with verified JWT signature
  if (pathname.startsWith("/admin")) {
    const secret = process.env.JWT_SECRET?.trim();
    if (!secret) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    try {
      const key = new TextEncoder().encode(secret);
      const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
      if (payload.isPlatformAdmin !== true) {
        return NextResponse.redirect(new URL("/dashboard", request.url));
      }
    } catch {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  return ensureCsrfCookie(request, nextWithPathname(request));
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?|ttf|eot)$).*)",
  ],
};
