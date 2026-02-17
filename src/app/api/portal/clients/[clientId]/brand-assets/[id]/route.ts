import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getStakeholderRole, canEditBrandAssets } from "@/lib/rbac";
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
  if (!canEditBrandAssets(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const update: { type?: string; name?: string | null; url?: string | null; notes?: string | null } = {};
  if (body.type !== undefined) update.type = body.type;
  if (body.name !== undefined) update.name = body.name ?? null;
  if (body.url !== undefined) update.url = body.url ?? null;
  if (body.notes !== undefined) update.notes = body.notes ?? null;

  const item = await prisma.clientBrandAsset.updateMany({
    where: { id, clientId },
    data: update,
  });
  if (item.count === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const updated = await prisma.clientBrandAsset.findUnique({ where: { id } });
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
  if (!canEditBrandAssets(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.clientBrandAsset.deleteMany({
    where: { id, clientId },
  });
  return NextResponse.json({ ok: true });
}
