import { NextRequest, NextResponse } from "next/server";
import { TOKEN_COOKIE } from "@/lib/bff-token";
import { getServiceBaseUrl } from "@/lib/bff-proxy";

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
  const token = request.cookies.get(TOKEN_COOKIE)?.value ?? null;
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
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Social service unavailable", code: "SERVICE_UNREACHABLE" },
      { status: 503 }
    );
  }
  const data = await res.text();
  const contentType = res.headers.get("content-type") ?? "application/json";
  return new NextResponse(data, {
    status: res.status,
    statusText: res.statusText,
    headers: { "Content-Type": contentType },
  });
}
