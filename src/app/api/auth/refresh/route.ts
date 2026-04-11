import { NextRequest, NextResponse } from "next/server";
import { getServiceBaseUrl } from "@/lib/env";
import {
  TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  getTokenCookieOptions,
  getRefreshTokenCookieOptions,
} from "@/lib/bff-token";

export async function POST(req: NextRequest) {
  const refreshToken = req.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
  if (!refreshToken) {
    return NextResponse.json({ error: "No refresh token" }, { status: 401 });
  }

  const authUrl = process.env.AUTH_SERVICE_URL;
  if (!authUrl) {
    return NextResponse.json({ error: "Auth service not configured" }, { status: 503 });
  }

  const internalToken = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (internalToken) headers["x-internal-token"] = internalToken;

  try {
    const baseUrl = getServiceBaseUrl("auth").replace(/\/$/, "");
    const res = await fetch(`${baseUrl}/refresh`, {
      method: "POST",
      headers,
      body: JSON.stringify({ refreshToken }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      const response = NextResponse.json({ error: "Refresh failed" }, { status: 401 });
      response.cookies.set(TOKEN_COOKIE, "", { path: "/", maxAge: 0 });
      response.cookies.set(REFRESH_TOKEN_COOKIE, "", { path: "/", maxAge: 0 });
      return response;
    }

    const data = await res.json();
    const newToken = data.token as string;
    const newRefreshToken = data.refreshToken as string;

    if (!newToken || !newRefreshToken) {
      return NextResponse.json({ error: "Invalid response" }, { status: 502 });
    }

    const response = NextResponse.json({ ok: true });
    response.cookies.set(TOKEN_COOKIE, newToken, getTokenCookieOptions());
    response.cookies.set(REFRESH_TOKEN_COOKIE, newRefreshToken, getRefreshTokenCookieOptions());
    return response;
  } catch (e) {
    console.error("[/api/auth/refresh] failed:", e);
    return NextResponse.json({ error: "Auth service unavailable" }, { status: 503 });
  }
}
