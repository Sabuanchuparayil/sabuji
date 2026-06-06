import { Router } from "express";
import { parsePaginationParams, svcLog } from "@sabuji/shared";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";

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

const ASSET_STATUSES = ["approved", "pending_review", "rejected"] as const;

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

/** exported for portal route parity */
export function parseBrandAssetStatusFilter(raw: unknown): "approved" | "pending_review" | "rejected" | "all" {
  const s = String(raw ?? "").trim().toLowerCase();
  if (s === "all") return "all";
  if (s === "pending_review" || s === "pending") return "pending_review";
  if (s === "rejected") return "rejected";
  if (s === "approved") return "approved";
  return "approved";
}

/** GET /clients/:clientId/brand-assets/defaults — approved assets marked default for creatives */
router.get("/defaults", ensureAccess, async (req: any, res) => {
  const list = await prisma.clientBrandAsset.findMany({
    where: { clientId: req.params.clientId, status: "approved", isDefaultCreative: true },
    orderBy: { updatedAt: "desc" },
    take: 20,
  });
  return res.json(list);
});

/** GET /clients/:clientId/brand-assets/by-type/:type — list assets of a type */
router.get("/by-type/:type", ensureAccess, async (req: any, res) => {
  const type = String(req.params.type ?? "").trim();
  if (!type) return res.status(400).json({ error: "type is required" });
  const statusMode = parseBrandAssetStatusFilter(req.query.status);
  const where: { clientId: string; type: string; status?: string } = {
    clientId: req.params.clientId,
    type,
  };
  if (statusMode !== "all") where.status = statusMode;
  const list = await prisma.clientBrandAsset.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return res.json(list);
});

/** GET /clients/:clientId/brand-assets — list brand assets (agency or portal) */
router.get("/", ensureAccess, async (req: any, res) => {
  const statusMode = parseBrandAssetStatusFilter(req.query.status);
  const where: { clientId: string; status?: string } = { clientId: req.params.clientId };
  if (statusMode !== "all") where.status = statusMode;
  const { skip, limit } = parsePaginationParams(req.query as { page?: string; limit?: string }, {
    limit: 50,
    maxLimit: 500,
  });
  const list = await prisma.clientBrandAsset.findMany({
    where,
    orderBy: { createdAt: "asc" },
    skip,
    take: limit,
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
  let status = "approved";
  if (body.status !== undefined) {
    const st = typeof body.status === "string" ? body.status.trim() : "";
    if (!ASSET_STATUSES.includes(st as (typeof ASSET_STATUSES)[number])) {
      return res.status(400).json({ error: "Invalid status" });
    }
    status = st;
  }
  const isDefaultCreative = Boolean(body.isDefaultCreative);
  const item = await prisma.clientBrandAsset.create({
    data: {
      clientId: req.params.clientId,
      type: t,
      name: body.name?.trim() ?? null,
      url: body.url?.trim() ?? null,
      fileKey: body.fileKey ?? null,
      notes: body.notes?.trim() ?? null,
      uploadedBy: req.user.sub,
      status,
      isDefaultCreative,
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
  if (req.body.status !== undefined) {
    const st = typeof req.body.status === "string" ? req.body.status.trim() : "";
    if (!ASSET_STATUSES.includes(st as (typeof ASSET_STATUSES)[number])) {
      return res.status(400).json({ error: "Invalid status" });
    }
    update.status = st;
  }
  if (req.body.isDefaultCreative !== undefined) {
    update.isDefaultCreative = Boolean(req.body.isDefaultCreative);
  }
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
