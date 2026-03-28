import { Router } from "express";
import { prisma } from "../lib/db";
import { canEditAsAgency } from "../middleware/tenant";
import { getListingsSyncNoteForMarketplace } from "../lib/marketplace-adapters";

const router = Router();

/** GET /products — list products for the agency */
router.get("/", async (req: any, res) => {
  const { agencyId } = req.user;
  if (!agencyId) return res.status(403).json({ error: "Agency context required" });

  const clientId = typeof req.query.clientId === "string" ? req.query.clientId : undefined;
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
  const offset = Math.max(Number(req.query.offset) || 0, 0);

  const where: Record<string, unknown> = { agencyId };
  if (clientId) where.clientId = clientId;
  if (status) where.status = status;

  const [items, total] = await Promise.all([
    prisma.product.findMany({
      where: where as any,
      include: { listings: { select: { id: true, marketplace: true, status: true, optimizationScore: true } } },
      orderBy: { updatedAt: "desc" },
      take: limit,
      skip: offset,
    }),
    prisma.product.count({ where: where as any }),
  ]);

  let note: string | undefined;
  if (clientId) {
    const connections = await prisma.marketplaceConnection.findMany({
      where: { agencyId, clientId },
      select: { marketplace: true },
    });
    const marketplacesSeen = new Set<string>();
    const seenNotes = new Set<string>();
    for (const { marketplace } of connections) {
      if (marketplacesSeen.has(marketplace)) continue;
      marketplacesSeen.add(marketplace);
      const n = getListingsSyncNoteForMarketplace(marketplace);
      if (n) seenNotes.add(n);
    }
    if (seenNotes.size > 0) {
      note = [...seenNotes].join(" ");
    }
  }

  return res.json({ items, total, ...(note ? { note } : {}) });
});

/** GET /products/:productId */
router.get("/:productId", async (req: any, res) => {
  const product = await prisma.product.findUnique({
    where: { id: req.params.productId },
    include: { listings: true },
  });
  if (!product || product.agencyId !== req.user.agencyId) {
    return res.status(404).json({ error: "Product not found" });
  }
  return res.json(product);
});

/** POST /products — create a product */
router.post("/", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Insufficient permissions" });

  const { agencyId } = req.user;
  const body = req.body ?? {};
  const { clientId, name, description, category, subcategory, brand, sku, barcode, basePrice, currency, images, attributes, tags, targetMarkets } = body;

  if (!clientId || !name || !description || !category || basePrice == null) {
    return res.status(400).json({ error: "clientId, name, description, category, and basePrice are required" });
  }

  const product = await prisma.product.create({
    data: {
      clientId,
      agencyId,
      name: String(name).slice(0, 500),
      description: String(description).slice(0, 5000),
      category: String(category).slice(0, 255),
      subcategory: subcategory ? String(subcategory).slice(0, 255) : null,
      brand: brand ? String(brand).slice(0, 255) : null,
      sku: sku ? String(sku).slice(0, 100) : null,
      barcode: barcode ? String(barcode).slice(0, 100) : null,
      basePrice: Number(basePrice),
      currency: currency ? String(currency).slice(0, 8) : "AED",
      images: Array.isArray(images) ? images.slice(0, 20).map((u: unknown) => String(u).slice(0, 2048)) : [],
      attributes: attributes && typeof attributes === "object" ? attributes : undefined,
      tags: Array.isArray(tags) ? tags.slice(0, 30).map((t: unknown) => String(t).slice(0, 64)) : [],
      targetMarkets: Array.isArray(targetMarkets) ? targetMarkets.slice(0, 10).map((m: unknown) => String(m).toUpperCase().slice(0, 16)) : [],
    },
  });

  return res.status(201).json(product);
});

/** PATCH /products/:productId */
router.patch("/:productId", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Insufficient permissions" });

  const existing = await prisma.product.findUnique({ where: { id: req.params.productId } });
  if (!existing || existing.agencyId !== req.user.agencyId) {
    return res.status(404).json({ error: "Product not found" });
  }

  const body = req.body ?? {};
  const data: Record<string, unknown> = {};
  const stringFields: Record<string, number> = { name: 500, description: 5000, category: 255, subcategory: 255, brand: 255, sku: 100, barcode: 100, currency: 8 };

  for (const [field, max] of Object.entries(stringFields)) {
    if (body[field] !== undefined) data[field] = body[field] ? String(body[field]).slice(0, max) : null;
  }
  if (body.basePrice !== undefined) data.basePrice = Number(body.basePrice);
  if (body.status !== undefined && ["draft", "active", "archived"].includes(body.status)) data.status = body.status;
  if (Array.isArray(body.images)) data.images = body.images.slice(0, 20).map((u: unknown) => String(u).slice(0, 2048));
  if (Array.isArray(body.tags)) data.tags = body.tags.slice(0, 30).map((t: unknown) => String(t).slice(0, 64));
  if (Array.isArray(body.targetMarkets)) data.targetMarkets = body.targetMarkets.slice(0, 10).map((m: unknown) => String(m).toUpperCase().slice(0, 16));
  if (body.attributes !== undefined) data.attributes = body.attributes && typeof body.attributes === "object" ? body.attributes : null;

  const updated = await prisma.product.update({ where: { id: req.params.productId }, data: data as any });
  return res.json(updated);
});

/** DELETE /products/:productId */
router.delete("/:productId", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Insufficient permissions" });

  const existing = await prisma.product.findUnique({ where: { id: req.params.productId } });
  if (!existing || existing.agencyId !== req.user.agencyId) {
    return res.status(404).json({ error: "Product not found" });
  }

  await prisma.product.delete({ where: { id: req.params.productId } });
  return res.json({ success: true });
});

export { router as productRoutes };
