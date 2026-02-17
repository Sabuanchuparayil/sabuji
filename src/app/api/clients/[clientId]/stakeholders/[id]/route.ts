import { getTenantContext, canAccessClient } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ clientId: string; id: string }> }
) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { clientId, id } = await params;
  if (!(await canAccessClient(clientId, ctx))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const target = await prisma.clientStakeholder.findFirst({
    where: { id, clientId },
  });
  if (!target) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.clientStakeholder.delete({
    where: { id },
  });
  return NextResponse.json({ ok: true });
}
