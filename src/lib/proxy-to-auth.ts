import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { getServiceBaseUrl } from "@/lib/bff-proxy";
import { extractToken } from "@/lib/extract-token";
import { getOrCreateCorrelationId, mergeCorrelationResponseHeaders } from "@/lib/correlation-id";
import { bffJwtSecret } from "@/lib/bff-service-secrets";
import { copyIncomingHeadersForUpstream } from "@/lib/proxy-forward-headers";
import { fetchWithRetry } from "@/lib/fetch-with-retry";

export async function proxyToAuth(
  request: NextRequest,
  pathSegments: string[] | undefined
): Promise<NextResponse> {
  const correlationId = getOrCreateCorrelationId(request);
  let base: string;
  try {
    base = getServiceBaseUrl("auth");
  } catch (err) {
    console.error("[proxy-to-auth] AUTH_SERVICE_URL missing or invalid:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "Auth service unavailable", code: "SERVICE_CONFIG_MISSING" },
      { status: 503, headers: { "x-correlation-id": correlationId } }
    );
  }
  const path =
    pathSegments && pathSegments.length > 0
      ? `/${pathSegments.join("/")}`
      : "";
  const url = new URL(base + path);
  request.nextUrl.searchParams.forEach((value, key) => url.searchParams.set(key, value));
  const token = extractToken(request);
  const headers = copyIncomingHeadersForUpstream(request);
  if (token) headers["Authorization"] = `Bearer ${token}`;
  headers["x-correlation-id"] = correlationId;

  const secret = bffJwtSecret();
  let tokenValid = false;
  if (token && secret) {
    try {
      jwt.verify(token, secret, { algorithms: ["HS256"] });
      tokenValid = true;
    } catch { /* token invalid locally */ }
  }

  let body: string | undefined;
  try {
    body = await request.text();
  } catch (err) {
    console.error("Auth proxy: failed to read request body", err);
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400, headers: { "x-correlation-id": correlationId } }
    );
  }
  let res: Response;
  try {
    res = await fetchWithRetry(
      url.toString(),
      {
        method: request.method,
        headers,
        body: body || undefined,
        redirect: "manual",
        signal: AbortSignal.timeout(60_000),
      },
      { maxRetries: 2, baseDelayMs: 500 },
    );
  } catch (err) {
    console.error("[proxy-to-auth] fetch failed:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "Auth service unavailable", code: "SERVICE_UNREACHABLE" },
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

  if (res.status === 401 && tokenValid) {
    console.warn("[proxy-to-auth] upstream 401 despite valid BFF token — treating as 502. Path:", path);
    return NextResponse.json(
      { error: "Service authentication mismatch.", code: "UPSTREAM_AUTH_MISMATCH" },
      { status: 502, headers: mergeCorrelationResponseHeaders(correlationId, res, {}) }
    );
  }

  let data: string;
  try {
    data = await res.text();
  } catch (err) {
    console.error("[proxy-to-auth] failed to read response:", err);
    return NextResponse.json(
      { error: "Invalid response from auth service", code: "BAD_RESPONSE" },
      { status: 502, headers: { "x-correlation-id": correlationId } }
    );
  }
  const contentType = res.headers.get("content-type") ?? "application/json";
  const h = mergeCorrelationResponseHeaders(correlationId, res, {
    "Content-Type": contentType,
    "Cache-Control": "no-store",
  });
  return new NextResponse(data, {
    status: res.status,
    statusText: res.statusText,
    headers: h,
  });
}
