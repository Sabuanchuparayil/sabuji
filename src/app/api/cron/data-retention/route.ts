import { NextRequest, NextResponse } from "next/server";
import { getServiceBaseUrl } from "@/lib/env";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 503 });
  }
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const platformUrl = getServiceBaseUrl("platform").replace(/\/$/, "");
  const internalToken = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (internalToken) headers["x-internal-token"] = internalToken;

  try {
    const res = await fetch(`${platformUrl}/internal/data-retention/run`, {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(30_000),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (e) {
    return NextResponse.json(
      { error: "Data retention job failed", detail: e instanceof Error ? e.message : "unknown" },
      { status: 502 },
    );
  }
}
