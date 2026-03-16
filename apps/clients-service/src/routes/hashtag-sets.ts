import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";

const router = Router({ mergeParams: true });

/** GET /clients/:clientId/hashtag-sets — list hashtag sets for client */
router.get("/", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const sets = await prisma.hashtagSet.findMany({
    where: { clientId },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return res.json(sets);
});

/** POST /clients/:clientId/hashtag-sets — create hashtag set */
router.post("/", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can create hashtag sets" });
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const { name, hashtags, platform, category } = req.body ?? {};
  if (!name) return res.status(400).json({ error: "Name is required" });
  if (!Array.isArray(hashtags) || hashtags.length === 0) return res.status(400).json({ error: "At least one hashtag is required" });

  const set = await prisma.hashtagSet.create({
    data: {
      clientId,
      name: String(name).slice(0, 255),
      hashtags: hashtags.slice(0, 50).map((h: unknown) => String(h).slice(0, 100)),
      platform: platform ? String(platform).slice(0, 64) : null,
      category: category ? String(category).slice(0, 64) : null,
    },
  });
  return res.status(201).json(set);
});

/** PATCH /clients/:clientId/hashtag-sets/:setId — update hashtag set */
router.patch("/:setId", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can update hashtag sets" });
  const { clientId, setId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const body = req.body ?? {};
  const data: Record<string, unknown> = {};

  if (body.name !== undefined) data.name = String(body.name).slice(0, 255);
  if (Array.isArray(body.hashtags)) data.hashtags = body.hashtags.slice(0, 50).map((h: unknown) => String(h).slice(0, 100));
  if (body.platform !== undefined) data.platform = body.platform ? String(body.platform).slice(0, 64) : null;
  if (body.category !== undefined) data.category = body.category ? String(body.category).slice(0, 64) : null;

  const updated = await prisma.hashtagSet.updateMany({
    where: { id: setId, clientId },
    data: data as any,
  });
  if (updated.count === 0) return res.status(404).json({ error: "Hashtag set not found" });

  const set = await prisma.hashtagSet.findUnique({ where: { id: setId } });
  return res.json(set);
});

/** DELETE /clients/:clientId/hashtag-sets/:setId — delete hashtag set */
router.delete("/:setId", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can delete hashtag sets" });
  const { clientId, setId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const deleted = await prisma.hashtagSet.deleteMany({ where: { id: setId, clientId } });
  if (deleted.count === 0) return res.status(404).json({ error: "Hashtag set not found" });
  return res.json({ success: true });
});

/** POST /clients/:clientId/hashtag-sets/:setId/use — increment usageCount */
router.post("/:setId/use", async (req: any, res) => {
  const { clientId, setId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const updated = await prisma.hashtagSet.updateMany({
    where: { id: setId, clientId },
    data: { usageCount: { increment: 1 } },
  });
  if (updated.count === 0) return res.status(404).json({ error: "Hashtag set not found" });

  const set = await prisma.hashtagSet.findUnique({ where: { id: setId } });
  return res.json(set);
});

export { router as hashtagSetRoutes };
