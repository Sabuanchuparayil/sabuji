import { NextRequest, NextResponse } from "next/server";
import { getServiceBaseUrl } from "@/lib/bff-proxy";
import { bffInternalServiceToken } from "@/lib/bff-service-secrets";

async function proxyPublicOnboarding(request: NextRequest, pathSegments: string[]): Promise<NextResponse> {
  let base: string;
  try {
    base = getServiceBaseUrl("platform");
  } catch {
    return NextResponse.json({ error: "Platform service unavailable" }, { status: 503 });
  }

  const path = `/onboarding/${pathSegments.join("/")}`;
  const url = new URL(base + path);
  request.nextUrl.searchParams.forEach((value, key) => url.searchParams.set(key, value));

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const internalToken = bffInternalServiceToken();
  if (internalToken) headers["x-internal-token"] = internalToken;

  let body: string | undefined;
  if (request.method !== "GET" && request.method !== "HEAD") {
    try {
      body = await request.text();
    } catch {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
  }

  let res: Response;
  try {
    res = await fetch(url.toString(), {
      method: request.method,
      headers,
      body: body || undefined,
      signal: AbortSignal.timeout(25000),
    });
  } catch {
    return NextResponse.json({ error: "Platform service unavailable" }, { status: 503 });
  }

  const data = await res.text().catch(() => "{}");
  const contentType = res.headers.get("content-type") ?? "application/json";

  return new NextResponse(data, {
    status: res.status,
    statusText: res.statusText,
    headers: { "Content-Type": contentType },
  });
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return proxyPublicOnboarding(request, path);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return proxyPublicOnboarding(request, path);
}
