import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getStakeholderRole, canEditBrandAssets } from "@/lib/rbac";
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

  const list = await prisma.clientBrandAsset.findMany({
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
  if (!canEditBrandAssets(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const { type, name, url, fileKey, notes } = body;
  if (!type || typeof type !== "string") {
    return NextResponse.json({ error: "Type is required" }, { status: 400 });
  }

  const item = await prisma.clientBrandAsset.create({
    data: {
      clientId,
      type: type.trim(),
      name: name?.trim() || null,
      url: url?.trim() || null,
      fileKey: fileKey || null,
      notes: notes?.trim() || null,
      uploadedBy: user.id,
    },
  });
  return NextResponse.json(item, { status: 201 });
}
