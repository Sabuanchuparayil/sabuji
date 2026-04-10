import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/** Must match [src/lib/bff-token.ts](src/lib/bff-token.ts) — duplicated here to avoid importing `next/headers` into Edge middleware. */
const SABUJI_TOKEN_COOKIE = "sabuji_token";

/** True if request likely has an auth session (JWT BFF or NextAuth / Auth.js). */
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

  if (pathname.startsWith("/portal/login")) {
    const response = NextResponse.next();
    response.headers.set("x-pathname", pathname);
    return response;
  }

  if (pathname.startsWith("/dashboard") || pathname.startsWith("/admin")) {
    if (!hasAuthCookie(request)) {
      const loginUrl = new URL("/auth/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname + request.nextUrl.search);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/portal")) {
    if (!hasAuthCookie(request)) {
      const loginUrl = new URL("/portal/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname + request.nextUrl.search);
      return NextResponse.redirect(loginUrl);
    }
    const response = NextResponse.next();
    response.headers.set("x-pathname", pathname);
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/portal/:path*"],
};
