import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { getServiceBaseUrl } from "@/lib/bff-proxy";
import { extractToken } from "@/lib/extract-token";
import { getOrCreateCorrelationId, mergeCorrelationResponseHeaders } from "@/lib/correlation-id";

/**
 * Proxy a Next.js request to the Social service.
 * pathSegments: e.g. ["connections", "auth-url"] for /api/social/connections/auth-url
 */
export async function proxyToSocial(
  request: NextRequest,
  pathSegments: string[] | undefined
): Promise<NextResponse> {
  const correlationId = getOrCreateCorrelationId(request);
  const base = getServiceBaseUrl("social");
  const path =
    pathSegments && pathSegments.length > 0
      ? `/${pathSegments.join("/")}`
      : "";
  const url = new URL(base + path);
  request.nextUrl.searchParams.forEach((value, key) => url.searchParams.set(key, value));
  const token = extractToken(request);
  const isOAuthCallback = pathSegments?.[0] === "connections" && pathSegments?.[1] === "callback";
  if (!token && !isOAuthCallback) {
    console.error("[proxy-to-social] No sabuji_token cookie found. Path:", path, "Method:", request.method);
    return NextResponse.json(
      { error: "Session expired. Please sign in again.", code: "NO_TOKEN" },
      { status: 401, headers: { "x-correlation-id": correlationId } }
    );
  }

  const secret = process.env.JWT_SECRET;
  const internalToken = process.env.INTERNAL_SERVICE_TOKEN;
  type PayloadShape = {
    sub?: string;
    email?: string;
    name?: string;
    agencyId?: string | null;
    agencyRole?: string;
    isPlatformAdmin?: boolean;
    permissions?: string[];
    stakeholderClients?: unknown[];
  };
  let payload: PayloadShape | null = null;
  if (secret && token) {
    try {
      payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as PayloadShape;
    } catch {
      return NextResponse.json(
        { error: "Session expired or invalid. Please sign in again.", code: "TOKEN_INVALID" },
        { status: 401, headers: { "x-correlation-id": correlationId } }
      );
    }
  }

  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    if (key.toLowerCase() !== "host" && key.toLowerCase() !== "connection") {
      headers[key] = value;
    }
  });
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (internalToken && payload?.sub) {
    headers["x-internal-token"] = internalToken;
    headers["x-user-id"] = payload.sub;
    headers["x-user-email"] = payload.email ?? "";
    headers["x-user-name"] = payload.name ?? "";
    headers["x-agency-id"] = payload.agencyId ?? "";
    headers["x-agency-role"] = payload.agencyRole ?? "";
    headers["x-is-platform-admin"] = payload.isPlatformAdmin ? "true" : "false";
    if (payload.permissions && Array.isArray(payload.permissions)) {
      headers["x-user-permissions"] = JSON.stringify(payload.permissions);
    }
    if (payload.stakeholderClients && Array.isArray(payload.stakeholderClients)) {
      headers["x-stakeholder-clients"] = JSON.stringify(payload.stakeholderClients);
    }
  }
  headers["x-correlation-id"] = correlationId;
  let body: string | undefined;
  try {
    body = await request.text();
  } catch (err) {
    console.error("Social proxy: failed to read request body", err);
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400, headers: { "x-correlation-id": correlationId } }
    );
  }
  let res: Response;
  try {
    res = await fetch(url.toString(), {
      method: request.method,
      headers,
      body: body || undefined,
      redirect: "manual",
      signal: AbortSignal.timeout(60_000),
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Social service unavailable", code: "SERVICE_UNREACHABLE" },
      { status: 503, headers: { "x-correlation-id": correlationId } }
    );
  }

  if (res.status >= 300 && res.status < 400) {
    const location = res.headers.get("location");
    const out = new NextResponse(null, { status: res.status, statusText: res.statusText });
    if (location) out.headers.set("Location", location);
    out.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
    out.headers.set("x-correlation-id", res.headers.get("x-correlation-id")?.trim() || correlationId);
    return out;
  }

  const data = await res.text();
  const contentType = res.headers.get("content-type") ?? "application/json";

  if (res.status === 401 && payload) {
    console.warn("[proxy-to-social] upstream 401 despite valid BFF token — treating as 502.");
    return NextResponse.json(
      { error: "Service authentication mismatch.", code: "UPSTREAM_AUTH_MISMATCH" },
      { status: 502, headers: mergeCorrelationResponseHeaders(correlationId, res, {}) }
    );
  }

  return new NextResponse(data, {
    status: res.status,
    statusText: res.statusText,
    headers: mergeCorrelationResponseHeaders(correlationId, res, {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
    }),
  });
}
