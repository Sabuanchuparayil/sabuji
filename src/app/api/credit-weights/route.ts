import { NextResponse } from "next/server";
import { CREDIT_WEIGHTS_PUBLIC, CREDIT_PACKS, FEATURE_ADDONS, PLAN_MONTHLY_CREDITS } from "@/lib/plans-public-fallback";

export async function GET() {
  return NextResponse.json({
    weights: CREDIT_WEIGHTS_PUBLIC,
    packs: CREDIT_PACKS,
    addons: FEATURE_ADDONS,
    monthlyCredits: PLAN_MONTHLY_CREDITS,
  });
}
