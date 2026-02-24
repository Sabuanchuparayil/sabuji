import { NextRequest, NextResponse } from "next/server";
import { proxyToClients } from "@/lib/proxy-to-clients";
import { checkRateLimitAsync, getClientIp } from "@/lib/rateLimit";

export async function GET(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToClients(request, "invites", path);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  if (path?.[1] === "accept") {
    const ip = getClientIp(request);
    const { allowed, retryAfter } = await checkRateLimitAsync(ip, "invite_accept");
    if (!allowed) {
      return NextResponse.json(
        { error: "Too many invite attempts. Try again later." },
        { status: 429, headers: retryAfter ? { "Retry-After": String(retryAfter) } : undefined }
      );
    }
  }
  return proxyToClients(request, "invites", path);
}
