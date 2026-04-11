import { NextRequest, NextResponse } from "next/server";
import { getServiceBaseUrl } from "@/lib/env";

export const runtime = "nodejs";

/**
 * Monthly credit reset cron. Resets agency credits to plan allowance and
 * zeroes per-client spentThisMonth counters.
 *
 * Railway CRON schedule: `0 0 1 * *` (1st of every month at midnight UTC).
 * Can also be called ad-hoc via POST with Bearer CRON_SECRET.
 */
export async function POST(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 503 });
  }
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const internalToken = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (internalToken) headers["x-internal-token"] = internalToken;

  const results: Record<string, unknown> = {};

  const platformUrl = getServiceBaseUrl("platform").replace(/\/$/, "");
  try {
    const res = await fetch(`${platformUrl}/internal/credits/monthly-reset`, {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(30_000),
    });
    results.agencyCredits = await res.json();
  } catch (e) {
    results.agencyCredits = { error: e instanceof Error ? e.message : "unknown" };
  }

  const clientsUrl = getServiceBaseUrl("clients").replace(/\/$/, "");
  try {
    const res = await fetch(`${clientsUrl}/internal/credit-allocations/monthly-reset`, {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(30_000),
    });
    results.clientAllocations = await res.json();
  } catch (e) {
    results.clientAllocations = { error: e instanceof Error ? e.message : "unknown" };
  }

  return NextResponse.json({ ok: true, ...results });
}
