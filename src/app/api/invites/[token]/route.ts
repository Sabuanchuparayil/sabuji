import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const invite = await prisma.clientInvite.findUnique({
    where: { token },
    include: { client: { select: { businessName: true } } },
  });
  if (!invite || invite.usedAt || invite.expiresAt < new Date()) {
    return NextResponse.json({ error: "Invalid or expired invite" }, { status: 404 });
  }
  return NextResponse.json({
    email: invite.email,
    role: invite.role,
    clientName: invite.client.businessName,
    clientId: invite.clientId,
  });
}
