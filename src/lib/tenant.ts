import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export interface TenantContext {
  user: { id: string; email: string; agencyId: string | null; agencyRole: string };
  agencyId: string | null;
  isPlatformAdmin: boolean;
}

/**
 * Tenant context and credit enforcement.
 * When credit restrictions apply, agencies must have credits > 0 unless creditExempt.
 */

export interface AgencyCreditStatus {
  allowed: boolean;
  reason?: string;
  agency?: { credits: number; creditExempt: boolean };
}

/** Check if the current agency can perform a credit-consuming action. Returns { allowed, reason? }. */
export async function checkAgencyCredits(ctx: TenantContext, requiredCredits: number = 1): Promise<AgencyCreditStatus> {
  if (!ctx.agencyId) return { allowed: true };
  const agency = await prisma.agency.findUnique({
    where: { id: ctx.agencyId },
    select: { credits: true, creditExempt: true },
  });
  if (!agency) return { allowed: false, reason: "Agency not found" };
  if (agency.creditExempt) return { allowed: true, agency: { credits: agency.credits ?? 0, creditExempt: true } };
  const credits = agency.credits ?? 0;
  if (credits < requiredCredits) {
    return {
      allowed: false,
      reason: "Insufficient credits. Contact your Sabuji admin or upgrade your plan.",
      agency: { credits, creditExempt: false },
    };
  }
  return { allowed: true, agency: { credits, creditExempt: false } };
}

/** Atomically decrement agency credits. No-op if exempt. Uses raw SQL to avoid race conditions. */
export async function deductAgencyCredits(agencyId: string, amount: number): Promise<void> {
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { creditExempt: true },
  });
  if (!agency || agency.creditExempt) return;
  await prisma.$executeRaw`
    UPDATE "Agency"
    SET credits = GREATEST(0, COALESCE(credits, 0) - ${amount})
    WHERE id = ${agencyId}
  `;
}

/** Use in API routes: get current user and tenant scope. Agency users have agencyId; platform admin has null. */
export async function getTenantContext(): Promise<TenantContext | null> {
  const session = await auth();
  if (!session?.user?.email) return null;

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: {
      id: true,
      email: true,
      agencyId: true,
      agencyRole: true,
      agency: { select: { suspended: true } },
    },
  });
  if (!user) return null;
  if (user.agency?.suspended) return null;

  const isPlatformAdmin = user.agencyId === null;
  return {
    user: { id: user.id, email: user.email, agencyId: user.agencyId, agencyRole: user.agencyRole },
    agencyId: user.agencyId,
    isPlatformAdmin,
  };
}

/** Ensure client belongs to the current tenant (agency or any for platform admin). */
export async function canAccessClient(
  clientId: string,
  ctx: TenantContext
): Promise<boolean> {
  if (ctx.isPlatformAdmin) return true;
  if (!ctx.agencyId) return false;
  const client = await prisma.client.findFirst({
    where: { id: clientId, agencyId: ctx.agencyId },
  });
  return !!client;
}
