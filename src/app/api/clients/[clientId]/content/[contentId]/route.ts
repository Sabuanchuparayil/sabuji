import { getTenantContext, canAccessClient } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string; contentId: string }> }
) {
  try {
    const ctx = await getTenantContext();
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { clientId, contentId } = await params;
    if (!(await canAccessClient(clientId, ctx))) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const { scheduledFor, posted, caption, title, imageUrl, videoUrl } = body;

    const updateData: { scheduledFor?: Date; posted?: boolean; postedAt?: Date; caption?: string; title?: string; imageUrl?: string | null; videoUrl?: string | null } = {};
    if (scheduledFor !== undefined) {
      updateData.scheduledFor = scheduledFor ? new Date(scheduledFor) : null;
    }
    if (posted === true) {
      updateData.posted = true;
      updateData.postedAt = new Date();
    }
    if (caption !== undefined) updateData.caption = caption;
    if (title !== undefined) updateData.title = title;
    if (imageUrl !== undefined) updateData.imageUrl = imageUrl ?? null;
    if (videoUrl !== undefined) updateData.videoUrl = videoUrl ?? null;

    const item = await prisma.contentItem.updateMany({
      where: {
        id: contentId,
        clientId,
      },
      data: updateData,
    });

    if (item.count === 0) {
      return NextResponse.json({ error: 'Content not found' }, { status: 404 });
    }

    const updated = await prisma.contentItem.findUnique({
      where: { id: contentId },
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
