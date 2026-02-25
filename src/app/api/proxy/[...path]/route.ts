/**
 * BFF proxy: forwards /api/proxy/auth/*, /api/proxy/platform/*, /api/proxy/clients/*
 * to the corresponding microservices. The front-end should use /api/auth/*, /api/admin/*, etc.
 * So we use rewrite in next.config or we keep existing API routes and have them call the services.
 *
 * This file provides a generic proxy for when you want to forward a request to a service.
 * Path: /api/proxy/[service]/[...path] -> SERVICE_URL/path
 */
import { NextRequest, NextResponse } from "next/server";
import { TOKEN_COOKIE } from "@/lib/bff-token";
import { proxyToService, type ServiceName } from "@/lib/bff-proxy";

const SERVICE_MAP: Record<string, ServiceName> = {
  auth: "auth",
  platform: "platform",
  clients: "clients",
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, await params, "GET");
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, await params, "POST");
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, await params, "PATCH");
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, await params, "DELETE");
}

async function proxyRequest(
  request: NextRequest,
  params: { path: string[] },
  method: string
): Promise<NextResponse> {
  const [serviceName, ...pathSegments] = params.path;
  const service = SERVICE_MAP[serviceName];
  if (!service || pathSegments.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const path = "/" + pathSegments.join("/");
  const token = request.cookies.get(TOKEN_COOKIE)?.value ?? null;
  if (!token && service !== "auth") {
    return NextResponse.json({ error: "Session expired. Please sign in again.", code: "NO_TOKEN" }, { status: 401 });
  }
  const body = method !== "GET" ? await request.text() : undefined;
  const res = await proxyToService(service, path, {
    method,
    headers: Object.fromEntries(request.headers.entries()),
    body,
    token,
  });
  const data = await res.text();
  const contentType = res.headers.get("content-type") ?? "application/json";
  return new NextResponse(data, {
    status: res.status,
    headers: { "Content-Type": contentType },
  });
}
