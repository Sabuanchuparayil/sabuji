import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

export async function PATCH(
  request: NextRequest,
  { params }: { params: { clientId: string; contentId: string } }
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
    });

    if (!client) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const { scheduledFor, posted, caption, title } = body;

    const updateData: { scheduledFor?: Date; posted?: boolean; postedAt?: Date; caption?: string; title?: string } = {};
    if (scheduledFor !== undefined) {
      updateData.scheduledFor = scheduledFor ? new Date(scheduledFor) : null;
    }
    if (posted === true) {
      updateData.posted = true;
      updateData.postedAt = new Date();
    }
    if (caption !== undefined) updateData.caption = caption;
    if (title !== undefined) updateData.title = title;

    const item = await prisma.contentItem.updateMany({
      where: {
        id: params.contentId,
        clientId: params.clientId,
      },
      data: updateData,
    });

    if (item.count === 0) {
      return NextResponse.json({ error: 'Content not found' }, { status: 404 });
    }

    const updated = await prisma.contentItem.findUnique({
      where: { id: params.contentId },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error('Error updating content:', error);
    return NextResponse.json(
      { error: 'Failed to update content' },
      { status: 500 }
    );
  }
}
