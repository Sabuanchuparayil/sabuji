import { getTenantContext } from "@/lib/tenant";
import { prisma } from "@/lib/db";

export async function GET() {
  const ctx = await getTenantContext();
  if (!ctx) return Response.json({ error: "Unauthorized" }, { status: 401 });

  let agency = null;
  if (ctx.agencyId) {
    agency = await prisma.agency.findUnique({
      where: { id: ctx.agencyId },
      select: { id: true, name: true, slug: true, plan: true, credits: true, creditExempt: true },
    });
  }
  const profile = await prisma.user.findUnique({
    where: { id: ctx.user.id },
    select: { name: true },
  });
  return Response.json({
    email: ctx.user.email,
    name: profile?.name ?? '',
    agencyId: ctx.agencyId,
    agencyRole: ctx.user.agencyRole,
    isPlatformAdmin: ctx.isPlatformAdmin,
    agency,
  });
}
