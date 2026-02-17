import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getStakeholderRole, canEditSocialHandles } from "@/lib/rbac";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string; id: string }> }
) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { clientId, id } = await params;
  const role = await getStakeholderRole(user.id, clientId);
  if (!canEditSocialHandles(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const update: { platform?: string; handle?: string | null; profileUrl?: string | null; notes?: string | null } = {};
  if (body.platform !== undefined) update.platform = body.platform;
  if (body.handle !== undefined) update.handle = body.handle ?? null;
  if (body.profileUrl !== undefined) update.profileUrl = body.profileUrl ?? null;
  if (body.notes !== undefined) update.notes = body.notes ?? null;

  const item = await prisma.clientSocialHandle.updateMany({
    where: { id, clientId },
    data: update,
  });
  if (item.count === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const updated = await prisma.clientSocialHandle.findUnique({ where: { id } });
  return NextResponse.json(updated);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ clientId: string; id: string }> }
) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { clientId, id } = await params;
  const role = await getStakeholderRole(user.id, clientId);
  if (!canEditSocialHandles(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.clientSocialHandle.deleteMany({
    where: { id, clientId },
  });
  return NextResponse.json({ ok: true });
}
