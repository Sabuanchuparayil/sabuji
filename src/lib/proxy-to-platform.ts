import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { getServiceBaseUrl } from "@/lib/bff-proxy";
import { extractToken } from "@/lib/extract-token";

export async function proxyToPlatform(
  request: NextRequest,
  pathPrefix: string,
  pathSegments: string[] | undefined
): Promise<NextResponse> {
  const base = getServiceBaseUrl("platform");
  const path =
    pathSegments && pathSegments.length > 0
      ? `/${pathPrefix}/${pathSegments.join("/")}`
      : `/${pathPrefix}`;
  const url = new URL(base + path);
  request.nextUrl.searchParams.forEach((value, key) => url.searchParams.set(key, value));

  const token = extractToken(request);
  if (!token) {
    const cookieHeader = request.headers.get("cookie") || "(empty)";
    const authHeader = request.headers.get("authorization") || "(none)";
    const cookieNames = Array.from(request.cookies.getAll()).map(c => c.name);
    return NextResponse.json({
      error: "Session expired. Please sign in again.",
      code: "NO_TOKEN",
      debug: {
        cookieNames,
        hasCookieHeader: cookieHeader !== "(empty)",
        hasAuthHeader: authHeader !== "(none)",
        authHeaderLen: authHeader.length,
        path,
        method: request.method,
      },
    }, { status: 401 });
  }

  // Pre-flight: verify token with BFF's JWT_SECRET. If this fails, token is invalid/expired.
  const secret = process.env.JWT_SECRET;
  if (secret) {
    try {
      jwt.verify(token, secret);
    } catch {
      return NextResponse.json({
        error: "Session expired or invalid. Please sign in again.",
        code: "TOKEN_INVALID",
      }, { status: 401 });
    }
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
    console.error("Platform proxy: failed to read request body", err);
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  let res: Response;
  try {
    res = await fetch(url.toString(), {
      method: request.method,
      headers,
      body: body || undefined,
    });
  } catch {
    return NextResponse.json(
      { error: "Platform service unavailable", code: "SERVICE_UNREACHABLE" },
      { status: 503 }
    );
  }
  const data = await res.text();
  const contentType = res.headers.get("content-type") ?? "application/json";

  // Platform returned 401 but BFF verified the token — likely JWT_SECRET mismatch
  if (res.status === 401 && secret) {
    return NextResponse.json({
      error: "Platform service rejected the token. Ensure JWT_SECRET is identical on Auth, BFF, and Platform services in Railway.",
      code: "PLATFORM_AUTH_FAILED",
    }, { status: 401 });
  }

  return new NextResponse(data, {
    status: res.status,
    statusText: res.statusText,
    headers: { "Content-Type": contentType },
  });
}
