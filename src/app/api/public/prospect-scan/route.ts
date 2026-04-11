import { NextRequest, NextResponse } from "next/server";
import { getServiceBaseUrl } from "@/lib/bff-proxy";

/**
 * Public prospect scan — proxies to platform-service /public/prospect-scan
 * GET ?id= for status; POST body { websiteUrl, email? }
 */
export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id query required" }, { status: 400 });
  }
  let base: string;
  try {
    base = getServiceBaseUrl("platform");
  } catch {
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  }
  const url = `${base}/public/prospect-scan/${encodeURIComponent(id)}`;
  try {
    const res = await fetch(url, { method: "GET", signal: AbortSignal.timeout(10_000) });
    const data = await res.text();
    const contentType = res.headers.get("content-type") ?? "application/json";
    return new NextResponse(data, {
      status: res.status,
      headers: { "Content-Type": contentType },
    });
  } catch {
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  let base: string;
  try {
    base = getServiceBaseUrl("platform");
  } catch {
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  }
  let body: string;
  try {
    body = await request.text();
  } catch {
    return NextResponse.json({ error: "Bad request body" }, { status: 400 });
  }
  const url = `${base}/public/prospect-scan`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: AbortSignal.timeout(30_000),
    });
    const data = await res.text();
    const contentType = res.headers.get("content-type") ?? "application/json";
    return new NextResponse(data, {
      status: res.status,
      headers: { "Content-Type": contentType },
    });
  } catch {
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  }
}
