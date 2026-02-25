import { NextRequest } from "next/server";
import { TOKEN_COOKIE } from "@/lib/bff-token";

/**
 * Extract the JWT token from the request using multiple strategies.
 * Priority: raw Cookie header > request.cookies API > null.
 */
export function extractToken(request: NextRequest): string | null {
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${TOKEN_COOKIE}=([^;]+)`));
  if (match) return decodeURIComponent(match[1]);
  return request.cookies.get(TOKEN_COOKIE)?.value ?? null;
}
