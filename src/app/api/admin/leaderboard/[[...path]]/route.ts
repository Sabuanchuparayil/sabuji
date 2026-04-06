import { NextRequest } from "next/server";
import { proxyToPlatform } from "@/lib/proxy-to-platform";

/** Proxies to platform-service /leaderboard/* (rankings, opt-in, my-rank). */
export async function GET(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToPlatform(request, "leaderboard", path);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToPlatform(request, "leaderboard", path);
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToPlatform(request, "leaderboard", path);
}
