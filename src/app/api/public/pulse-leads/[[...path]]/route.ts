import { NextRequest, NextResponse } from "next/server";
import { getServiceBaseUrl } from "@/lib/bff-proxy";

async function proxy(
  request: NextRequest,
  path: string[] | undefined,
  method: string
): Promise<NextResponse> {
  let base: string;
  try {
    base = getServiceBaseUrl("clients");
  } catch {
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  }
  const suffix = path?.length ? `/${path.join("/")}` : "";
  const url = new URL(`${base.replace(/\/$/, "")}/public/pulse-leads${suffix}`);
  request.nextUrl.searchParams.forEach((v, k) => url.searchParams.set(k, v));

  let body: string | undefined;
  if (method !== "GET" && method !== "HEAD") {
    try {
      body = await request.text();
    } catch {
      return NextResponse.json({ error: "Invalid body" }, { status: 400 });
    }
  }

  try {
    const res = await fetch(url.toString(), {
      method,
      headers: { "Content-Type": request.headers.get("content-type") ?? "application/json" },
      body: body || undefined,
      signal: AbortSignal.timeout(120_000),
    });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: { "Content-Type": res.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  }
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxy(request, path, "GET");
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxy(request, path, "POST");
}
