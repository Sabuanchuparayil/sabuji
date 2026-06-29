import { NextRequest } from "next/server";
import { proxyToPlatform, proxyToPlatformPublic } from "@/lib/proxy-to-platform";

export async function GET(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  if (path?.[0] === "validate") {
    return proxyToPlatformPublic(request, "coupons", path);
  }
  return proxyToPlatform(request, "coupons", path);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToPlatform(request, "coupons", path);
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToPlatform(request, "coupons", path);
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToPlatform(request, "coupons", path);
}
