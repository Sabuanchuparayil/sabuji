/**
 * Brand / client portal (stakeholder-facing) access — agency-level entitlement.
 * Enterprise plan includes it; others may purchase clientPortalAddOn; existing partners are grandfathered.
 */
import { prisma } from "./db";

export async function hasClientPortalAccess(agencyId: string): Promise<boolean> {
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: {
      plan: true,
      creditExempt: true,
      clientPortalAddOn: true,
      clientPortalGrandfathered: true,
      partnerType: true,
    },
  });
  if (!agency) return false;
  if (agency.creditExempt) return true;
  if (agency.clientPortalGrandfathered) return true;
  if (agency.clientPortalAddOn) return true;
  if (agency.partnerType === "ENTERPRISE") return true;

  const planKey = (agency.plan || "starter").toLowerCase();
  const planRow = await prisma.planLimit.findUnique({
    where: { plan: planKey, isActive: true },
    select: { clientPortal: true },
  });
  return !!(planRow?.clientPortal);
}
