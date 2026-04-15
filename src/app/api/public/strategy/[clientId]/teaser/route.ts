import { NextRequest, NextResponse } from "next/server";
import { getServiceBaseUrl } from "@/lib/bff-proxy";

const rateMap = new Map<string, { count: number; resetAt: number }>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 30;
const RATE_MAP_MAX_SIZE = 10_000;

let lastCleanup = Date.now();

function cleanupRateMap(): void {
  const now = Date.now();
  if (now - lastCleanup < RATE_WINDOW_MS) return;
  lastCleanup = now;
  for (const [key, entry] of rateMap) {
    if (now > entry.resetAt) rateMap.delete(key);
  }
  if (rateMap.size > RATE_MAP_MAX_SIZE) {
    const excess = rateMap.size - RATE_MAP_MAX_SIZE;
    const iter = rateMap.keys();
    for (let i = 0; i < excess; i++) {
      const next = iter.next();
      if (!next.done) rateMap.delete(next.value);
    }
  }
}

function isRateLimited(ip: string): boolean {
  cleanupRateMap();
  const now = Date.now();
  const entry = rateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count++;
  return entry.count > RATE_MAX;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (isRateLimited(ip)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const { clientId } = await params;
  let base: string;
  try {
    base = getServiceBaseUrl("clients");
  } catch {
    return NextResponse.json(
      { error: "Service unavailable" },
      { status: 503 }
    );
  }

  const url = `${base}/public/strategy/${encodeURIComponent(clientId)}/teaser`;

  try {
    const res = await fetch(url, {
      method: "GET",
      signal: AbortSignal.timeout(10_000),
    });

    const text = await res.text();

    let body: string;
    try {
      JSON.parse(text);
      body = text;
    } catch {
      return NextResponse.json(
        { error: "Invalid upstream response" },
        { status: 502 }
      );
    }

    const cacheHeader = res.ok
      ? "public, max-age=300, s-maxage=600"
      : "no-store";

    return new NextResponse(body, {
      status: res.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": cacheHeader,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Service unavailable" },
      { status: 503 }
    );
  }
}
