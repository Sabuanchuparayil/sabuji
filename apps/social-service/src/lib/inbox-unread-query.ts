import { prisma } from "./db";
import type { UserForAccess } from "./verify-client-access";
import { verifyClientAccess } from "./verify-client-access";

/** Shared unread aggregate for inbox badge + SSE stream. */
export async function inboxUnreadCountForUser(
  user: UserForAccess,
  clientId?: string
): Promise<{ ok: true; count: number } | { ok: false; status: number; error: string }> {
  const agencyId = user?.agencyId ?? null;
  const isPlatformAdmin = !!user?.isPlatformAdmin;

  if (!agencyId && !isPlatformAdmin) {
    const stakeholders = user?.stakeholderClients;
    if (stakeholders?.length) {
      if (!clientId) return { ok: true, count: 0 };
      const allowed = await verifyClientAccess(user, clientId);
      if (!allowed) return { ok: false, status: 403, error: "Forbidden" };
      const stakeAgg = await prisma.inboxThread.aggregate({
        where: { clientId },
        _sum: { unreadCount: true },
      });
      return { ok: true, count: stakeAgg._sum.unreadCount ?? 0 };
    }
    return { ok: false, status: 403, error: "Forbidden" };
  }

  if (clientId) {
    const allowed = await verifyClientAccess(user, clientId);
    if (!allowed) return { ok: false, status: 403, error: "Forbidden" };
  }

  if (!agencyId && isPlatformAdmin) {
    if (!clientId) return { ok: true, count: 0 };
    const agg = await prisma.inboxThread.aggregate({
      where: { clientId },
      _sum: { unreadCount: true },
    });
    return { ok: true, count: agg._sum.unreadCount ?? 0 };
  }

  const where: { clientId?: string; connection: { agencyId: string } } = {
    connection: { agencyId: agencyId as string },
  };
  if (clientId) where.clientId = clientId;

  const agg = await prisma.inboxThread.aggregate({
    where,
    _sum: { unreadCount: true },
  });

  return { ok: true, count: agg._sum.unreadCount ?? 0 };
}
