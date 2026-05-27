import { NextRequest } from "next/server";
import jwt from "jsonwebtoken";
import { getServiceBaseUrl } from "@/lib/bff-proxy";
import { extractToken } from "@/lib/extract-token";
import { bffInternalServiceToken, bffJwtSecret } from "@/lib/bff-service-secrets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * SSE proxy: streams text/event-stream from platform-service /notifications/stream.
 */
export async function GET(request: NextRequest) {
  let base: string;
  try {
    base = getServiceBaseUrl("platform");
  } catch {
    return new Response("Service unavailable", { status: 503 });
  }

  const rawToken = extractToken(request);
  if (!rawToken) return new Response("Unauthorized", { status: 401 });

  const secret = bffJwtSecret();
  if (!secret) return new Response("BFF secret missing", { status: 500 });

  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(rawToken, secret, { algorithms: ["HS256"] }) as jwt.JwtPayload;
  } catch {
    return new Response("Invalid token", { status: 401 });
  }

  const serviceJwt = jwt.sign(
    { sub: payload.sub, agencyId: payload.agencyId, isPlatformAdmin: payload.isPlatformAdmin },
    secret,
    { expiresIn: "10m" },
  );

  const headers: Record<string, string> = {
    Authorization: `Bearer ${serviceJwt}`,
    Accept: "text/event-stream",
  };
  const ist = bffInternalServiceToken();
  if (ist && payload.sub) {
    headers["x-internal-token"] = ist;
    headers["x-user-id"] = payload.sub;
    headers["x-is-platform-admin"] = payload.isPlatformAdmin ? "true" : "false";
    if (payload.agencyId) headers["x-agency-id"] = payload.agencyId;
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${base}/notifications/stream`, {
      headers,
      signal: request.signal,
    });
  } catch {
    return new Response("Service unavailable", { status: 503 });
  }

  if (!upstream.ok || !upstream.body) {
    return new Response("Upstream error", { status: upstream.status });
  }

  return new Response(upstream.body as ReadableStream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
