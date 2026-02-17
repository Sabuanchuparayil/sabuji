import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, canUploadCreatives } from "../lib/access";

const router = Router({ mergeParams: true });

/** GET /clients/:clientId/creatives */
router.get("/", async (req: any, res) => {
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  const list = await prisma.creative.findMany({
    where: { clientId: req.params.clientId },
    orderBy: { createdAt: "desc" },
  });
  return res.json(list);
});

/** POST /clients/:clientId/creatives - body: { name?, type?, url?, fileKey?, uploadedBy? } (BFF handles file upload and sends url/fileKey) */
router.post("/", async (req: any, res) => {
  if (!canUploadCreatives(req.user.agencyRole)) return res.status(403).json({ error: "Forbidden" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  const { clientId } = req.params;
  const body = req.body ?? {};
  const name = body.name ?? null;
  const type = body.type ?? "image";
  const url = body.url ?? null;
  const fileKey = body.fileKey ?? null;
  const creative = await prisma.creative.create({
    data: {
      clientId,
      name,
      type,
      url,
      fileKey,
      uploadedBy: req.user.sub,
    },
  });
  return res.status(201).json(creative);
});

export { router as creativesRoutes };
