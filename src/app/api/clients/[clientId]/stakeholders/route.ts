import { getTenantContext, canAccessClient } from "@/lib/tenant";
import { getBaseUrl } from "@/lib/env";
import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const clientId = (await params).clientId;
  if (!(await canAccessClient(clientId, ctx))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const client = await prisma.client.findFirst({ where: { id: clientId } });
  if (!client) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const list = await prisma.clientStakeholder.findMany({
    where: { clientId: client.id },
    include: { user: { select: { id: true, email: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });
  const invites = await prisma.clientInvite.findMany({
    where: { clientId: client.id, usedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    stakeholders: list.map((s) => ({ id: s.id, userId: s.userId, email: s.user.email, name: s.user.name, role: s.role })),
    invites: invites.map((i) => ({ id: i.id, email: i.email, role: i.role, expiresAt: i.expiresAt })),
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const clientId = (await params).clientId;
  if (!(await canAccessClient(clientId, ctx))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const client = await prisma.client.findFirst({ where: { id: clientId } });
  if (!client) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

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
      clientId: client.id,
      email: email.trim().toLowerCase(),
      role: r,
      expiresAt,
      createdBy: ctx.user.id,
    },
  });

  const baseUrl = getBaseUrl();
  const inviteLink = `${baseUrl}/auth/accept-invite?token=${token}`;

  return NextResponse.json({
    invite: { id: invite.id, email: invite.email, role: invite.role, expiresAt: invite.expiresAt },
    inviteLink,
  }, { status: 201 });
}
