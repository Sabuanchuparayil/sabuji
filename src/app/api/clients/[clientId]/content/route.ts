import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { generateContent } from '@/lib/ai/contentGenerator';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  request: NextRequest,
  { params }: { params: { clientId: string } }
) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const client = await prisma.client.findFirst({
      where: {
        id: params.clientId,
        user: { email: session.user.email },
      },
      include: { contentCalendar: true },
    });

    if (!client) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    return NextResponse.json(client.contentCalendar);
  } catch (error) {
    console.error('Error fetching content:', error);
    return NextResponse.json(
      { error: 'Failed to fetch content' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { clientId: string } }
) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const client = await prisma.client.findFirst({
      where: {
        id: params.clientId,
        user: { email: session.user.email },
      },
      include: { marketingStrategy: true },
    });

    if (!client) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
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
        clientId: params.clientId,
        contentType,
        platform,
        title: contentTheme || theme,
        caption: generated.caption,
        contentTheme: theme,
        cta: generated.cta,
        hashtags: generated.hashtags || [],
      },
    });

    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    console.error('Content generation error:', error);
    return NextResponse.json(
      { error: 'Failed to generate content' },
      { status: 500 }
    );
  }
}
