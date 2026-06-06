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
 * Proxy a Next.js request to the Clients service.
 * pathPrefix: e.g. "clients", "portal", "invites" - the path after /api/ that maps to backend /clients, /portal, /invites.
 * pathSegments: the rest of the path (e.g. ["xyz", "strategy"] for /api/clients/xyz/strategy).
 */
export async function proxyToClients(
  request: NextRequest,
  pathPrefix: string,
  pathSegments: string[] | undefined
): Promise<NextResponse> {
  const correlationId = getOrCreateCorrelationId(request);
  let base: string;
  try {
    base = getServiceBaseUrl("clients");
  } catch (err) {
    console.error("[proxy-to-clients] CLIENTS_SERVICE_URL missing or invalid:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      {
        error: "Clients service unavailable",
        code: "SERVICE_CONFIG_MISSING",
        hint: "Set CLIENTS_SERVICE_URL on the BFF to your public clients-service HTTPS origin (Railway → bff → Variables).",
      },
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
    headers["x-agency-id"] = payload.agencyId ?? "";
    headers["x-agency-role"] = payload.agencyRole ?? "";
    headers["x-is-platform-admin"] = payload.isPlatformAdmin ? "true" : "false";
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
    console.error("Clients proxy: failed to read request body", err);
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400, headers: { "x-correlation-id": correlationId } }
    );
  }
  const isWrite = request.method !== "GET" && request.method !== "HEAD";
  const timeoutMs = isWrite ? 600_000 : 180_000;
  const cb = getCircuitBreaker("clients-service", { failureThreshold: 5, resetTimeoutMs: 30_000 });
  let res: Response;
  try {
    res = await cb.exec(() =>
      fetchWithRetry(
        url.toString(),
        {
          method: request.method,
          headers,
          body: body || undefined,
          signal: AbortSignal.timeout(timeoutMs),
        },
        { maxRetries: isWrite ? 0 : 2, baseDelayMs: 500 },
      ),
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown";
    const isCircuitOpen = msg.includes("Circuit breaker");
    console.error("[proxy-to-clients] fetch failed:", msg, "url:", url.toString());
    return NextResponse.json(
      { error: "Clients service unavailable", code: isCircuitOpen ? "CIRCUIT_OPEN" : "SERVICE_UNREACHABLE" },
      { status: 503, headers: { "x-correlation-id": correlationId } }
    );
  }
  let data: string;
  try {
    data = await res.text();
  } catch (err) {
    console.error("[proxy-to-clients] failed to read response:", err);
    return NextResponse.json(
      { error: "Invalid response from clients service", code: "BAD_RESPONSE" },
      { status: 502, headers: { "x-correlation-id": correlationId } }
    );
  }
  const contentType = res.headers.get("content-type") ?? "application/json";

  if (res.status === 401 && payload) {
    console.warn("[proxy-to-clients] upstream 401 despite valid BFF token — treating as 502. Path:", path);
    return NextResponse.json(
      { error: "Service authentication mismatch. Please contact your administrator.", code: "UPSTREAM_AUTH_MISMATCH" },
      {
        status: 502,
        headers: mergeCorrelationResponseHeaders(correlationId, res, {}),
      }
    );
  }

  return new NextResponse(data, {
    status: res.status,
    statusText: res.statusText,
    headers: mergeCorrelationResponseHeaders(correlationId, res, { "Content-Type": contentType }),
  });
}

/**
 * Make an authenticated POST request to the Clients service with a JSON body.
 * Used by upload routes that need to create resources after processing files.
 */
export async function postToClientsService(
  request: NextRequest,
  path: string,
  body: Record<string, unknown>
): Promise<Response> {
  const correlationId = getOrCreateCorrelationId(request);
  let base: string;
  try {
    base = getServiceBaseUrl("clients");
  } catch {
    throw new Error("SERVICE_CONFIG_MISSING");
  }
  const url = path.startsWith("/") ? `${base}${path}` : `${base}/${path}`;
  const token = extractToken(request);
  if (!token) {
    throw new Error("NO_TOKEN");
  }
  const secret = bffJwtSecret();
  const internalToken = bffInternalServiceToken();
  type PayloadShape = { sub?: string; email?: string; name?: string; agencyId?: string | null; agencyRole?: string; isPlatformAdmin?: boolean; stakeholderClients?: unknown[]; permissions?: string[]; jti?: string };
  let payload: PayloadShape | null = null;
  if (secret) {
    try {
      payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as PayloadShape;
      if (payload.jti && (await isAccessTokenRevoked(payload.jti))) {
        throw new Error("TOKEN_REVOKED");
      }
    } catch (err) {
      if (err instanceof Error && err.message === "TOKEN_REVOKED") throw err;
      throw new Error("TOKEN_INVALID");
    }
  }
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
    "x-correlation-id": correlationId,
  };
  if (internalToken && payload?.sub) {
    headers["x-internal-token"] = internalToken;
    headers["x-user-id"] = payload.sub;
    headers["x-user-email"] = payload.email ?? "";
    headers["x-user-name"] = payload.name ?? "";
    headers["x-agency-id"] = payload.agencyId ?? "";
    headers["x-agency-role"] = payload.agencyRole ?? "";
    headers["x-is-platform-admin"] = payload.isPlatformAdmin ? "true" : "false";
    if (payload.stakeholderClients && Array.isArray(payload.stakeholderClients)) {
      headers["x-stakeholder-clients"] = JSON.stringify(payload.stakeholderClients);
    }
    if (payload.permissions && Array.isArray(payload.permissions)) {
      headers["x-user-permissions"] = JSON.stringify(payload.permissions);
    }
  }
  return fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(120_000),
  });
}
