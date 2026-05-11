import { NextRequest } from "next/server";
import { TOKEN_COOKIE } from "@/lib/bff-token";

/**
 * Extract the JWT token from the request using multiple strategies.
 * Priority: raw Cookie header > request.cookies API > Authorization header > null.
 *
 * The Authorization header fallback handles the case where Railway's edge proxy
 * strips httpOnly cookies from client-initiated requests (fetch/XHR).
 * In that scenario the client reads the token from React context (provided by SSR)
 * and sends it as a Bearer token.
 */
export function extractToken(request: NextRequest): string | null {
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${TOKEN_COOKIE}=([^;]+)`));
  if (match) {
    try { return decodeURIComponent(match[1]); } catch { return match[1]; }
  }

  const fromCookieApi = request.cookies.get(TOKEN_COOKIE)?.value;
  if (fromCookieApi) return fromCookieApi;

  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.startsWith("Bearer ")) return authHeader.slice(7);

  return null;
}
