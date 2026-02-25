import { NextResponse } from "next/server";
import { getServiceBaseUrl } from "@/lib/env";

/** Public: fetch active plans from platform service for pricing page. No auth required. */
export async function GET() {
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
