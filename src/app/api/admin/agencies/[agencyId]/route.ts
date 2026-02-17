import { getTenantContext } from "@/lib/tenant";
import { logAdminAction } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ agencyId: string }> }
) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.isPlatformAdmin) return NextResponse.json({ error: "Platform admin only" }, { status: 403 });

  const { agencyId } = await params;
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    include: { _count: { select: { users: true, clients: true } } },
  });
  if (!agency) return NextResponse.json({ error: "Agency not found" }, { status: 404 });
  return NextResponse.json(agency);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ agencyId: string }> }
) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.isPlatformAdmin) return NextResponse.json({ error: "Platform admin only" }, { status: 403 });

  const { agencyId } = await params;
  const agency = await prisma.agency.findUnique({ where: { id: agencyId } });
  if (!agency) return NextResponse.json({ error: "Agency not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const { name, slug, plan, credits, creditExempt, suspended } = body;

  const data: {
    name?: string;
    slug?: string;
    plan?: string;
    credits?: number;
    creditExempt?: boolean;
    suspended?: boolean;
  } = {};
  if (typeof name === "string" && name.trim()) data.name = name.trim();
  if (typeof slug === "string" && slug.trim()) {
    const normalized = slug.trim().toLowerCase().replace(/\s+/g, "-");
    const existing = await prisma.agency.findFirst({ where: { slug: normalized, NOT: { id: agencyId } } });
    if (existing) return NextResponse.json({ error: "Slug already in use" }, { status: 400 });
    data.slug = normalized;
  }
  if (typeof plan === "string" && plan.trim()) data.plan = plan.trim();
  if (typeof credits === "number" && credits >= 0) data.credits = credits;
  if (typeof creditExempt === "boolean") data.creditExempt = creditExempt;
  if (typeof suspended === "boolean") data.suspended = suspended;

  const updated = await prisma.agency.update({
    where: { id: agencyId },
    data,
  });

  const action = data.suspended === true ? "agency.suspend" : data.suspended === false ? "agency.unsuspend" : "agency.update";
  await logAdminAction(ctx.user.id, action as "agency.update" | "agency.suspend" | "agency.unsuspend", "Agency", agencyId, data);

  return NextResponse.json(updated);
}
