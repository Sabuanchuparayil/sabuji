import { getTenantContext } from "@/lib/tenant";
import { getBaseUrl } from "@/lib/env";
import { prisma } from "@/lib/db";
import { canManageAgencyUsers } from "@/lib/agency-rbac";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

export async function GET() {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManageAgencyUsers(ctx.user.agencyRole as "AGENCY_SUPER_ADMIN" | "AGENCY_ADMIN" | "AGENCY_EDITOR" | "AGENCY_VIEWER")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const where: { usedAt: null; expiresAt: { gt: Date }; agencyId?: string } = { usedAt: null, expiresAt: { gt: new Date() } };
  if (ctx.agencyId) where.agencyId = ctx.agencyId;

  const invites = await prisma.agencyInvite.findMany({
    where,
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(invites);
}

export async function POST(request: NextRequest) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManageAgencyUsers(ctx.user.agencyRole as "AGENCY_SUPER_ADMIN" | "AGENCY_ADMIN" | "AGENCY_EDITOR" | "AGENCY_VIEWER")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await request.json().catch(() => ({}));
  const { email, agencyRole, agencyId: bodyAgencyId } = body;
  const agencyId = ctx.agencyId ?? (ctx.isPlatformAdmin ? bodyAgencyId : null);
  if (!agencyId || typeof agencyId !== "string") {
    return NextResponse.json({ error: "Agency context or agencyId (for platform admin) is required" }, { status: 400 });
  }
  if (!email || typeof email !== "string") {
    return NextResponse.json({ error: "Email is required" }, { status: 400 });
  }
  const r = agencyRole === "AGENCY_SUPER_ADMIN" || agencyRole === "AGENCY_ADMIN" || agencyRole === "AGENCY_EDITOR" ? agencyRole : "AGENCY_VIEWER";

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);

  const invite = await prisma.agencyInvite.create({
    data: {
      token,
      agencyId,
      email: email.trim().toLowerCase(),
      agencyRole: r,
      expiresAt,
      createdBy: ctx.user.id,
    },
  });

  const baseUrl = getBaseUrl();
  const inviteLink = `${baseUrl}/auth/accept-agency-invite?token=${token}`;

  return NextResponse.json(
    { invite: { id: invite.id, email: invite.email, agencyRole: invite.agencyRole, expiresAt: invite.expiresAt }, inviteLink },
    { status: 201 }
  );
}
