import { Router } from "express";
import { prisma } from "../lib/db";

const router = Router();

/**
 * GET /internal/products?ids=a,b,c
 * Returns products with best-known commerce URL for social content injection.
 */
router.get("/products", async (req, res) => {
  const idsRaw = typeof req.query.ids === "string" ? req.query.ids : "";
  const ids = idsRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 100);
  if (ids.length === 0) return res.json([]);

  const products = await prisma.product.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      name: true,
      clientId: true,
      listings: {
        where: { status: "live" },
        orderBy: { updatedAt: "desc" },
        take: 1,
        select: { externalId: true, commerceUrl: true, marketplace: true },
      },
    },
  });

  return res.json(products.map((p) => {
    const listing = p.listings[0];
    const commerceUrl = listing?.commerceUrl ?? "";
    return {
      id: p.id,
      name: p.name,
      url: /^https?:\/\//i.test(commerceUrl) ? commerceUrl : "",
      marketplace: listing?.marketplace ?? null,
    };
  }));
});

export { router as internalRoutes };
