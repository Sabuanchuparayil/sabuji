import { NextResponse } from "next/server";
import { getServiceBaseUrl } from "@/lib/bff-proxy";

export const dynamic = "force-dynamic";

/** Public-lite status for dashboard AI banners (no user secrets). */
export async function GET() {
  try {
    const base = getServiceBaseUrl("clients").replace(/\/$/, "");
    const r = await fetch(`${base}/health/ready`, { cache: "no-store", signal: AbortSignal.timeout(5000) }).catch(() => null);
    if (!r?.ok) {
      return NextResponse.json({
        degraded: true,
        message: "AI services may be degraded. Retry shortly or contact support if this persists.",
      });
    }
    const j = (await r.json().catch(() => ({}))) as { aiConfigured?: boolean; status?: string; db?: string };
    if (j.aiConfigured === false) {
      return NextResponse.json({
        degraded: true,
        message: "AI providers are not fully configured on the platform.",
      });
    }
    if (j.status === "degraded" || j.db !== "connected") {
      return NextResponse.json({
        degraded: true,
        message: "Platform services are under strain. Retry in a minute.",
      });
    }
    return NextResponse.json({});
  } catch {
    return NextResponse.json({
      degraded: true,
      message: "Could not reach platform health status. Retry shortly or contact support if this persists.",
    });
  }
}
