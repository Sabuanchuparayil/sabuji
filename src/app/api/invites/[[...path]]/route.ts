import { NextRequest, NextResponse } from "next/server";
import { checkRateLimitAsync, getClientIp } from "@/lib/rateLimit";
import { getServiceBaseUrl } from "@/lib/bff-proxy";
import { getOrCreateCorrelationId, mergeCorrelationResponseHeaders } from "@/lib/correlation-id";
import { bffInternalServiceToken } from "@/lib/bff-service-secrets";
import { copyIncomingHeadersForUpstream } from "@/lib/proxy-forward-headers";
import { extractToken } from "@/lib/extract-token";
import { fetchWithRetry } from "@/lib/fetch-with-retry";

/**
 * Proxy invite requests to clients-service WITHOUT requiring authentication.
 * Invite validation and acceptance are public flows — the user hasn't signed in yet.
 */
async function proxyInvitePublic(
  request: NextRequest,
  pathSegments: string[] | undefined
): Promise<NextResponse> {
  const correlationId = getOrCreateCorrelationId(request);
  let base: string;
  try {
    base = getServiceBaseUrl("clients");
  } catch (err) {
    console.error("[proxy-invites] CLIENTS_SERVICE_URL missing:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "Service unavailable", code: "SERVICE_CONFIG_MISSING" },
      { status: 503, headers: { "x-correlation-id": correlationId } }
    );
  }

  const path = pathSegments?.length ? `/invites/${pathSegments.join("/")}` : "/invites";
  const url = new URL(base + path);
  request.nextUrl.searchParams.forEach((value, key) => url.searchParams.set(key, value));

  const headers = copyIncomingHeadersForUpstream(request);
  headers["x-correlation-id"] = correlationId;

  const internalToken = bffInternalServiceToken();
  if (internalToken) {
    headers["x-internal-token"] = internalToken;
  }

  const token = extractToken(request);
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let body: string | undefined;
  try {
    body = await request.text();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  let res: Response;
  try {
    res = await fetchWithRetry(
      url.toString(),
      {
        method: request.method,
        headers,
        body: body || undefined,
        signal: AbortSignal.timeout(30_000),
      },
      { maxRetries: 1, baseDelayMs: 500 },
    );
  } catch (err) {
    console.error("[proxy-invites] fetch failed:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "Service unavailable", code: "SERVICE_UNREACHABLE" },
      { status: 503, headers: { "x-correlation-id": correlationId } }
    );
  }

  let data: string;
  try {
    data = await res.text();
  } catch {
    return NextResponse.json(
      { error: "Invalid response from service" },
      { status: 502, headers: { "x-correlation-id": correlationId } }
    );
  }

  const contentType = res.headers.get("content-type") ?? "application/json";
  return new NextResponse(data, {
    status: res.status,
    statusText: res.statusText,
    headers: mergeCorrelationResponseHeaders(correlationId, res, { "Content-Type": contentType }),
  });
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyInvitePublic(request, path);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  if (path?.[1] === "accept") {
    const ip = getClientIp(request);
    const { allowed, retryAfter } = await checkRateLimitAsync(ip, "invite_accept");
    if (!allowed) {
      return NextResponse.json(
        { error: "Too many invite attempts. Try again later." },
        { status: 429, headers: retryAfter ? { "Retry-After": String(retryAfter) } : undefined }
      );
    }
  }
  return proxyInvitePublic(request, path);
}
