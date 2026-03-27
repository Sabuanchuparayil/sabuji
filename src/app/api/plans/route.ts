import { NextResponse } from "next/server";
import { getServiceBaseUrl } from "@/lib/env";

/** Read env at request time (avoid build-time inlining of process.env.*). */
export const dynamic = "force-dynamic";

function shouldMockPlansForE2E(): boolean {
  if (process.env.E2E_MOCK_PLANS === "1") return true;
  // Playwright + next start: CI uses placeholder service URLs; avoid outbound fetch when mock env was not forwarded to the server process.
  const platform = process.env.PLATFORM_SERVICE_URL ?? "";
  return process.env.CI === "true" && /example\.com/i.test(platform);
}

/** Public: fetch active plans from platform service for pricing page. No auth required. */
export async function GET() {
  if (shouldMockPlansForE2E()) {
    return NextResponse.json([]);
  }
  try {
    const base = getServiceBaseUrl("platform");
    const res = await fetch(`${base.replace(/\/$/, "")}/plans`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 60 },
    });
    if (!res.ok) {
      return NextResponse.json({ error: "Failed to fetch plans" }, { status: 502 });
    }
    const plans = await res.json();
    return NextResponse.json(plans);
  } catch (e) {
    console.error("Plans fetch failed:", e);
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  }
}
