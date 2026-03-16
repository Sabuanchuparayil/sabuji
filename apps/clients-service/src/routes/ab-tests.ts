import { Router } from "express";
import crypto from "crypto";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";

const router = Router({ mergeParams: true });

function generateTestId(): string {
  return `abtest_${Date.now()}_${crypto.randomBytes(8).toString("hex")}`;
}

/** POST /:clientId/ab-tests — create an A/B test */
router.post("/", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) {
    return res.status(403).json({ error: "Only agency editors can create A/B tests" });
  }

  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const { contentItemId, variantCaptions, platform } = req.body ?? {};

  if (!Array.isArray(variantCaptions) || variantCaptions.length < 2 || variantCaptions.length > 4) {
    return res.status(400).json({ error: "variantCaptions must be an array of 2-4 strings" });
  }
  if (!platform) {
    return res.status(400).json({ error: "platform is required" });
  }

  let contentTheme = "A/B Test";
  if (contentItemId) {
    const item = await prisma.contentItem.findUnique({ where: { id: contentItemId } });
    if (item && item.clientId === clientId) {
      contentTheme = item.contentTheme || contentTheme;
    }
  }

  const testId = generateTestId();

  const variants = await Promise.all(
    variantCaptions.map((caption: string, index: number) =>
      prisma.contentVariation.create({
        data: {
          clientId,
          contentItemId: contentItemId ?? null,
          swipeSessionId: testId,
          variantIndex: index,
          caption: String(caption).slice(0, 5000),
          platform,
          contentTheme,
          decision: "pending",
        },
      })
    )
  );

  return res.status(201).json({ testId, variants });
});

/** GET /:clientId/ab-tests — list active tests */
router.get("/", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const pendingVariations = await prisma.contentVariation.findMany({
    where: {
      clientId,
      decision: "pending",
      swipeSessionId: { startsWith: "abtest_" },
    },
    orderBy: { createdAt: "desc" },
  });

  const grouped: Record<string, typeof pendingVariations> = {};
  for (const v of pendingVariations) {
    if (!grouped[v.swipeSessionId]) grouped[v.swipeSessionId] = [];
    grouped[v.swipeSessionId].push(v);
  }

  const tests = Object.entries(grouped).map(([testId, variants]) => ({
    testId,
    variantCount: variants.length,
    platform: variants[0]?.platform,
    contentTheme: variants[0]?.contentTheme,
    createdAt: variants[0]?.createdAt,
    variants,
  }));

  return res.json({ tests, count: tests.length });
});

/** GET /:clientId/ab-tests/:testId — get test details */
router.get("/:testId", async (req: any, res) => {
  const { clientId, testId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const variants = await prisma.contentVariation.findMany({
    where: { clientId, swipeSessionId: testId },
    orderBy: { variantIndex: "asc" },
  });

  if (variants.length === 0) {
    return res.status(404).json({ error: "A/B test not found" });
  }

  const contentItemIds = [...new Set(variants.map((v) => v.contentItemId).filter(Boolean))] as string[];
  const metrics = contentItemIds.length > 0
    ? await prisma.contentMetric.findMany({
        where: { contentId: { in: contentItemIds } },
      })
    : [];

  const metricsByContent: Record<string, typeof metrics> = {};
  for (const m of metrics) {
    if (!metricsByContent[m.contentId]) metricsByContent[m.contentId] = [];
    metricsByContent[m.contentId].push(m);
  }

  const variantsWithMetrics = variants.map((v) => ({
    ...v,
    metrics: v.contentItemId ? metricsByContent[v.contentItemId] ?? [] : [],
  }));

  const hasWinner = variants.some((v) => v.decision === "approved");

  return res.json({
    testId,
    status: hasWinner ? "completed" : "active",
    variants: variantsWithMetrics,
    variantCount: variants.length,
  });
});

/** POST /:clientId/ab-tests/:testId/winner — select a winner */
router.post("/:testId/winner", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) {
    return res.status(403).json({ error: "Only agency editors can select A/B test winners" });
  }

  const { clientId, testId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const { variantId, autoPublish } = req.body ?? {};
  if (!variantId) {
    return res.status(400).json({ error: "variantId is required" });
  }

  const variants = await prisma.contentVariation.findMany({
    where: { clientId, swipeSessionId: testId },
  });

  if (variants.length === 0) {
    return res.status(404).json({ error: "A/B test not found" });
  }

  const winner = variants.find((v) => v.id === variantId);
  if (!winner) {
    return res.status(400).json({ error: "variantId does not belong to this test" });
  }

  const now = new Date();
  await Promise.all(
    variants.map((v) =>
      prisma.contentVariation.update({
        where: { id: v.id },
        data: {
          decision: v.id === variantId ? "approved" : "rejected",
          decidedAt: now,
          decidedBy: req.user.sub,
        },
      })
    )
  );

  let promotedContent = null;
  if (autoPublish) {
    const caption = winner.editedCaption || winner.caption;
    promotedContent = await prisma.contentItem.create({
      data: {
        clientId,
        contentType: "post",
        platform: winner.platform,
        title: winner.contentTheme,
        caption,
        contentTheme: winner.contentTheme,
        cta: winner.cta,
        hashtags: winner.hashtags,
      },
    });

    await prisma.contentVariation.update({
      where: { id: winner.id },
      data: { contentItemId: promotedContent.id },
    });
  }

  return res.json({
    testId,
    winnerId: variantId,
    status: "completed",
    promotedContent,
  });
});

/** GET /:clientId/ab-tests/:testId/results — statistical results */
router.get("/:testId/results", async (req: any, res) => {
  const { clientId, testId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const variants = await prisma.contentVariation.findMany({
    where: { clientId, swipeSessionId: testId },
    orderBy: { variantIndex: "asc" },
  });

  if (variants.length === 0) {
    return res.status(404).json({ error: "A/B test not found" });
  }

  const contentItemIds = [...new Set(variants.map((v) => v.contentItemId).filter(Boolean))] as string[];
  const metrics = contentItemIds.length > 0
    ? await prisma.contentMetric.findMany({
        where: { contentId: { in: contentItemIds } },
      })
    : [];

  const metricsByContent: Record<string, typeof metrics> = {};
  for (const m of metrics) {
    if (!metricsByContent[m.contentId]) metricsByContent[m.contentId] = [];
    metricsByContent[m.contentId].push(m);
  }

  const variantResults = variants.map((v) => {
    const vMetrics = v.contentItemId ? metricsByContent[v.contentItemId] ?? [] : [];
    const totalImpressions = vMetrics.reduce((sum, m) => sum + m.impressions, 0);
    const totalClicks = vMetrics.reduce((sum, m) => sum + m.clicks, 0);
    const totalEngagements = vMetrics.reduce(
      (sum, m) => sum + m.likes + m.comments + m.shares + m.saves,
      0
    );
    const totalReach = vMetrics.reduce((sum, m) => sum + m.reach, 0);

    const engagementRate = totalReach > 0 ? (totalEngagements / totalReach) * 100 : 0;
    const ctr = totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0;

    return {
      variantId: v.id,
      variantIndex: v.variantIndex,
      caption: v.editedCaption || v.caption,
      decision: v.decision,
      totalImpressions,
      totalClicks,
      totalEngagements,
      totalReach,
      engagementRate: Math.round(engagementRate * 100) / 100,
      ctr: Math.round(ctr * 100) / 100,
      hasData: vMetrics.length > 0,
    };
  });

  // Simplified significance: >20% difference with >100 impressions
  let significantWinner: string | null = null;
  const withData = variantResults.filter((v) => v.totalImpressions > 100);
  if (withData.length >= 2) {
    const sorted = [...withData].sort((a, b) => b.engagementRate - a.engagementRate);
    const best = sorted[0];
    const secondBest = sorted[1];
    if (secondBest.engagementRate > 0) {
      const diff = (best.engagementRate - secondBest.engagementRate) / secondBest.engagementRate;
      if (diff > 0.2) {
        significantWinner = best.variantId;
      }
    }
  }

  return res.json({
    testId,
    variants: variantResults,
    significantWinner,
    hasEnoughData: withData.length >= 2,
    note: withData.length < 2
      ? "Not enough data to determine significance. Need >100 impressions on at least 2 variants."
      : significantWinner
        ? "A statistically significant winner was found (>20% engagement rate difference)."
        : "No statistically significant winner yet.",
  });
});

export { router as abTestRoutes };
