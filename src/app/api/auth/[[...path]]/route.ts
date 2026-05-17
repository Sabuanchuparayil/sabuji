import { handlers } from "@/lib/auth";
import { proxyToAuth } from "@/lib/proxy-to-auth";
import { proxyToService, getServiceBaseUrl } from "@/lib/bff-proxy";
import { TOKEN_COOKIE, REFRESH_TOKEN_COOKIE, getTokenCookieOptions, getRefreshTokenCookieOptions } from "@/lib/bff-token";
import { checkRateLimitAsync, getClientIp } from "@/lib/rateLimit";
import { extractToken } from "@/lib/extract-token";
import { bffJwtSecret } from "@/lib/bff-service-secrets";
import jwt from "jsonwebtoken";
import { NextRequest, NextResponse } from "next/server";

interface JwtPayload {
  sub: string;
  email: string;
  name?: string;
  agencyId: string | null;
  agencyRole: string;
  isPlatformAdmin: boolean;
  permissions?: string[];
  stakeholderClients?: { clientId: string; role: string }[];
}

async function handleSession(request: NextRequest): Promise<NextResponse> {
  const token = extractToken(request);
  if (!token) return NextResponse.json({ user: null });
  const secret = bffJwtSecret();
  if (!secret) return NextResponse.json({ user: null });
  try {
    const payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as JwtPayload;
    return NextResponse.json({
      user: { id: payload.sub, email: payload.email, name: payload.name },
      agencyId: payload.agencyId,
      agencyRole: payload.agencyRole,
      isPlatformAdmin: payload.isPlatformAdmin,
      permissions: Array.isArray(payload.permissions) ? payload.permissions : [],
      stakeholderClients: payload.stakeholderClients,
    });
  } catch {
    return NextResponse.json({ user: null });
  }
}

const SKIP_PROXY = new Set<string>();
// Delegate to NextAuth (single catch-all avoids conflict with [...nextauth])
const NEXTAUTH_PATHS = new Set(["signin", "callback", "signout", "csrf", "providers"]);

function shouldUseNextAuth(path: string[] | undefined): boolean {
  return !path?.length || (path[0] ? NEXTAUTH_PATHS.has(path[0]) : false);
}

function ensureAuthSecret(): void {
  if (process.env.NODE_ENV === "production" && !process.env.NEXTAUTH_SECRET && !process.env.AUTH_SECRET) {
    throw new Error("NEXTAUTH_SECRET or AUTH_SECRET must be set in production");
  }
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  if (path?.[0] === "session") return handleSession(request);
  if (path?.[0] === "error") {
    const errorType = request.nextUrl.searchParams.get("error") ?? "unknown";
    return NextResponse.redirect(new URL(`/auth/login?error=${encodeURIComponent(errorType)}`, request.url));
  }
  if (path?.[0] && SKIP_PROXY.has(path[0])) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (shouldUseNextAuth(path)) {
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
  const refreshToken = data.refreshToken as string | undefined;
  if (refreshToken && typeof refreshToken === "string") {
    response.cookies.set(REFRESH_TOKEN_COOKIE, refreshToken, getRefreshTokenCookieOptions());
  }
  return response;
}

/** OAuth code exchange returns JWT; set cookie like email/password login. */
async function handleOAuthExchange(request: NextRequest, path: string[]): Promise<NextResponse> {
  const authUrl = process.env.AUTH_SERVICE_URL;
  if (!authUrl) {
    return NextResponse.json({ error: "Auth service not configured" }, { status: 503 });
  }
  let body: string;
  try {
    body = await request.text();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  const base = getServiceBaseUrl("auth");
  const pathStr = `/${path.join("/")}`;
  let res: Response;
  try {
    res = await fetch(`${base.replace(/\/$/, "")}${pathStr}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    return NextResponse.json(
      { error: "Auth service unavailable", code: "SERVICE_UNREACHABLE" },
      { status: 503 }
    );
  }
  let data: Record<string, unknown>;
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid response from auth service" }, { status: 502 });
  }
  if (!res.ok) {
    return NextResponse.json(data, { status: res.status });
  }
  const token = data.token;
  if (typeof token !== "string" || !token) {
    return NextResponse.json(data, { status: res.status });
  }
  const response = NextResponse.json({ user: data.user ?? data, ok: true });
  response.cookies.set(TOKEN_COOKIE, token, getTokenCookieOptions());
  const refreshToken = data.refreshToken as string | undefined;
  if (refreshToken && typeof refreshToken === "string") {
    response.cookies.set(REFRESH_TOKEN_COOKIE, refreshToken, getRefreshTokenCookieOptions());
  }
  return response;
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  if (path?.[0] === "login") return handleLogin(request);
  if (
    path?.[0] === "oauth" &&
    (path?.[1] === "google" || path?.[1] === "facebook" || path?.[1] === "github") &&
    path?.[2] !== "authorize"
  ) {
    return handleOAuthExchange(request, path);
  }
  if (path?.[0] === "session") return NextResponse.json({ error: "Method not allowed" }, { status: 405 });
  if (path?.[0] && SKIP_PROXY.has(path[0])) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (shouldUseNextAuth(path)) {
    ensureAuthSecret();
    const ip = getClientIp(request);
    const { allowed, retryAfter } = await checkRateLimitAsync(ip, "login");
    if (!allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Try again later." },
        { status: 429, headers: retryAfter ? { "Retry-After": String(retryAfter) } : undefined }
      );
    }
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
  }
  return proxyToAuth(request, path);
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToAuth(request, path);
}
