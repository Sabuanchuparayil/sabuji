import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getStakeholderRole, canManageStakeholders } from "@/lib/rbac";
import { NextRequest, NextResponse } from "next/server";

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
  if (!canManageStakeholders(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const target = await prisma.clientStakeholder.findFirst({
    where: { id, clientId },
  });
  if (!target) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (target.userId === user.id) {
    return NextResponse.json({ error: "Cannot remove yourself" }, { status: 400 });
  }

  await prisma.clientStakeholder.delete({
    where: { id },
  });
  return NextResponse.json({ ok: true });
}
