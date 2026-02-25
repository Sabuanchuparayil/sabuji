import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { getServiceBaseUrl } from "@/lib/bff-proxy";
import { extractToken } from "@/lib/extract-token";

export async function proxyToPlatform(
  request: NextRequest,
  pathPrefix: string,
  pathSegments: string[] | undefined
): Promise<NextResponse> {
  let base: string;
  try {
    base = getServiceBaseUrl("platform");
  } catch (err) {
    console.error("[proxy-to-platform] PLATFORM_SERVICE_URL missing or invalid:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "Platform service unavailable", code: "SERVICE_CONFIG_MISSING" },
      { status: 503 }
    );
  }
  const path =
    pathSegments && pathSegments.length > 0
      ? `/${pathPrefix}/${pathSegments.join("/")}`
      : `/${pathPrefix}`;
  const url = new URL(base + path);
  request.nextUrl.searchParams.forEach((value, key) => url.searchParams.set(key, value));

  const token = extractToken(request);
  if (!token) {
    const cookieHeader = request.headers.get("cookie") || "(empty)";
    const authHeader = request.headers.get("authorization") || "(none)";
    const cookieNames = Array.from(request.cookies.getAll()).map(c => c.name);
    return NextResponse.json({
      error: "Session expired. Please sign in again.",
      code: "NO_TOKEN",
      debug: {
        cookieNames,
        hasCookieHeader: cookieHeader !== "(empty)",
        hasAuthHeader: authHeader !== "(none)",
        authHeaderLen: authHeader.length,
        path,
        method: request.method,
      },
    }, { status: 401 });
  }

  // Pre-flight: verify token and decode payload
  const secret = process.env.JWT_SECRET;
  const internalToken = process.env.INTERNAL_SERVICE_TOKEN;
  type PayloadShape = { sub?: string; email?: string; name?: string; isPlatformAdmin?: boolean };
  let payload: PayloadShape | null = null;

  if (secret) {
    try {
      payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as PayloadShape;
    } catch {
      return NextResponse.json({
        error: "Session expired or invalid. Please sign in again.",
        code: "TOKEN_INVALID",
      }, { status: 401 });
    }
  }

  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    if (key.toLowerCase() !== "host" && key.toLowerCase() !== "connection") {
      headers[key] = value;
    }
  });
  headers["Authorization"] = `Bearer ${token}`;

  // Platform may not receive Authorization (Railway edge). Use internal token + user context
  // so platform can authenticate without JWT in transit.
  if (internalToken && payload?.isPlatformAdmin && payload?.sub) {
    headers["x-internal-token"] = internalToken;
    headers["x-admin-user-id"] = payload.sub;
    headers["x-admin-email"] = payload.email ?? "";
    headers["x-admin-name"] = payload.name ?? "";
    headers["x-admin-is-platform-admin"] = "true";
  }
  let body: string | undefined;
  try {
    body = await request.text();
  } catch (err) {
    console.error("Platform proxy: failed to read request body", err);
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  let res: Response;
  try {
    res = await fetch(url.toString(), {
      method: request.method,
      headers,
      body: body || undefined,
      signal: AbortSignal.timeout(25000),
    });
  } catch (err) {
    console.error("[proxy-to-platform] fetch failed:", err instanceof Error ? err.message : err, "url:", url.toString());
    return NextResponse.json(
      { error: "Platform service unavailable", code: "SERVICE_UNREACHABLE" },
      { status: 503 }
    );
  }
  let data: string;
  try {
    data = await res.text();
  } catch (err) {
    console.error("[proxy-to-platform] failed to read response:", err);
    return NextResponse.json(
      { error: "Invalid response from platform service", code: "BAD_RESPONSE" },
      { status: 502 }
    );
  }
  const contentType = res.headers.get("content-type") ?? "application/json";

  // Platform returned 401 but BFF verified the token — likely JWT_SECRET mismatch
  if (res.status === 401 && secret) {
    return NextResponse.json({
      error: "Platform service rejected the token. Ensure JWT_SECRET is identical on Auth, BFF, and Platform services in Railway.",
      code: "PLATFORM_AUTH_FAILED",
    }, { status: 401 });
  }

  return new NextResponse(data, {
    status: res.status,
    statusText: res.statusText,
    headers: { "Content-Type": contentType },
  });
}
