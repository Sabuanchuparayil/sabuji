import { handlers } from "@/lib/auth";
import { proxyToAuth } from "@/lib/proxy-to-auth";
import { checkRateLimitAsync, recordAttempt, getClientIp } from "@/lib/rateLimit";
import { NextRequest, NextResponse } from "next/server";

// Handled by explicit routes (login, session)
const SKIP_PROXY = new Set(["login", "session"]);
// Delegate to NextAuth (single catch-all avoids conflict with [...nextauth])
const NEXTAUTH_PATHS = new Set(["signin", "callback", "signout", "csrf", "providers"]);

function useNextAuth(path: string[] | undefined): boolean {
  return !path?.length || (path[0] ? NEXTAUTH_PATHS.has(path[0]) : false);
}

function ensureAuthSecret(): void {
  if (process.env.NODE_ENV === "production" && !process.env.NEXTAUTH_SECRET && !process.env.AUTH_SECRET) {
    throw new Error("NEXTAUTH_SECRET or AUTH_SECRET must be set in production");
  }
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  if (path?.[0] && SKIP_PROXY.has(path[0])) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (useNextAuth(path)) {
    ensureAuthSecret();
    return handlers.GET(request);
  }
  return proxyToAuth(request, path);
}

const RATE_LIMIT_PROXY_PATHS: Record<string, string> = {
  signup: "signup",
  "forgot-password": "forgot",
  "reset-password": "forgot",
};

export async function POST(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  if (path?.[0] && SKIP_PROXY.has(path[0])) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (useNextAuth(path)) {
    ensureAuthSecret();
    const ip = getClientIp(request);
    const { allowed, retryAfter } = await checkRateLimitAsync(ip, "login");
    if (!allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Try again later." },
        { status: 429, headers: retryAfter ? { "Retry-After": String(retryAfter) } : undefined }
      );
    }
    recordAttempt(ip, "login");
    return handlers.POST(request);
  }
  const first = path?.[0];
  const suffix = first && RATE_LIMIT_PROXY_PATHS[first];
  if (suffix) {
    const ip = getClientIp(request);
    const { allowed, retryAfter } = await checkRateLimitAsync(ip, suffix);
    if (!allowed) {
      return NextResponse.json(
        { error: "Too many attempts. Try again later." },
        { status: 429, headers: retryAfter ? { "Retry-After": String(retryAfter) } : undefined }
      );
    }
    recordAttempt(ip, suffix);
  }
  return proxyToAuth(request, path);
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToAuth(request, path);
}
