import { NextRequest, NextResponse } from "next/server";
import { TOKEN_COOKIE } from "@/lib/bff-token";
import { getServiceBaseUrl } from "@/lib/bff-proxy";
import { extractToken } from "@/lib/extract-token";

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
  const base = getServiceBaseUrl("clients");
  const path =
    pathSegments && pathSegments.length > 0
      ? `/${pathPrefix}/${pathSegments.join("/")}`
      : `/${pathPrefix}`;
  const url = new URL(base + path);
  request.nextUrl.searchParams.forEach((value, key) => url.searchParams.set(key, value));
  const token = extractToken(request);
  if (!token) {
    console.error("[proxy-to-clients] No sabuji_token cookie found. Path:", path, "Method:", request.method);
    return NextResponse.json({ error: "Session expired. Please sign in again.", code: "NO_TOKEN" }, { status: 401 });
  }
  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    if (key.toLowerCase() !== "host" && key.toLowerCase() !== "connection") {
      headers[key] = value;
    }
  });
  headers["Authorization"] = `Bearer ${token}`;
  let body: string | undefined;
  try {
    body = await request.text();
  } catch (err) {
    console.error("Clients proxy: failed to read request body", err);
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
      { error: "Clients service unavailable", code: "SERVICE_UNREACHABLE" },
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
