import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";
import { svcLog } from "@sabuji/shared";

const router = Router({ mergeParams: true });

export const VALID_ASSET_TYPES = [
  "logo",
  "image",
  "video",
  "document",
  "mood_board",
  "typography_sample",
  "style_reference",
  "color_palette_export",
] as const;

async function ensureAccess(req: any, res: any, next: () => void) {
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

async function ensureAgencyAndAccess(req: any, res: any, next: () => void) {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can manage brand assets" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

/** GET /clients/:clientId/brand-assets/by-type/:type — list assets of a type */
router.get("/by-type/:type", ensureAccess, async (req: any, res) => {
  const type = String(req.params.type ?? "").trim();
  if (!type) return res.status(400).json({ error: "type is required" });
  const list = await prisma.clientBrandAsset.findMany({
    where: { clientId: req.params.clientId, type },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return res.json(list);
});

/** GET /clients/:clientId/brand-assets — list brand assets (agency or portal) */
router.get("/", ensureAccess, async (req: any, res) => {
  const list = await prisma.clientBrandAsset.findMany({
    where: { clientId: req.params.clientId },
    orderBy: { createdAt: "asc" },
    take: 500,
  });
  return res.json(list);
});

/** POST /clients/:clientId/brand-assets — agency only */
router.post("/", ensureAgencyAndAccess, async (req: any, res) => {
  const body = req.body ?? {};
  if (!body.type || typeof body.type !== "string") return res.status(400).json({ error: "Type is required" });
  const t = body.type.trim();
  if (!VALID_ASSET_TYPES.includes(t as (typeof VALID_ASSET_TYPES)[number])) {
    svcLog.warn(`[brand-assets] Unusual asset type (allowed but not in preset list): ${t}`);
  }
  const item = await prisma.clientBrandAsset.create({
    data: {
      clientId: req.params.clientId,
      type: t,
      name: body.name?.trim() ?? null,
      url: body.url?.trim() ?? null,
      fileKey: body.fileKey ?? null,
      notes: body.notes?.trim() ?? null,
      uploadedBy: req.user.sub,
    },
  });
  return res.status(201).json(item);
});

/** PATCH /clients/:clientId/brand-assets/:id — agency only */
router.patch("/:id", ensureAgencyAndAccess, async (req: any, res) => {
  const update: Record<string, unknown> = {};
  if (req.body.type !== undefined) update.type = req.body.type;
  if (req.body.name !== undefined) update.name = req.body.name ?? null;
  if (req.body.url !== undefined) update.url = req.body.url ?? null;
  if (req.body.fileKey !== undefined) update.fileKey = req.body.fileKey ?? null;
  if (req.body.notes !== undefined) update.notes = req.body.notes ?? null;
  const r = await prisma.clientBrandAsset.updateMany({
    where: { id: req.params.id, clientId: req.params.clientId },
    data: update,
  });
  if (r.count === 0) return res.status(404).json({ error: "Not found" });
  const item = await prisma.clientBrandAsset.findUnique({ where: { id: req.params.id } });
  return res.json(item);
});

/** DELETE /clients/:clientId/brand-assets/:id — agency only */
router.delete("/:id", ensureAgencyAndAccess, async (req: any, res) => {
  const r = await prisma.clientBrandAsset.deleteMany({
    where: { id: req.params.id, clientId: req.params.clientId },
  });
  if (r.count === 0) return res.status(404).json({ error: "Not found" });
  return res.status(204).send();
});

export { router as brandAssetsRoutes };
