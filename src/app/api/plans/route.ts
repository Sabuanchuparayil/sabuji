import { NextResponse } from "next/server";
import { getServiceBaseUrl } from "@/lib/env";
import { PUBLIC_PLANS_FALLBACK } from "@/lib/plans-public-fallback";
import { normalizePlanDisplayName } from "@/lib/plan-names";

type PlanRow = Record<string, unknown> & { plan: string; displayName?: unknown };

const isPlanRow = (row: unknown): row is PlanRow =>
  typeof row === "object" && row !== null && typeof (row as { plan?: unknown }).plan === "string";

/** Until the rename migration runs, the database may still return the old default names. */
const withCurrentPlanName = (row: unknown): unknown => {
  if (!isPlanRow(row)) return row;
  const displayName = typeof row.displayName === "string" ? row.displayName : null;
  return { ...row, displayName: normalizePlanDisplayName(row.plan, displayName) };
};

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
      cache: "no-store",
    });
    if (!res.ok) {
      console.warn("[GET /api/plans] platform returned", res.status, "— using public fallback");
      return NextResponse.json(PUBLIC_PLANS_FALLBACK);
    }
    const plans: unknown = await res.json();
    if (!Array.isArray(plans) || plans.length === 0) {
      console.warn("[GET /api/plans] empty or invalid payload — using public fallback");
      return NextResponse.json(PUBLIC_PLANS_FALLBACK);
    }
    return NextResponse.json(plans.map(withCurrentPlanName));
  } catch (e) {
    console.error("Plans fetch failed:", e);
    return NextResponse.json(PUBLIC_PLANS_FALLBACK);
  }
}
