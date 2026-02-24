import { NextRequest, NextResponse } from "next/server";
import { proxyToPlatform } from "@/lib/proxy-to-platform";
import { checkRateLimitAsync, getClientIp } from "@/lib/rateLimit";

export async function GET(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToPlatform(request, "agency", path);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  if (path?.[0] === "invites" && path?.[2] === "accept") {
    const ip = getClientIp(request);
    const { allowed, retryAfter } = await checkRateLimitAsync(ip, "invite_accept");
    if (!allowed) {
      return NextResponse.json(
        { error: "Too many invite attempts. Try again later." },
        { status: 429, headers: retryAfter ? { "Retry-After": String(retryAfter) } : undefined }
      );
    }
  }
  return proxyToPlatform(request, "agency", path);
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToPlatform(request, "agency", path);
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToPlatform(request, "agency", path);
}
