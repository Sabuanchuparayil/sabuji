import { auth } from "@/lib/auth";
import { getBaseUrl } from "@/lib/env";
import { prisma } from "@/lib/db";
import { getStakeholderRole, canManageStakeholders } from "@/lib/rbac";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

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

  const list = await prisma.clientStakeholder.findMany({
    where: { clientId },
    include: { user: { select: { id: true, email: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json(list.map((s) => ({ id: s.id, userId: s.userId, email: s.user.email, name: s.user.name, role: s.role })));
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
  if (!canManageStakeholders(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const { email, role: inviteRole } = body;
  if (!email || typeof email !== "string") {
    return NextResponse.json({ error: "Email is required" }, { status: 400 });
  }
  const r = inviteRole === "CLIENT_ADMIN" || inviteRole === "CLIENT_EDITOR" ? inviteRole : "CLIENT_VIEWER";

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);

  const invite = await prisma.clientInvite.create({
    data: {
      token,
      clientId,
      email: email.trim().toLowerCase(),
      role: r,
      expiresAt,
      createdBy: user.id,
    },
  });

  const baseUrl = getBaseUrl();
  const inviteLink = `${baseUrl}/auth/accept-invite?token=${token}`;

  return NextResponse.json({
    invite: { id: invite.id, email: invite.email, role: invite.role, expiresAt: invite.expiresAt },
    inviteLink,
  }, { status: 201 });
}
