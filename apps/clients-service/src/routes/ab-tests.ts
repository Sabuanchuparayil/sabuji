import { Router } from "express";
import crypto from "crypto";
import type { ContentVariation } from "../generated/clients-client/client";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";
import { metricTrials, twoProportionZScore } from "../lib/ab-test-stats";

const router = Router({ mergeParams: true });

const MIN_TRIALS_FOR_SIGNIFICANCE = 100;
const Z_CRITICAL = 1.645; // ~one-sided 95% (best vs runner-up engagement rate)

function generateTestId(): string {
  return `abtest_${Date.now()}_${crypto.randomBytes(8).toString("hex")}`;
}

function summarizeTestGroup(testId: string, variants: ContentVariation[]) {
  const v0 = variants[0];
  return {
    testId,
    variantCount: variants.length,
    platform: v0?.platform,
    contentTheme: v0?.contentTheme,
    createdAt: v0?.createdAt,
    variants,
  };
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

  const platformStr = String(platform);

  let contentTheme = "A/B Test";
  let source: Awaited<ReturnType<typeof prisma.contentItem.findUnique>> = null;
  if (contentItemId) {
    const item = await prisma.contentItem.findUnique({ where: { id: contentItemId } });
    if (item && item.clientId === clientId) {
      source = item;
      contentTheme = item.contentTheme || contentTheme;
    }
  }

  const testId = generateTestId();

  const variants = await prisma.$transaction(async (tx) => {
    const created: Awaited<ReturnType<typeof tx.contentVariation.create>>[] = [];
    for (let index = 0; index < variantCaptions.length; index++) {
      const caption = String(variantCaptions[index]).slice(0, 5000);
      const draft = await tx.contentItem.create({
        data: {
          clientId,
          contentType: "post",
          platform: platformStr,
          title: `${contentTheme} · Variant ${index + 1}`,
          caption,
          contentTheme,
          cta: source?.cta ?? null,
          hashtags: source?.hashtags ?? [],
          imageUrl: source?.imageUrl ?? null,
          videoUrl: source?.videoUrl ?? null,
          status: "draft",
        },
      });
      const v = await tx.contentVariation.create({
        data: {
          clientId,
          contentItemId: draft.id,
          swipeSessionId: testId,
          variantIndex: index,
          caption,
          platform: platformStr,
          contentTheme,
          decision: "pending",
          cta: source?.cta ?? null,
          hashtags: source?.hashtags ?? [],
        },
      });
      created.push(v);
    }
    return created;
  });

  return res.status(201).json({
    testId,
    variants,
    message:
      "Each variant has its own draft calendar item so metrics can attach per variant after publishing.",
  });
});

/** GET /:clientId/ab-tests — list active and completed tests */
router.get("/", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const all = await prisma.contentVariation.findMany({
    where: {
      clientId,
      swipeSessionId: { startsWith: "abtest_" },
    },
    orderBy: { createdAt: "desc" },
    take: 500,
  });

  const grouped: Record<string, typeof all> = {};
  for (const v of all) {
    if (!grouped[v.swipeSessionId]) grouped[v.swipeSessionId] = [];
    grouped[v.swipeSessionId].push(v);
  }

  const activeTests = [] as ReturnType<typeof summarizeTestGroup>[];
  const completedTests = [] as ReturnType<typeof summarizeTestGroup>[];

  for (const [tid, variants] of Object.entries(grouped)) {
    const sorted = [...variants].sort((a, b) => a.variantIndex - b.variantIndex);
    const summary = summarizeTestGroup(tid, sorted);
    const allPending = sorted.every((v) => v.decision === "pending");
    if (allPending) activeTests.push(summary);
    else completedTests.push(summary);
  }

  activeTests.sort((a, b) => +new Date(b.createdAt ?? 0) - +new Date(a.createdAt ?? 0));
  completedTests.sort((a, b) => +new Date(b.createdAt ?? 0) - +new Date(a.createdAt ?? 0));

  return res.json({
    tests: activeTests,
    count: activeTests.length,
    completedTests,
    completedCount: completedTests.length,
  });
});

/** GET /:clientId/ab-tests/:testId/results — statistical results (define BEFORE /:testId) */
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
    const trials = metricTrials(totalReach, totalImpressions);

    return {
      variantId: v.id,
      variantIndex: v.variantIndex,
      caption: v.editedCaption || v.caption,
      decision: v.decision,
      totalImpressions,
      totalClicks,
      totalEngagements,
      totalReach,
      trials,
      engagementRate: Math.round(engagementRate * 100) / 100,
      ctr: Math.round(ctr * 100) / 100,
      hasData: vMetrics.length > 0,
    };
  });

  let significantWinner: string | null = null;
  let comparisonZ: number | null = null;
  const eligible = variantResults.filter((v) => v.trials >= MIN_TRIALS_FOR_SIGNIFICANCE);

  if (eligible.length >= 2) {
    const sorted = [...eligible].sort((a, b) => {
      const rA = a.trials > 0 ? a.totalEngagements / a.trials : 0;
      const rB = b.trials > 0 ? b.totalEngagements / b.trials : 0;
      return rB - rA;
    });
    const best = sorted[0];
    const second = sorted[1];
    const z = twoProportionZScore(best.totalEngagements, best.trials, second.totalEngagements, second.trials);
    comparisonZ = z;
    if (z != null && z > Z_CRITICAL) {
      significantWinner = best.variantId;
    }
  }

  const note =
    eligible.length < 2
      ? `Not enough data for a pooled z-test. Need at least ${MIN_TRIALS_FOR_SIGNIFICANCE} reach (or impressions if reach is missing) on at least 2 variants.`
      : significantWinner
        ? `Best vs runner-up: pooled z ≈ ${comparisonZ != null ? comparisonZ.toFixed(2) : "n/a"} (z > ${Z_CRITICAL} ≈ one-sided 95% for higher engagement rate; only two-proportion comparison, not a full multi-arm trial).`
        : comparisonZ != null
          ? `No clear winner yet (z ≈ ${comparisonZ.toFixed(2)}; need z > ${Z_CRITICAL} vs runner-up).`
          : "Could not compute z-score (e.g. identical rates or edge case).";

  return res.json({
    testId,
    variants: variantResults,
    significantWinner,
    comparisonZ,
    hasEnoughData: eligible.length >= 2,
    minTrials: MIN_TRIALS_FOR_SIGNIFICANCE,
    note,
  });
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
    if (winner.contentItemId) {
      promotedContent = await prisma.contentItem.update({
        where: { id: winner.contentItemId },
        data: {
          caption,
          title: winner.contentTheme,
          cta: winner.cta ?? undefined,
          hashtags: winner.hashtags ?? [],
          status: "approved",
        },
      });
    } else {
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
          status: "approved",
        },
      });

      await prisma.contentVariation.update({
        where: { id: winner.id },
        data: { contentItemId: promotedContent.id },
      });
    }
  }

  return res.json({
    testId,
    winnerId: variantId,
    status: "completed",
    promotedContent,
  });
});

export { router as abTestRoutes };
