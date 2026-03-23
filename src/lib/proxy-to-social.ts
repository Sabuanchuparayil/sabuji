import { NextRequest, NextResponse } from "next/server";
import { getServiceBaseUrl } from "@/lib/bff-proxy";
import { extractToken } from "@/lib/extract-token";

/**
 * Proxy a Next.js request to the Social service.
 * pathSegments: e.g. ["connections", "auth-url"] for /api/social/connections/auth-url
 */
export async function proxyToSocial(
  request: NextRequest,
  pathSegments: string[] | undefined
): Promise<NextResponse> {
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
    return NextResponse.json({ error: "Session expired. Please sign in again.", code: "NO_TOKEN" }, { status: 401 });
  }
  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    if (key.toLowerCase() !== "host" && key.toLowerCase() !== "connection") {
      headers[key] = value;
    }
  });
  if (token) headers["Authorization"] = `Bearer ${token}`;
  let body: string | undefined;
  try {
    body = await request.text();
  } catch (err) {
    console.error("Social proxy: failed to read request body", err);
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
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
      { status: 503 }
    );
  }

  if (res.status >= 300 && res.status < 400) {
    const location = res.headers.get("location");
    const out = new NextResponse(null, { status: res.status, statusText: res.statusText });
    if (location) out.headers.set("Location", location);
    out.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
    return out;
  }

  const data = await res.text();
  const contentType = res.headers.get("content-type") ?? "application/json";
  const outHeaders = new Headers();
  outHeaders.set("Content-Type", contentType);
  outHeaders.set("Cache-Control", "no-store");
  return new NextResponse(data, {
    status: res.status,
    statusText: res.statusText,
    headers: outHeaders,
  });
}
