import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { getServiceBaseUrl } from "@/lib/bff-proxy";
import { extractToken } from "@/lib/extract-token";
import { getOrCreateCorrelationId, mergeCorrelationResponseHeaders } from "@/lib/correlation-id";
import { bffInternalServiceToken, bffJwtSecret } from "@/lib/bff-service-secrets";
import { copyIncomingHeadersForUpstream } from "@/lib/proxy-forward-headers";
import { fetchWithRetry } from "@/lib/fetch-with-retry";

export async function proxyToIntelligence(
  request: NextRequest,
  pathPrefix: string,
  pathSegments: string[] | undefined
): Promise<NextResponse> {
  const correlationId = getOrCreateCorrelationId(request);
  let base: string;
  try {
    base = getServiceBaseUrl("intelligence");
  } catch (err) {
    console.error("[proxy-to-intelligence] INTELLIGENCE_SERVICE_URL missing or invalid:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "Intelligence service unavailable", code: "SERVICE_CONFIG_MISSING" },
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
  type PayloadShape = { sub?: string; email?: string; name?: string; agencyId?: string | null; agencyRole?: string; isPlatformAdmin?: boolean };
  let payload: PayloadShape | null = null;
  if (secret) {
    try {
      payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as PayloadShape;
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
  }
  headers["x-correlation-id"] = correlationId;

  let body: string | undefined;
  try {
    body = await request.text();
  } catch (err) {
    console.error("Intelligence proxy: failed to read request body", err);
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400, headers: { "x-correlation-id": correlationId } }
    );
  }

  const isWrite = request.method !== "GET" && request.method !== "HEAD";
  let res: Response;
  try {
    res = await fetchWithRetry(
      url.toString(),
      {
        method: request.method,
        headers,
        body: body || undefined,
        signal: AbortSignal.timeout(isWrite ? 120_000 : 25_000),
      },
      { maxRetries: isWrite ? 0 : 2, baseDelayMs: 500 },
    );
  } catch (err) {
    console.error("[proxy-to-intelligence] fetch failed:", err instanceof Error ? err.message : err, "url:", url.toString());
    return NextResponse.json(
      { error: "Intelligence service unavailable", code: "SERVICE_UNREACHABLE" },
      { status: 503, headers: { "x-correlation-id": correlationId } }
    );
  }

  let data: string;
  try {
    data = await res.text();
  } catch (err) {
    console.error("[proxy-to-intelligence] failed to read response:", err);
    return NextResponse.json(
      { error: "Invalid response from intelligence service", code: "BAD_RESPONSE" },
      { status: 502, headers: { "x-correlation-id": correlationId } }
    );
  }
  const contentType = res.headers.get("content-type") ?? "application/json";

  if (res.status === 401 && payload) {
    console.warn("[proxy-to-intelligence] upstream 401 despite valid BFF token — treating as 502. Path:", path);
    return NextResponse.json(
      { error: "Service authentication mismatch.", code: "UPSTREAM_AUTH_MISMATCH" },
      { status: 502, headers: mergeCorrelationResponseHeaders(correlationId, res, {}) }
    );
  }

  return new NextResponse(data, {
    status: res.status,
    statusText: res.statusText,
    headers: mergeCorrelationResponseHeaders(correlationId, res, { "Content-Type": contentType }),
  });
}
