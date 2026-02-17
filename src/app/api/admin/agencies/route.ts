import { getTenantContext } from "@/lib/tenant";
import { logAdminAction } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.isPlatformAdmin) {
    return NextResponse.json({ error: "Platform admin only" }, { status: 403 });
  }

  const agencies = await prisma.agency.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { users: true, clients: true } },
    },
  });
  return NextResponse.json(agencies);
}

export async function POST(request: NextRequest) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.isPlatformAdmin) {
    return NextResponse.json({ error: "Platform admin only" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const { name, slug } = body;
  if (!name || typeof name !== "string" || !slug || typeof slug !== "string") {
    return NextResponse.json(
      { error: "name and slug are required" },
      { status: 400 }
    );
  }

  const normalizedSlug = slug.trim().toLowerCase().replace(/\s+/g, "-");
  const existing = await prisma.agency.findUnique({
    where: { slug: normalizedSlug },
  });
  if (existing) {
    return NextResponse.json(
      { error: "An agency with this slug already exists" },
      { status: 400 }
    );
  }

  const agency = await prisma.agency.create({
    data: {
      name: name.trim(),
      slug: normalizedSlug,
      plan: "free",
      credits: 0,
    },
  });
  await logAdminAction(ctx.user.id, "agency.create", "Agency", agency.id, { name: agency.name, slug: agency.slug });
  return NextResponse.json(agency, { status: 201 });
}
