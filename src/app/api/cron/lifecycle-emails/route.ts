import { NextRequest, NextResponse } from "next/server";
import { getServiceBaseUrl } from "@/lib/env";

export const runtime = "nodejs";

/**
 * Daily lifecycle email cron — onboarding drip (Day 2/5) + Launch price reminders (Day 60/80).
 * Railway CRON schedule suggestion: `0 9 * * *` (09:00 UTC daily).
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

  const platformUrl = getServiceBaseUrl("platform").replace(/\/$/, "");
  try {
    const res = await fetch(`${platformUrl}/internal/cron/lifecycle-emails`, {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(120_000),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      return NextResponse.json(body, { status: res.status });
    }
    return NextResponse.json(body);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Lifecycle cron failed" },
      { status: 502 },
    );
  }
}
