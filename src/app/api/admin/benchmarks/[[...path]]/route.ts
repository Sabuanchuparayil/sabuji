import { NextRequest } from "next/server";
import { proxyToPlatform } from "@/lib/proxy-to-platform";

/** Proxies to platform-service /benchmarks and /benchmarks/industries (public benchmark data). */
export async function GET(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToPlatform(request, "benchmarks", path);
}
