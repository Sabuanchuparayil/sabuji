import { Router } from "express";
import { svcLog } from "@sabuji/shared";
import { requireWriteAccess } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { verifyClientAccess } from "../lib/verify-client-access";
import { connectionForAdapter } from "../lib/adapter-connection";
import { getAdapter } from "../platforms";

const router = Router();

const AD_STATUSES = ["draft", "active", "paused", "archived"] as const;

const MAX_IMAGE_SIZE_BYTES = 30 * 1024 * 1024; // 30MB base64 limit

/** POST /creatives — create ad (creative line item) under ad set */
router.post("/creatives", requireWriteAccess, async (req, res) => {
  const body = req.body ?? {};
  const {
    adSetId,
    headline,
    body: bodyText,
    cta,
    destinationUrl,
    creativeId,
    status,
    imageData,
    imageFilename,
  } = body as {
    adSetId: string;
    headline?: string;
    body?: string;
    cta?: string;
    destinationUrl?: string;
    creativeId?: string;
    status?: string;
    imageData?: string;
    imageFilename?: string;
  };
  if (!adSetId) return res.status(400).json({ error: "adSetId required" });
  const adSet = await prisma.adSet.findUnique({
    where: { id: adSetId },
    include: { campaign: { include: { connection: true } } },
  });
  if (!adSet) return res.status(404).json({ error: "Ad set not found" });
  const allowed = await verifyClientAccess(req.user!, adSet.campaign.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  // Handle image upload to Meta if imageData is provided
  let uploadedImageHash: string | null = null;
  if (imageData && typeof imageData === "string") {
    if (imageData.length > MAX_IMAGE_SIZE_BYTES) {
      return res.status(400).json({ error: "Image too large", detail: "Maximum image size is 30MB." });
    }

    const adapter = getAdapter(adSet.campaign.platform);
    if (adapter?.uploadAdImage) {
      try {
        const conn = connectionForAdapter(adSet.campaign.connection);
        const result = await adapter.uploadAdImage(conn, imageData, imageFilename ?? "ad_image.jpg");
        uploadedImageHash = result.imageHash;
      } catch (e) {
        svcLog.warn("[ad-creatives] Image upload failed:", e instanceof Error ? e.message : e);
        return res.status(502).json({
          error: "Image upload failed",
          detail: e instanceof Error ? e.message : "Could not upload image to ad platform.",
        });
      }
    } else {
      svcLog.debug("[ad-creatives] No image upload adapter available, storing reference for later use");
    }
  }

  const st = status && AD_STATUSES.includes(status as (typeof AD_STATUSES)[number]) ? status : "draft";
  const ad = await prisma.ad.create({
    data: {
      adSetId,
      headline: headline ?? null,
      body: bodyText ?? null,
      cta: cta ?? null,
      destinationUrl: destinationUrl ?? null,
      creativeId: creativeId ?? null,
      status: st,
      metrics: uploadedImageHash || imageData ? {
        imageHash: uploadedImageHash,
        imageFilename: imageFilename ?? null,
        ...(imageData && !uploadedImageHash ? { pendingImageData: true } : {}),
      } : undefined,
    },
  });
  res.status(201).json({ ...ad, imageHash: uploadedImageHash });
});

/** GET /creatives?adSetId= — list ads for ad set */
router.get("/creatives", async (req, res) => {
  const adSetId = req.query.adSetId as string;
  if (!adSetId) return res.status(400).json({ error: "adSetId required" });
  const adSet = await prisma.adSet.findUnique({
    where: { id: adSetId },
    include: { campaign: true },
  });
  if (!adSet) return res.status(404).json({ error: "Ad set not found" });
  const allowed = await verifyClientAccess(req.user!, adSet.campaign.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  const items = await prisma.ad.findMany({
    where: { adSetId },
    orderBy: { createdAt: "asc" },
  });
  res.json({ items });
});

/** PATCH /creatives/:id */
router.patch("/creatives/:id", requireWriteAccess, async (req, res) => {
  const id = req.params.id;
  const row = await prisma.ad.findUnique({
    where: { id },
    include: { adSet: { include: { campaign: true } } },
  });
  if (!row) return res.status(404).json({ error: "Ad not found" });
  const allowed = await verifyClientAccess(req.user!, row.adSet.campaign.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  const body = req.body ?? {};
  const data: Record<string, unknown> = {};
  if (body.headline !== undefined) data.headline = body.headline;
  if (body.body !== undefined) data.body = body.body;
  if (body.cta !== undefined) data.cta = body.cta;
  if (body.destinationUrl !== undefined) data.destinationUrl = body.destinationUrl;
  if (body.creativeId !== undefined) data.creativeId = body.creativeId;
  if (body.platformAdId !== undefined) data.platformAdId = body.platformAdId;
  if (body.metrics !== undefined) data.metrics = body.metrics;
  if (body.status !== undefined && AD_STATUSES.includes(body.status)) data.status = body.status;
  const updated = await prisma.ad.update({
    where: { id },
    data: data as any,
  });
  res.json(updated);
});

/** DELETE /creatives/:id */
router.delete("/creatives/:id", requireWriteAccess, async (req, res) => {
  const id = req.params.id;
  const row = await prisma.ad.findUnique({
    where: { id },
    include: { adSet: { include: { campaign: true } } },
  });
  if (!row) return res.status(404).json({ error: "Ad not found" });
  const allowed = await verifyClientAccess(req.user!, row.adSet.campaign.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  await prisma.ad.delete({ where: { id } });
  res.json({ ok: true });
});

export { router as adCreativesRoutes };
