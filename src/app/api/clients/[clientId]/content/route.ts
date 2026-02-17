import { getTenantContext, canAccessClient, checkAgencyCredits, deductAgencyCredits } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { generateContent } from "@/lib/ai/contentGenerator";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { clientId } = await params;
  if (!(await canAccessClient(clientId, ctx))) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }
  const client = await prisma.client.findFirst({
    where: { id: clientId },
    include: { contentCalendar: true },
  });
  if (!client) return NextResponse.json({ error: "Client not found" }, { status: 404 });
  return NextResponse.json(client.contentCalendar);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  try {
    const ctx = await getTenantContext();
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { clientId } = await params;
    if (!(await canAccessClient(clientId, ctx))) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }

    const client = await prisma.client.findFirst({
      where: { id: clientId },
      include: { marketingStrategy: true },
    });
    if (!client) return NextResponse.json({ error: "Client not found" }, { status: 404 });

    const creditCheck = await checkAgencyCredits(ctx, 1);
    if (!creditCheck.allowed) {
      return NextResponse.json({ error: creditCheck.reason ?? "Insufficient credits" }, { status: 402 });
    }

    const body = await request.json().catch(() => ({}));
    const {
      platform = 'instagram',
      contentType = 'post',
      contentTheme,
      goal = 'engagement',
    } = body;

    const theme =
      contentTheme ||
      (Array.isArray(client.marketingStrategy?.contentThemes)
        ? client.marketingStrategy.contentThemes[0]
        : 'Brand story');

    const generated = await generateContent({
      platform: platform as 'instagram' | 'facebook' | 'tiktok' | 'twitter' | 'linkedin',
      contentType: contentType as 'post' | 'carousel' | 'reel' | 'story' | 'article',
      contentTheme: theme,
      businessDescription: client.businessDescription,
      targetAudience: client.targetAudience,
      tone: 'professional',
      goal: goal as 'engagement' | 'leads' | 'sales' | 'awareness',
      keyMessages:
        client.marketingStrategy?.keyMessages &&
        Array.isArray(client.marketingStrategy.keyMessages)
          ? client.marketingStrategy.keyMessages
          : undefined,
    });

    const item = await prisma.contentItem.create({
      data: {
        clientId,
        contentType,
        platform,
        title: contentTheme || theme,
        caption: generated.caption,
        contentTheme: theme,
        cta: generated.cta,
        hashtags: generated.hashtags || [],
      },
    });

    if (ctx.agencyId) await deductAgencyCredits(ctx.agencyId, 1);
    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    console.error('Content generation error:', error);
    return NextResponse.json(
      { error: 'Failed to generate content' },
      { status: 500 }
    );
  }
}
