import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const invite = await prisma.clientInvite.findUnique({
    where: { token },
    include: { client: true },
  });
  if (!invite || invite.usedAt || invite.expiresAt < new Date()) {
    return NextResponse.json({ error: "Invalid or expired invite" }, { status: 400 });
  }

  const body = await request.json();
  const { name, email, password } = body;
  if (!name || !email || !password) {
    return NextResponse.json({ error: "Name, email, and password are required" }, { status: 400 });
  }
  if (email.toLowerCase() !== invite.email.toLowerCase()) {
    return NextResponse.json({ error: "Email must match the invited email" }, { status: 400 });
  }

  let user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user) {
    const hashedPassword = await bcrypt.hash(password, 10);
    user = await prisma.user.create({
      data: {
        email: email.toLowerCase(),
        name: String(name),
        password: hashedPassword,
      },
    });
  } else {
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return NextResponse.json({ error: "Existing user: wrong password" }, { status: 400 });
    }
  }

  await prisma.$transaction([
    prisma.clientStakeholder.upsert({
      where: {
        clientId_userId: { clientId: invite.clientId, userId: user.id },
      },
      create: {
        clientId: invite.clientId,
        userId: user.id,
        role: invite.role,
        inviteAcceptedAt: new Date(),
      },
      update: {
        role: invite.role,
        inviteAcceptedAt: new Date(),
      },
    }),
    prisma.clientInvite.update({
      where: { id: invite.id },
      data: { usedAt: new Date() },
    }),
  ]);

  return NextResponse.json({
    success: true,
    redirectUrl: `/portal/${invite.clientId}`,
  });
}
