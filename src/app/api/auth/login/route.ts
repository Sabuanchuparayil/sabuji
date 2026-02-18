import { NextRequest, NextResponse } from "next/server";
import { proxyToService } from "@/lib/bff-proxy";
import { setTokenCookie } from "@/lib/bff-token";
import { checkRateLimitAsync, recordAttempt, getClientIp } from "@/lib/rateLimit";

/**
 * Microservices mode: proxy to Auth service and set JWT cookie.
 * When AUTH_SERVICE_URL is not set, this route is not used (NextAuth handles /api/auth/[...nextauth]).
 */
export async function POST(request: NextRequest) {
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
  response.cookies.set(setTokenCookie(token));
  return response;
}
