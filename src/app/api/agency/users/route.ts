import { getTenantContext } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { canManageAgencyUsers } from "@/lib/agency-rbac";

export async function GET() {
  const ctx = await getTenantContext();
  if (!ctx) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManageAgencyUsers(ctx.user.agencyRole as "AGENCY_SUPER_ADMIN" | "AGENCY_ADMIN" | "AGENCY_EDITOR" | "AGENCY_VIEWER")) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!ctx.agencyId) {
    return Response.json({ error: "Platform admin: list users via an agency context" }, { status: 400 });
  }

  const users = await prisma.user.findMany({
    where: { agencyId: ctx.agencyId },
    select: { id: true, email: true, name: true, agencyRole: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
  return Response.json(users);
}
