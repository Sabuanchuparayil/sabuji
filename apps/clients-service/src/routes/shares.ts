import { Router } from "express";
import { parsePaginationParams } from "@sabuji/shared";
import { prisma } from "../lib/db";
import { canAccessClient, isAgencyUser, canEditAsAgency } from "../lib/access";

const router = Router({ mergeParams: true });

const RESOURCE_TYPES = ["strategy", "content", "creative"] as const;

async function ensureAccess(req: any, res: any, next: () => void) {
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

/** GET /clients/:clientId/shares — list shares. Agency: all shares. Stakeholder: only shared items with embedded resource. */
router.get("/", ensureAccess, async (req: any, res) => {
  const { clientId } = req.params;
  const forStakeholder = req.query.forStakeholder === "true" || !isAgencyUser(req.user);
  const { skip, limit } = parsePaginationParams(req.query as { page?: string; limit?: string }, {
    limit: 50,
    maxLimit: 200,
  });
  const shares = await prisma.clientShare.findMany({
    where: { clientId },
    orderBy: { sharedAt: "desc" },
    skip,
    take: limit,
  });
  if (!forStakeholder) return res.json(shares);

  // Stakeholder view: embed the actual resource for each share
  const withResource = await Promise.all(
    shares.map(async (s) => {
      let resource: unknown = null;
      if (s.resourceType === "strategy") {
        const st = await prisma.marketingStrategy.findFirst({
          where: { id: s.resourceId, clientId },
          include: { predictions: true },
        });
        resource = st;
      } else if (s.resourceType === "content") {
        resource = await prisma.contentItem.findFirst({
          where: { id: s.resourceId, clientId },
        });
      } else if (s.resourceType === "creative") {
        resource = await prisma.creative.findFirst({
          where: { id: s.resourceId, clientId },
        });
      }
      return { ...s, resource };
    })
  );
  return res.json(withResource);
});

/** POST /clients/:clientId/shares — create share (agency only). Body: { resourceType, resourceId, title?, notes? } */
router.post("/", ensureAccess, async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can share with client" });
  const { clientId } = req.params;
  const { resourceType, resourceId, title, notes } = req.body ?? {};
  if (!resourceType || !resourceId) return res.status(400).json({ error: "resourceType and resourceId required" });
  if (!RESOURCE_TYPES.includes(resourceType)) return res.status(400).json({ error: "resourceType must be strategy, content, or creative" });
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const share = await prisma.clientShare.upsert({
    where: {
      clientId_resourceType_resourceId: { clientId, resourceType, resourceId },
    },
    create: {
      clientId,
      resourceType,
      resourceId,
      title: title ?? null,
      notes: notes ?? null,
      sharedBy: req.user.sub,
    },
    update: {
      title: title ?? undefined,
      notes: notes ?? undefined,
      sharedBy: req.user.sub,
      sharedAt: new Date(),
    },
  });
  return res.status(201).json(share);
});

/** DELETE /clients/:clientId/shares/:id — revoke share (agency only) */
router.delete("/:id", ensureAccess, async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can revoke share" });
  const { clientId, id } = req.params;
  const deleted = await prisma.clientShare.deleteMany({
    where: { id, clientId },
  });
  if (deleted.count === 0) return res.status(404).json({ error: "Share not found" });
  return res.status(204).send();
});

export { router as sharesRoutes };
