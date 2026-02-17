import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getStakeholderRole, canEditSocialHandles } from "@/lib/rbac";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { clientId } = await params;
  const role = await getStakeholderRole(user.id, clientId);
  if (!role) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const list = await prisma.clientSocialHandle.findMany({
    where: { clientId },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json(list);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { clientId } = await params;
  const role = await getStakeholderRole(user.id, clientId);
  if (!canEditSocialHandles(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const { platform, handle, profileUrl, notes } = body;
  if (!platform || typeof platform !== "string") {
    return NextResponse.json({ error: "Platform is required" }, { status: 400 });
  }

  const item = await prisma.clientSocialHandle.create({
    data: {
      clientId,
      platform: platform.trim(),
      handle: handle?.trim() || null,
      profileUrl: profileUrl?.trim() || null,
      notes: notes?.trim() || null,
    },
  });
  return NextResponse.json(item, { status: 201 });
}
