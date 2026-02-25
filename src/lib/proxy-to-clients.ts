import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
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
    return NextResponse.json({ error: "Session expired. Please sign in again.", code: "NO_TOKEN" }, { status: 401 });
  }

  const secret = process.env.JWT_SECRET;
  const internalToken = process.env.INTERNAL_SERVICE_TOKEN;
  type PayloadShape = { sub?: string; email?: string; name?: string; agencyId?: string | null; agencyRole?: string; isPlatformAdmin?: boolean; stakeholderClients?: unknown[] };
  let payload: PayloadShape | null = null;
  if (secret) {
    try {
      payload = jwt.verify(token, secret) as PayloadShape;
    } catch {
      return NextResponse.json({ error: "Session expired or invalid. Please sign in again.", code: "TOKEN_INVALID" }, { status: 401 });
    }
  }

  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    if (key.toLowerCase() !== "host" && key.toLowerCase() !== "connection") {
      headers[key] = value;
    }
  });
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
