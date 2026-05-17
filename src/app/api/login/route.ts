import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { proxyToService } from "@/lib/bff-proxy";
import { TOKEN_COOKIE, REFRESH_TOKEN_COOKIE, getTokenCookieOptions, getRefreshTokenCookieOptions } from "@/lib/bff-token";
import { checkRateLimitAsync, getClientIp } from "@/lib/rateLimit";
import { bffJwtSecret } from "@/lib/bff-service-secrets";

/**
 * POST /api/login - Login via Auth service, set JWT cookie.
 * Separate from /api/auth/* to avoid catch-all routing issues.
 */
export async function POST(request: NextRequest) {
  const authUrl = process.env.AUTH_SERVICE_URL;
  if (!authUrl || (!authUrl.startsWith("http") && !authUrl.startsWith("/"))) {
    console.error("[/api/login] AUTH_SERVICE_URL not configured:", authUrl ?? "(unset)");
    return NextResponse.json(
      { error: "Auth service not configured. Set AUTH_SERVICE_URL on this service." },
      { status: 503 }
    );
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

  let parsed: Record<string, unknown> = {};
  try { parsed = JSON.parse(body); } catch { /* not json */ }

  const bareToken =
    typeof parsed.token === "string" && parsed.token.trim() !== ""
      ? parsed.token.trim()
      : typeof parsed.magicToken === "string" && parsed.magicToken.trim() !== ""
        ? parsed.magicToken.trim()
        : "";
  const isCredentialLogin =
    typeof parsed.email === "string" &&
    parsed.email.trim().length > 0 &&
    typeof parsed.password === "string";

  if (bareToken && !isCredentialLogin) {
    const secret = bffJwtSecret();
    if (!secret) return NextResponse.json({ error: "Server misconfiguration" }, { status: 500 });
    try {
      const payload = jwt.verify(bareToken, secret, { algorithms: ["HS256"] }) as Record<string, unknown>;
      const response = NextResponse.json({
        user: { id: payload.sub, email: payload.email, name: payload.name },
        agencyId: payload.agencyId ?? null,
        agencyRole: payload.agencyRole,
        isPlatformAdmin: payload.isPlatformAdmin,
        stakeholderClients: payload.stakeholderClients,
      });
      response.cookies.set(TOKEN_COOKIE, bareToken, getTokenCookieOptions());
      const rt = typeof parsed.refreshToken === "string" ? parsed.refreshToken.trim() : "";
      if (rt) {
        response.cookies.set(REFRESH_TOKEN_COOKIE, rt, getRefreshTokenCookieOptions());
      }
      return response;
    } catch {
      return NextResponse.json({ error: "Invalid or expired session token" }, { status: 401 });
    }
  }

  const clientIp = ip !== "unknown" ? ip : undefined;
  const fwd = request.headers.get("x-forwarded-for");
  let res: Response;
  try {
    res = await proxyToService("auth", "/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(clientIp ? { "x-real-ip": clientIp } : {}),
        ...(fwd ? { "x-forwarded-for": fwd } : clientIp ? { "x-forwarded-for": clientIp } : {}),
      },
      body,
      signal: AbortSignal.timeout(15000),
    });
  } catch (err) {
    console.error("[/api/login] Proxy to auth failed:", err instanceof Error ? err.message : err);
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
  if (!token || typeof token !== "string") {
    console.error("[/api/login] Auth service response missing 'token'. Keys:", Object.keys(data));
    return NextResponse.json(data, { status: res.status });
  }
  const cookieOpts = getTokenCookieOptions();

  // Decode the JWT to include full session data in the response body.
  // This allows the client to determine the redirect without a separate session fetch,
  // avoiding any timing issues with cookie storage.
  let session: Record<string, unknown> = { user: data.user ?? data };
  try {
    const secret = bffJwtSecret();
    if (secret) {
      const payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as Record<string, unknown>;
      session = {
        user: { id: payload.sub, email: payload.email, name: payload.name },
        agencyId: payload.agencyId ?? null,
        agencyRole: payload.agencyRole,
        isPlatformAdmin: payload.isPlatformAdmin,
        stakeholderClients: payload.stakeholderClients,
      };
    }
  } catch {
    // Fall back to basic user data
  }

  const response = NextResponse.json(session);
  response.cookies.set(TOKEN_COOKIE, token, cookieOpts);
  const refreshToken = data.refreshToken as string | undefined;
  if (refreshToken) {
    response.cookies.set(REFRESH_TOKEN_COOKIE, refreshToken, getRefreshTokenCookieOptions());
  }
  return response;
}
