import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getStakeholderRole, canEditRequirements } from "@/lib/rbac";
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

  const req = await prisma.clientRequirement.findUnique({
    where: { clientId },
  });
  return NextResponse.json(req || null);
}

export async function PUT(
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
  if (!canEditRequirements(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const { requirementsText, preferredChannels, timeline, additionalNotes } = body;

  const data: { requirementsText?: string; preferredChannels?: string[]; timeline?: string; additionalNotes?: string } = {};
  if (requirementsText !== undefined) data.requirementsText = requirementsText ?? null;
  if (preferredChannels !== undefined) data.preferredChannels = Array.isArray(preferredChannels) ? preferredChannels : [];
  if (timeline !== undefined) data.timeline = timeline ?? null;
  if (additionalNotes !== undefined) data.additionalNotes = additionalNotes ?? null;

  const req = await prisma.clientRequirement.upsert({
    where: { clientId },
    create: { clientId, ...data },
    update: data,
  });
  return NextResponse.json(req);
}
