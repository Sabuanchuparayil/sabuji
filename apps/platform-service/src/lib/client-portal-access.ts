/**
 * Brand / client portal (stakeholder-facing) access — agency-level entitlement.
 * Enterprise plan includes it; others may purchase clientPortalAddOn; existing partners are grandfathered.
 */
import { prisma } from "./db";
import { planLookupKeys } from "./plan-key";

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

  const planRow = await prisma.planLimit.findFirst({
    where: { plan: { in: planLookupKeys(agency.plan) }, isActive: true },
    select: { clientPortal: true },
  });
  return !!(planRow?.clientPortal);
}
