import { NextRequest, NextResponse } from "next/server";
import { getServiceBaseUrl } from "@/lib/bff-proxy";

/**
 * Public (no auth) Pulse teaser endpoint.
 * Proxies to clients-service /public/pulse/:clientId/teaser
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  const { clientId } = await params;
  let base: string;
  try {
    base = getServiceBaseUrl("clients");
  } catch {
    return NextResponse.json(
      { error: "Service unavailable" },
      { status: 503 }
    );
  }

  const url = `${base}/public/pulse/${encodeURIComponent(clientId)}/teaser`;

  try {
    const res = await fetch(url, {
      method: "GET",
      signal: AbortSignal.timeout(10_000),
    });

    const data = await res.text();
    const contentType = res.headers.get("content-type") ?? "application/json";

    return new NextResponse(data, {
      status: res.status,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=300, s-maxage=600",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Service unavailable" },
      { status: 503 }
    );
  }
}
