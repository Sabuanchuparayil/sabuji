import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_PULSE_AGENT_NAMES } from "@sabuji/shared";
import { getServiceBaseUrl } from "@/lib/bff-proxy";

const FALLBACK = { agentNames: [...DEFAULT_PULSE_AGENT_NAMES] };

/** Public: agent names for marketing Pulse chatbot (from platform via clients). */
export async function GET(request: NextRequest) {
  let base: string;
  try {
    base = getServiceBaseUrl("clients");
  } catch {
    return NextResponse.json(
      FALLBACK,
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } }
    );
  }
  const url = new URL(`${base.replace(/\/$/, "")}/public/pulse-chatbot-config`);
  request.nextUrl.searchParams.forEach((v, k) => url.searchParams.set(k, v));
  try {
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(10_000) });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("content-type") ?? "application/json",
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    });
  } catch {
    return NextResponse.json(
      FALLBACK,
      { headers: { "Cache-Control": "public, s-maxage=60" } }
    );
  }
}
