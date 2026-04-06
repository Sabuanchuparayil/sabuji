import { NextRequest, NextResponse } from "next/server";
import { getServiceBaseUrl } from "@/lib/bff-proxy";

/**
 * Public Pulse badge SVG — proxies to platform-service /public/pulse-badge/:clientId
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  const { clientId } = await params;
  let base: string;
  try {
    base = getServiceBaseUrl("platform");
  } catch {
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  }
  const url = `${base}/public/pulse-badge/${encodeURIComponent(clientId)}`;
  try {
    const res = await fetch(url, { method: "GET", signal: AbortSignal.timeout(10_000) });
    const data = await res.text();
    const contentType = res.headers.get("content-type") ?? "image/svg+xml";
    return new NextResponse(data, {
      status: res.status,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  }
}
