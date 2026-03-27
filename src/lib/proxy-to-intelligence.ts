import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { getServiceBaseUrl } from "@/lib/bff-proxy";
import { extractToken } from "@/lib/extract-token";
import { getOrCreateCorrelationId, mergeCorrelationResponseHeaders } from "@/lib/correlation-id";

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

  const secret = process.env.JWT_SECRET;
  const internalToken = process.env.INTERNAL_SERVICE_TOKEN;
  let tokenSub: string | undefined;
  if (secret) {
    try {
      const p = jwt.verify(token, secret, { algorithms: ["HS256"] }) as { sub?: string };
      tokenSub = p?.sub;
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
  headers["Authorization"] = `Bearer ${token}`;
  if (internalToken && tokenSub) headers["x-internal-token"] = internalToken;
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

  let res: Response;
  try {
    res = await fetch(url.toString(), {
      method: request.method,
      headers,
      body: body || undefined,
      signal: AbortSignal.timeout(25000),
    });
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

  if (res.status === 401 && tokenSub) {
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
