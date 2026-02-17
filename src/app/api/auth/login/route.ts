import { NextRequest, NextResponse } from "next/server";
import { proxyToService } from "@/lib/bff-proxy";
import { setTokenCookie } from "@/lib/bff-token";

/**
 * Microservices mode: proxy to Auth service and set JWT cookie.
 * When AUTH_SERVICE_URL is not set, this route is not used (NextAuth handles /api/auth/[...nextauth]).
 */
export async function POST(request: NextRequest) {
  const authUrl = process.env.AUTH_SERVICE_URL;
  if (!authUrl) {
    return NextResponse.json({ error: "Auth service not configured" }, { status: 503 });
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
  const data = await res.json();
  if (!res.ok) {
    return NextResponse.json(data, { status: res.status });
  }
  const token = data.token;
  if (!token) return NextResponse.json(data, { status: res.status });
  const response = NextResponse.json({ user: data.user ?? data });
  response.cookies.set(setTokenCookie(token));
  return response;
}
