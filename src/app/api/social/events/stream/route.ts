import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { extractToken } from "@/lib/extract-token";
import { getServiceBaseUrl } from "@/lib/bff-proxy";
import { stampOutgoingCorrelationId } from "@/lib/correlation-id";
import { copyIncomingHeadersForUpstream } from "@/lib/proxy-forward-headers";
import { bffInternalServiceToken, bffJwtSecret } from "@/lib/bff-service-secrets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Streams SSE from social-service without buffering (do not use the generic social proxy).
 */
export async function GET(request: NextRequest): Promise<Response> {
  let base: string;
  try {
    base = getServiceBaseUrl("social");
  } catch {
    return NextResponse.json({ error: "Social service unavailable" }, { status: 503 });
  }

  const token = extractToken(request);
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const secret = bffJwtSecret();
  if (!secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 500 });
  }
  const internalToken = bffInternalServiceToken();

  type PayloadShape = {
    sub?: string;
    email?: string;
    name?: string;
    agencyId?: string | null;
    agencyRole?: string;
    isPlatformAdmin?: boolean;
    permissions?: string[];
    stakeholderClients?: unknown[];
  };

  let payload: PayloadShape | null = null;
  try {
    payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as PayloadShape;
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
    if (payload.permissions && Array.isArray(payload.permissions)) {
      headers["x-user-permissions"] = JSON.stringify(payload.permissions);
    }
    if (payload.stakeholderClients && Array.isArray(payload.stakeholderClients)) {
      headers["x-stakeholder-clients"] = JSON.stringify(payload.stakeholderClients);
    }
  }

  const correlationId = stampOutgoingCorrelationId(request, headers);

  const url = new URL(`${base.replace(/\/$/, "")}/events/stream`);
  request.nextUrl.searchParams.forEach((v, k) => url.searchParams.set(k, v));

  let upstream: Response;
  try {
    upstream = await fetch(url.toString(), {
      method: "GET",
      headers,
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ error: "Upstream unavailable" }, { status: 503 });
  }

  if (!upstream.ok || !upstream.body) {
    const t = await upstream.text().catch(() => "");
    return NextResponse.json(
      { error: "Stream failed", detail: t.slice(0, 400) },
      { status: upstream.status >= 400 ? upstream.status : 502 }
    );
  }

  const outHeaders = new Headers();
  const ct = upstream.headers.get("content-type");
  if (ct) outHeaders.set("Content-Type", ct);
  outHeaders.set("Cache-Control", "no-store, no-cache, must-revalidate");
  outHeaders.set("Connection", "keep-alive");
  outHeaders.set("x-correlation-id", correlationId);

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: outHeaders,
  });
}
