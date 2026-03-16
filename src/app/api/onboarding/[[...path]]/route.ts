import { NextRequest } from "next/server";
import { proxyToPlatform } from "@/lib/proxy-to-platform";

export async function GET(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToPlatform(request, "onboarding", path);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToPlatform(request, "onboarding", path);
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToPlatform(request, "onboarding", path);
}
