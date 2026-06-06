import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { getServiceBaseUrl } from "@/lib/bff-proxy";
import { extractToken } from "@/lib/extract-token";
import { getOrCreateCorrelationId, mergeCorrelationResponseHeaders } from "@/lib/correlation-id";
import { bffInternalServiceToken, bffJwtSecret } from "@/lib/bff-service-secrets";
import { copyIncomingHeadersForUpstream } from "@/lib/proxy-forward-headers";
import { fetchWithRetry } from "@/lib/fetch-with-retry";
import { getCircuitBreaker } from "@sabuji/shared";
import { isAccessTokenRevoked } from "@/lib/token-revocation";

/**
 * Proxy to platform-service WITHOUT requiring authentication.
 * Used for public flows like agency invite validation and acceptance.
 */
export async function proxyToPlatformPublic(
  request: NextRequest,
  pathPrefix: string,
  pathSegments: string[] | undefined
): Promise<NextResponse> {
  const correlationId = getOrCreateCorrelationId(request);
  let base: string;
  try {
    base = getServiceBaseUrl("platform");
  } catch (err) {
    console.error("[proxy-to-platform-public] PLATFORM_SERVICE_URL missing:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "Service unavailable", code: "SERVICE_CONFIG_MISSING" },
      { status: 503, headers: { "x-correlation-id": correlationId } }
    );
  }
  const path = pathSegments?.length ? `/${pathPrefix}/${pathSegments.join("/")}` : `/${pathPrefix}`;
  const url = new URL(base + path);
  request.nextUrl.searchParams.forEach((value, key) => url.searchParams.set(key, value));

  const headers = copyIncomingHeadersForUpstream(request);
  headers["x-correlation-id"] = correlationId;
  const internalToken = bffInternalServiceToken();
  if (internalToken) headers["x-internal-token"] = internalToken;
  const token = extractToken(request);
  if (token) headers["Authorization"] = `Bearer ${token}`;

  let body: string | undefined;
  try { body = await request.text(); } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }

  let res: Response;
  try {
    res = await fetchWithRetry(url.toString(), { method: request.method, headers, body: body || undefined, signal: AbortSignal.timeout(30_000) }, { maxRetries: 1, baseDelayMs: 500 });
  } catch (err) {
    console.error("[proxy-to-platform-public] fetch failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Service unavailable", code: "SERVICE_UNREACHABLE" }, { status: 503, headers: { "x-correlation-id": correlationId } });
  }

  let data: string;
  try { data = await res.text(); } catch { return NextResponse.json({ error: "Invalid response" }, { status: 502, headers: { "x-correlation-id": correlationId } }); }
  const contentType = res.headers.get("content-type") ?? "application/json";
  return new NextResponse(data, { status: res.status, statusText: res.statusText, headers: mergeCorrelationResponseHeaders(correlationId, res, { "Content-Type": contentType }) });
}

export async function proxyToPlatform(
  request: NextRequest,
  pathPrefix: string,
  pathSegments: string[] | undefined
): Promise<NextResponse> {
  const correlationId = getOrCreateCorrelationId(request);
  let base: string;
  try {
    base = getServiceBaseUrl("platform");
  } catch (err) {
    console.error("[proxy-to-platform] PLATFORM_SERVICE_URL missing or invalid:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "Platform service unavailable", code: "SERVICE_CONFIG_MISSING" },
      { status: 503, headers: { "x-correlation-id": correlationId } }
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
    return NextResponse.json(
      { error: "Session expired. Please sign in again.", code: "NO_TOKEN" },
      { status: 401, headers: { "x-correlation-id": correlationId } }
    );
  }

  // Pre-flight: verify token and decode payload
  const secret = bffJwtSecret();
  const internalToken = bffInternalServiceToken();
  type PayloadShape = { sub?: string; email?: string; name?: string; agencyId?: string | null; agencyRole?: string; isPlatformAdmin?: boolean; stakeholderClients?: unknown[]; permissions?: string[]; jti?: string };
  let payload: PayloadShape | null = null;

  if (secret) {
    try {
      payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as PayloadShape;
      if (payload.jti && (await isAccessTokenRevoked(payload.jti))) {
        return NextResponse.json(
          { error: "Session expired. Please sign in again.", code: "TOKEN_REVOKED" },
          { status: 401, headers: { "x-correlation-id": correlationId } }
        );
      }
    } catch {
      return NextResponse.json(
        { error: "Session expired or invalid. Please sign in again.", code: "TOKEN_INVALID" },
        { status: 401, headers: { "x-correlation-id": correlationId } }
      );
    }
  }

  const headers = copyIncomingHeadersForUpstream(request);
  headers["Authorization"] = `Bearer ${token}`;

  if (internalToken && payload?.sub) {
    headers["x-internal-token"] = internalToken;
    headers["x-user-id"] = payload.sub;
    headers["x-user-email"] = payload.email ?? "";
    headers["x-user-name"] = payload.name ?? "";
    headers["x-is-platform-admin"] = payload.isPlatformAdmin ? "true" : "false";
    headers["x-agency-id"] = payload.agencyId ?? "";
    headers["x-agency-role"] = payload.agencyRole ?? "";
    if (payload.stakeholderClients && Array.isArray(payload.stakeholderClients)) {
      headers["x-stakeholder-clients"] = JSON.stringify(payload.stakeholderClients);
    }
    if (payload.permissions && Array.isArray(payload.permissions)) {
      headers["x-user-permissions"] = JSON.stringify(payload.permissions);
    }
  }
  headers["x-correlation-id"] = correlationId;
  let body: string | undefined;
  try {
    body = await request.text();
  } catch (err) {
    console.error("Platform proxy: failed to read request body", err);
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400, headers: { "x-correlation-id": correlationId } }
    );
  }
  const cb = getCircuitBreaker("platform-service", { failureThreshold: 5, resetTimeoutMs: 30_000 });
  let res: Response;
  try {
    res = await cb.exec(() =>
      fetchWithRetry(
        url.toString(),
        {
          method: request.method,
          headers,
          body: body || undefined,
          signal: AbortSignal.timeout(25000),
        },
        { maxRetries: 2, baseDelayMs: 500 },
      ),
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isCircuitOpen = msg.includes("Circuit breaker");
    console.error("[proxy-to-platform] fetch failed:", msg, "url:", url.toString());
    return NextResponse.json(
      { error: "Platform service unavailable", code: isCircuitOpen ? "CIRCUIT_OPEN" : "SERVICE_UNREACHABLE" },
      { status: 503, headers: { "x-correlation-id": correlationId } }
    );
  }
  let data: string;
  try {
    data = await res.text();
  } catch (err) {
    console.error("[proxy-to-platform] failed to read response:", err);
    return NextResponse.json(
      { error: "Invalid response from platform service", code: "BAD_RESPONSE" },
      { status: 502, headers: { "x-correlation-id": correlationId } }
    );
  }
  const contentType = res.headers.get("content-type") ?? "application/json";

  let status = res.status;
  if (status === 401 && payload) {
    console.warn("[proxy-to-platform] upstream 401 despite valid BFF token — treating as 502 (service auth mismatch). Path:", path);
    status = 502;
    return NextResponse.json(
      { error: "Service authentication mismatch. Please contact your administrator.", code: "UPSTREAM_AUTH_MISMATCH" },
      { status: 502, headers: mergeCorrelationResponseHeaders(correlationId, res, {}) }
    );
  }

  return new NextResponse(data, {
    status,
    statusText: res.statusText,
    headers: mergeCorrelationResponseHeaders(correlationId, res, { "Content-Type": contentType }),
  });
}
