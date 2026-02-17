import { getTenantContext, checkAgencyCredits, deductAgencyCredits } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

const CREDITS_PER_NEW_CLIENT = 1;

export async function POST(request: NextRequest) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!ctx.agencyId) {
    return NextResponse.json(
      { error: "Platform admin cannot create clients here. Create an agency first and use the agency account." },
      { status: 403 }
    );
  }

  const creditCheck = await checkAgencyCredits(ctx, CREDITS_PER_NEW_CLIENT);
  if (!creditCheck.allowed) {
    return NextResponse.json({ error: creditCheck.reason ?? "Insufficient credits" }, { status: 402 });
  }

  const body = await request.json().catch(() => ({}));
  const {
    businessName,
    businessDescription,
    industry,
    targetAudience,
    websiteUrl,
    competitorWebsites,
    marketingGoals,
    primaryGoal,
    budget,
  } = body;

  if (!businessName || !industry) {
    return NextResponse.json(
      { error: "Business name and industry are required" },
      { status: 400 }
    );
  }

  const client = await prisma.client.create({
    data: {
      agencyId: ctx.agencyId,
      createdById: ctx.user.id,
      businessName,
      businessDescription: businessDescription || "",
      industry,
      targetAudience: targetAudience || "",
      websiteUrl: websiteUrl || null,
      competitorWebsites: competitorWebsites || [],
      marketingGoals: marketingGoals || [],
      primaryGoal: primaryGoal || "",
      targetMetrics: {},
      budget: budget || {},
    },
  });

  await deductAgencyCredits(ctx.agencyId!, CREDITS_PER_NEW_CLIENT);
  return NextResponse.json(client, { status: 201 });
}

export async function GET() {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const where = ctx.isPlatformAdmin ? {} : { agencyId: ctx.agencyId! };

  const clients = await prisma.client.findMany({
    where,
    include: {
      marketingStrategy: true,
      agency: { select: { id: true, name: true, slug: true } },
      _count: {
        select: { campaigns: true, contentCalendar: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(clients);
}
