import { handlers } from "@/lib/auth";
import { proxyToAuth } from "@/lib/proxy-to-auth";
import { proxyToService } from "@/lib/bff-proxy";
import { TOKEN_COOKIE, getTokenCookieOptions } from "@/lib/bff-token";
import { checkRateLimitAsync, recordAttempt, getClientIp } from "@/lib/rateLimit";
import { NextRequest, NextResponse } from "next/server";

// Session has its own route; login is handled here when catch-all matches (dedicated route may not in some deployments)
const SKIP_PROXY = new Set(["session"]);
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

async function handleLogin(request: NextRequest): Promise<NextResponse> {
  const authUrl = process.env.AUTH_SERVICE_URL;
  if (!authUrl) {
    return NextResponse.json({ error: "Auth service not configured" }, { status: 503 });
  }
  const ip = getClientIp(request);
  const { allowed, retryAfter } = await checkRateLimitAsync(ip, "login");
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Try again later." },
      { status: 429, headers: retryAfter ? { "Retry-After": String(retryAfter) } : undefined }
    );
  }
  recordAttempt(ip, "login");
  const body = await request.text();
  let res: Response;
  try {
    res = await proxyToService("auth", "/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
  } catch {
    return NextResponse.json(
      { error: "Auth service unavailable", code: "SERVICE_UNREACHABLE" },
      { status: 503 }
    );
  }
  let data: Record<string, unknown>;
  try {
    data = await res.json();
  } catch {
    return NextResponse.json({ error: "Invalid response from auth service" }, { status: 502 });
  }
  if (!res.ok) {
    return NextResponse.json(data, { status: res.status });
  }
  const token = data.token as string | undefined;
  if (!token || typeof token !== "string") return NextResponse.json(data, { status: res.status });
  const response = NextResponse.json({ user: data.user ?? data });
  response.cookies.set(TOKEN_COOKIE, token, getTokenCookieOptions());
  return response;
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  if (path?.[0] === "login") return handleLogin(request);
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
