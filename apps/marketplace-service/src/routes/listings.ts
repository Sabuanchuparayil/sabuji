import { Router } from "express";
import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "../lib/db";
import { getAiConfig } from "../lib/ai";
import { canEditAsAgency } from "../middleware/tenant";
import { computeOptimizationScore, MARKETPLACE_GUIDELINES } from "../lib/listing-score";

const router = Router();

interface ListingGeneration {
  title: string;
  description: string;
  bulletPoints: string[];
  searchTerms: string[];
}

/** POST /listings/generate — AI-generate listing content for a product */
router.post("/generate", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Insufficient permissions" });

  const { productId, marketplace, language, marketplaceRegion } = req.body ?? {};
  if (!productId || !marketplace) {
    return res.status(400).json({ error: "productId and marketplace are required" });
  }

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product || product.agencyId !== req.user.agencyId) {
    return res.status(404).json({ error: "Product not found" });
  }

  const guide = MARKETPLACE_GUIDELINES[marketplace] ?? MARKETPLACE_GUIDELINES.shopify;
  const langCode = language || "en";
  const region = marketplaceRegion || "UAE";

  let langInstruction = "";
  try {
    const { buildContentPromptPrefix } = await import("@sabuji/regional-data");
    langInstruction = buildContentPromptPrefix(langCode);
  } catch { /* proceed without */ }

  let apiKey: string;
  let model: string;
  try {
    const config = await getAiConfig();
    apiKey = config.apiKey;
    model = config.model;
  } catch {
    return res.status(503).json({ error: "AI not configured" });
  }

  const prompt = `${langInstruction}You are an e-commerce listing optimization expert for ${marketplace.replace("_", " ").toUpperCase()} (${region}).

PRODUCT:
Name: ${product.name}
Description: ${product.description}
Category: ${product.category}${product.subcategory ? ` > ${product.subcategory}` : ""}
Brand: ${product.brand ?? "N/A"}
Price: ${product.basePrice} ${product.currency}
Tags: ${product.tags.join(", ") || "none"}
${product.attributes ? `Attributes: ${JSON.stringify(product.attributes)}` : ""}

MARKETPLACE RULES:
${guide.notes}
- Title max: ${guide.titleMaxLen} chars
- Description max: ${guide.descMaxLen} chars
- Bullet points: up to ${guide.maxBullets}
- Search terms: up to ${guide.maxSearchTerms}

Generate an optimized listing. Return ONLY valid JSON:
{
  "title": "<keyword-rich title, ${guide.titleMaxLen} chars max>",
  "description": "<compelling product description with benefits, features, and use cases>",
  "bulletPoints": ["<feature 1>", "<feature 2>", ...],
  "searchTerms": ["<term1>", "<term2>", ...]
}`;

  const anthropic = new Anthropic({ apiKey });
  try {
    const response = await anthropic.messages.create({
      model,
      max_tokens: 3000,
      messages: [{ role: "user", content: prompt }],
    });

    const text = response.content?.[0]?.type === "text" ? response.content[0].text : "";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return res.status(500).json({ error: "Could not parse AI response" });

    const generated = JSON.parse(jsonMatch[0]) as ListingGeneration;

    const { score, notes } = computeOptimizationScore(
      { ...generated, images: product.images },
      marketplace
    );

    const listing = await prisma.listing.upsert({
      where: { productId_marketplace_marketplaceRegion: { productId, marketplace, marketplaceRegion: region } },
      create: {
        productId,
        marketplace,
        marketplaceRegion: region,
        title: generated.title.slice(0, guide.titleMaxLen),
        description: generated.description.slice(0, guide.descMaxLen),
        bulletPoints: generated.bulletPoints.slice(0, guide.maxBullets),
        searchTerms: generated.searchTerms.slice(0, guide.maxSearchTerms),
        price: product.basePrice,
        currency: product.currency,
        language: langCode,
        optimizationScore: score,
        optimizationNotes: notes as any,
      },
      update: {
        title: generated.title.slice(0, guide.titleMaxLen),
        description: generated.description.slice(0, guide.descMaxLen),
        bulletPoints: generated.bulletPoints.slice(0, guide.maxBullets),
        searchTerms: generated.searchTerms.slice(0, guide.maxSearchTerms),
        language: langCode,
        optimizationScore: score,
        optimizationNotes: notes as any,
      },
    });

    return res.status(201).json(listing);
  } catch (e) {
    console.error("Listing generation error:", e);
    return res.status(503).json({ error: "Listing generation failed" });
  }
});

/** GET /listings — list listings for a product or agency */
router.get("/", async (req: any, res) => {
  const productId = typeof req.query.productId === "string" ? req.query.productId : undefined;
  const marketplace = typeof req.query.marketplace === "string" ? req.query.marketplace : undefined;
  const status = typeof req.query.status === "string" ? req.query.status : undefined;

  const where: Record<string, unknown> = {};
  if (productId) where.productId = productId;
  if (marketplace) where.marketplace = marketplace;
  if (status) where.status = status;

  if (!productId) {
    where.product = { agencyId: req.user.agencyId };
  }

  const listings = await prisma.listing.findMany({
    where: where as any,
    include: { product: { select: { id: true, name: true, images: true, clientId: true } } },
    orderBy: { updatedAt: "desc" },
    take: Math.min(Number(req.query.limit) || 50, 100),
    skip: Math.max(Number(req.query.offset) || 0, 0),
  });

  return res.json({ items: listings, count: listings.length });
});

/** PATCH /listings/:listingId */
router.patch("/:listingId", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Insufficient permissions" });

  const listing = await prisma.listing.findUnique({
    where: { id: req.params.listingId },
    include: { product: { select: { agencyId: true, images: true } } },
  });
  if (!listing || listing.product.agencyId !== req.user.agencyId) {
    return res.status(404).json({ error: "Listing not found" });
  }

  const body = req.body ?? {};
  const data: Record<string, unknown> = {};

  if (body.title !== undefined) data.title = String(body.title).slice(0, 500);
  if (body.description !== undefined) data.description = String(body.description).slice(0, 5000);
  if (Array.isArray(body.bulletPoints)) data.bulletPoints = body.bulletPoints.slice(0, 10).map((b: unknown) => String(b));
  if (Array.isArray(body.searchTerms)) data.searchTerms = body.searchTerms.slice(0, 50).map((t: unknown) => String(t));
  if (body.price !== undefined) data.price = Number(body.price);
  if (body.salePrice !== undefined) data.salePrice = body.salePrice ? Number(body.salePrice) : null;
  if (body.status !== undefined && ["draft", "pending_review", "live", "paused"].includes(body.status)) data.status = body.status;

  const updated = await prisma.listing.update({ where: { id: req.params.listingId }, data: data as any });

  const { score, notes } = computeOptimizationScore(
    { title: updated.title, description: updated.description, bulletPoints: updated.bulletPoints, searchTerms: updated.searchTerms, images: listing.product.images },
    updated.marketplace
  );
  const final = await prisma.listing.update({
    where: { id: updated.id },
    data: { optimizationScore: score, optimizationNotes: notes as any },
  });

  return res.json(final);
});

export { router as listingRoutes };
