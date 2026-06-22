import { NextRequest, NextResponse } from "next/server";
import { getServiceBaseUrl } from "@/lib/env";

export const runtime = "nodejs";

/**
 * Bi-weekly intelligence data refresh cron.
 * Pre-warms trend caches, cultural calendars, and benchmark dimension refs
 * across all markets and industries.
 *
 * Railway CRON schedule: `0 3 1,16 * *` (1st and 16th of every month at 03:00 UTC).
 * Can also be called ad-hoc via POST with Bearer CRON_SECRET.
 */
export async function POST(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return NextResponse.json(
      { error: "CRON_SECRET not configured" },
      { status: 503 },
    );
  }
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const internalToken = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (internalToken) headers["x-internal-token"] = internalToken;

  const results: Record<string, unknown> = {};

  // 1. Refresh intelligence-service caches
  const intelligenceUrl = getServiceBaseUrl("intelligence").replace(/\/$/, "");
  try {
    const res = await fetch(
      `${intelligenceUrl}/internal/cron/intelligence-refresh`,
      {
        method: "POST",
        headers,
        signal: AbortSignal.timeout(60_000),
      },
    );
    results.intelligence = await res.json();
  } catch (e) {
    results.intelligence = {
      error: e instanceof Error ? e.message : "unknown",
    };
  }

  // 2. Trigger benchmark snapshot + ingest (clients → platform pipeline)
  const clientsUrl = getServiceBaseUrl("clients").replace(/\/$/, "");
  try {
    const res = await fetch(
      `${clientsUrl}/internal/cron/pulse-snapshots`,
      {
        method: "POST",
        headers,
        signal: AbortSignal.timeout(120_000),
      },
    );
    results.benchmarkSnapshots = await res.json();
  } catch (e) {
    results.benchmarkSnapshots = {
      error: e instanceof Error ? e.message : "unknown",
    };
  }

  return NextResponse.json({ ok: true, ...results });
}
