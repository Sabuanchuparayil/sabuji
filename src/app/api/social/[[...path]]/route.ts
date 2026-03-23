import { NextRequest, NextResponse } from "next/server";
import { proxyToSocial } from "@/lib/proxy-to-social";
import { checkRateLimitAsync, getClientIp } from "@/lib/rateLimit";

async function withSocialRateLimit(request: NextRequest, run: () => Promise<NextResponse>): Promise<NextResponse> {
  const ip = getClientIp(request);
  const { allowed, retryAfter } = await checkRateLimitAsync(ip, "social");
  if (!allowed) {
    const headers = new Headers();
    if (retryAfter != null) headers.set("Retry-After", String(retryAfter));
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers });
  }
  return run();
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return withSocialRateLimit(request, () => proxyToSocial(request, path));
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return withSocialRateLimit(request, () => proxyToSocial(request, path));
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return withSocialRateLimit(request, () => proxyToSocial(request, path));
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return withSocialRateLimit(request, () => proxyToSocial(request, path));
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return withSocialRateLimit(request, () => proxyToSocial(request, path));
}
