import { Router } from "express";
import { prisma } from "../lib/db";
import { isAgencyUser } from "../lib/access";
import { requireAuth } from "../middleware/tenant";

const router = Router();
router.use(requireAuth);

/**
 * GET /activity — recent actions across agency brands.
 * Aggregates content created, strategies generated, pulse runs, and approval decisions.
 * Query: ?limit=20&clientId=optional_filter
 */
router.get("/", async (req: any, res) => {
  if (!isAgencyUser(req.user))
    return res.status(403).json({ error: "Agency users only" });

  const agencyId = req.user.agencyId as string;
  const limit = Math.min(Number(req.query.limit) || 20, 50);
  const clientIdFilter = req.query.clientId as string | undefined;

  const clientWhere = clientIdFilter
    ? { agencyId, id: clientIdFilter }
    : { agencyId };

  const clientIds = (
    await prisma.client.findMany({
      where: clientWhere,
      select: { id: true },
      take: 500,
    })
  ).map((c) => c.id);

  if (clientIds.length === 0)
    return res.json({ items: [] });

  const [recentContent, recentStrategies, recentPulses, recentApprovals] =
    await Promise.all([
      prisma.contentItem.findMany({
        where: { clientId: { in: clientIds } },
        orderBy: { createdAt: "desc" },
        take: limit,
        select: {
          id: true,
          title: true,
          platform: true,
          createdAt: true,
          client: { select: { id: true, businessName: true } },
        },
      }),
      prisma.marketingStrategy.findMany({
        where: { clientId: { in: clientIds } },
        orderBy: { createdAt: "desc" },
        take: limit,
        select: {
          id: true,
          strategyTitle: true,
          createdAt: true,
          client: { select: { id: true, businessName: true } },
        },
      }),
      prisma.client.findMany({
        where: { id: { in: clientIds }, pulseGeneratedAt: { not: null } },
        orderBy: { pulseGeneratedAt: "desc" },
        take: limit,
        select: {
          id: true,
          businessName: true,
          presenceScore: true,
          pulseGeneratedAt: true,
        },
      }),
      prisma.approvalRequest.findMany({
        where: { clientId: { in: clientIds }, status: { not: "pending" } },
        orderBy: { reviewedAt: "desc" },
        take: limit,
        select: {
          id: true,
          type: true,
          status: true,
          reviewedAt: true,
          client: { select: { id: true, businessName: true } },
        },
      }),
    ]);

  type ActivityItem = {
    type: string;
    description: string;
    clientId: string;
    clientName: string;
    timestamp: Date | null;
  };

  const items: ActivityItem[] = [];

  for (const c of recentContent) {
    items.push({
      type: "content_created",
      description: `"${c.title}" created for ${c.platform}`,
      clientId: c.client.id,
      clientName: c.client.businessName,
      timestamp: c.createdAt,
    });
  }

  for (const s of recentStrategies) {
    items.push({
      type: "strategy_generated",
      description: `Strategy "${s.strategyTitle}" generated`,
      clientId: s.client.id,
      clientName: s.client.businessName,
      timestamp: s.createdAt,
    });
  }

  for (const p of recentPulses) {
    items.push({
      type: "pulse_run",
      description: `Pulse Check completed — score ${p.presenceScore}`,
      clientId: p.id,
      clientName: p.businessName,
      timestamp: p.pulseGeneratedAt,
    });
  }

  for (const a of recentApprovals) {
    items.push({
      type: "approval_decision",
      description: `${a.type} ${a.status}`,
      clientId: a.client.id,
      clientName: a.client.businessName,
      timestamp: a.reviewedAt,
    });
  }

  items.sort((a, b) => {
    const ta = a.timestamp?.getTime() ?? 0;
    const tb = b.timestamp?.getTime() ?? 0;
    return tb - ta;
  });

  return res.json({ items: items.slice(0, limit) });
});

export { router as activityRoutes };
