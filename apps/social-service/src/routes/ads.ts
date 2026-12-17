import { svcLog} from "@sabuji/shared";
import { Router } from "express";
import { z } from "zod";
import { Prisma } from "../generated/social-client/client";
import { requireAuth, requireAgencyOrPortal, requireWriteAccess, requirePermission } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { verifyClientAccess } from "../lib/verify-client-access";
import { connectionForAdapter } from "../lib/adapter-connection";
import { ensureFreshConnection } from "../lib/ensure-fresh-connection";
import { ADS_PLATFORM_UNSUPPORTED, adLevelFor, getAdapter, supportsAdLaunch } from "../platforms";
import { mapAdObjective } from "../platforms/ad-objectives";
import { adSetsRoutes } from "./ad-sets";
import { adCreativesRoutes } from "./ad-creatives";

const router = Router();
router.use(requireAuth);
router.use(requireAgencyOrPortal);

const budgetSchema = z.object({
  daily: z.number().positive().optional(),
  lifetime: z.number().positive().optional(),
  currency: z.string().trim().min(3).max(8),
});

const createCampaignSchema = z.object({
  clientId: z.string().trim().min(1),
  connectionId: z.string().trim().min(1),
  name: z.string().trim().min(1).max(200),
  objective: z.string().trim().min(1).max(80),
  budget: budgetSchema.optional(),
  targeting: z.record(z.string(), z.unknown()).optional(),
  schedule: z.object({ startDate: z.string().min(1), endDate: z.string().min(1).optional() }).optional(),
});

const patchCampaignSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  objective: z.string().trim().min(1).max(80).optional(),
  budget: budgetSchema.optional(),
  targeting: z.record(z.string(), z.unknown()).optional(),
  schedule: z.object({ startDate: z.string().min(1), endDate: z.string().min(1).optional() }).nullable().optional(),
  status: z.enum(["draft", "pending_review", "active", "paused", "completed"]).optional(),
});

/** POST /ads/campaigns — create campaign (draft, editors only) */
router.post("/campaigns", requireWriteAccess, requirePermission("campaigns.create"), async (req, res) => {
  const parsed = createCampaignSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid campaign", code: "INVALID_BODY" });
  }
  const { clientId, connectionId, name, objective, budget, targeting, schedule } = parsed.data;
  const allowed = await verifyClientAccess(req.user!, clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  const conn = await prisma.platformConnection.findFirst({
    where: { id: connectionId, clientId },
  });
  if (!conn) return res.status(404).json({ error: "Connection not found" });
  if (!supportsAdLaunch(conn.platform)) return res.status(400).json(ADS_PLATFORM_UNSUPPORTED);
  const level = adLevelFor(conn.platform);
  const hasBudget = Boolean((budget?.daily && budget.daily > 0) || (budget?.lifetime && budget.lifetime > 0));
  if (level === "campaign" && !hasBudget) {
    return res.status(400).json({
      error: "A daily or lifetime budget is required",
      code: "BUDGET_REQUIRED",
    });
  }
  const campaign = await prisma.adCampaign.create({
    data: {
      clientId,
      connectionId,
      platform: conn.platform,
      name,
      objective: mapAdObjective(conn.platform, objective),
      budget: budget ?? { currency: "USD" },
      targeting: (targeting ?? {}) as Prisma.InputJsonValue,
      schedule: schedule ? (schedule as object) : undefined,
      status: "draft",
    },
  });
  res.status(201).json({ ...campaign, adLevel: level });
});

/** GET /ads/campaigns — list campaigns */
router.get("/campaigns", async (req, res) => {
  const clientId = req.query.clientId as string;
  if (!clientId) return res.status(400).json({ error: "clientId required" });
  const allowedList = await verifyClientAccess(req.user!, clientId);
  if (!allowedList) return res.status(403).json({ error: "Forbidden" });
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 50));
  const skip = (page - 1) * limit;
  const [list, total] = await Promise.all([
    prisma.adCampaign.findMany({
      where: { clientId },
      orderBy: { createdAt: "desc" },
      include: { connection: { select: { platform: true, accountName: true } }, adSets: { include: { _count: { select: { ads: true } } } } },
      take: limit,
      skip,
    }),
    prisma.adCampaign.count({ where: { clientId } }),
  ]);
  res.json({ items: list, total, page, limit });
});

/** GET /ads/campaigns/workspace — all campaigns for JWT agency (or all for platform admin) */
router.get("/campaigns/workspace", async (req, res) => {
  const user = req.user!;
  if (!user.agencyId && !user.isPlatformAdmin) {
    return res.status(403).json({ error: "Agency membership required" });
  }
  const where = user.isPlatformAdmin ? {} : { connection: { agencyId: user.agencyId! } };
  const list = await prisma.adCampaign.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    take: 500,
    include: {
      connection: { select: { clientId: true, platform: true, accountName: true, accountHandle: true } },
      adSets: { include: { _count: { select: { ads: true } } } },
    },
  });
  res.json({ items: list });
});

/** GET /ads/campaigns/:id — single campaign with ad sets and ads */
router.get("/campaigns/:id", async (req, res) => {
  const id = req.params.id;
  const campaign = await prisma.adCampaign.findUnique({
    where: { id },
    include: {
      connection: { select: { id: true, platform: true, accountName: true, accountHandle: true } },
      adSets: {
        orderBy: { createdAt: "asc" },
        include: { ads: { orderBy: { createdAt: "asc" } } },
      },
    },
  });
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });
  const allowed = await verifyClientAccess(req.user!, campaign.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  res.json(campaign);
});

/** PATCH /ads/campaigns/:id — update campaign (editors only) */
router.patch("/campaigns/:id", requireWriteAccess, async (req, res) => {
  const id = req.params.id;
  const campaign = await prisma.adCampaign.findUnique({ where: { id }, include: { connection: true } });
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });
  const allowedPatch = await verifyClientAccess(req.user!, campaign.clientId);
  if (!allowedPatch) return res.status(403).json({ error: "Forbidden" });
  const parsed = patchCampaignSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid campaign", code: "INVALID_BODY" });
  }
  const body = parsed.data;
  const remoteBudget = Boolean(body.budget && (body.budget.daily !== undefined || body.budget.lifetime !== undefined));
  if (campaign.platformCampaignId && campaign.connection && (body.name !== undefined || remoteBudget)) {
    const adapter = getAdapter(campaign.platform);
    if (adapter?.updateCampaign) {
      try {
        const fresh = await ensureFreshConnection(campaign.connection);
        await adapter.updateCampaign(connectionForAdapter(fresh), campaign.platformCampaignId, {
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(remoteBudget && body.budget ? { budget: body.budget } : {}),
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Campaign update failed";
        svcLog.warn("[ads/patch] platform update failed:", message);
        return res.status(502).json({ error: message, code: "UPDATE_FAILED" });
      }
    }
  }
  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = body.name;
  if (body.objective !== undefined) data.objective = mapAdObjective(campaign.platform ?? "", body.objective);
  if (body.budget !== undefined) data.budget = body.budget;
  if (body.targeting !== undefined) data.targeting = body.targeting;
  if (body.schedule !== undefined) data.schedule = body.schedule;
  if (body.status !== undefined) data.status = body.status;
  const updated = await prisma.adCampaign.update({
    where: { id },
    data: data as any,
  });
  res.json(updated);
});

/** POST /ads/campaigns/:id/launch — request campaign launch (editors only). Creates approval request; brand must approve before actual launch. */
router.post("/campaigns/:id/launch", requireWriteAccess, requirePermission("campaigns.launch"), async (req, res) => {
  const id = req.params.id;
  const campaign = await prisma.adCampaign.findUnique({ where: { id }, include: { connection: true } });
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });
  const allowedLaunch = await verifyClientAccess(req.user!, campaign.clientId);
  if (!allowedLaunch) return res.status(403).json({ error: "Forbidden" });
  if (campaign.status !== "draft" && campaign.status !== "paused") {
    return res.status(400).json({ error: "Campaign must be draft or paused to launch" });
  }
  if (!supportsAdLaunch(campaign.platform)) return res.status(400).json(ADS_PLATFORM_UNSUPPORTED);
  const userId = req.user!.sub ?? req.user!.id;
  if (!userId) return res.status(401).json({ error: "User ID missing from session" });
  const { internalFetch } = await import("../lib/internal-fetch");
  const { getServiceUrl } = await import("../lib/env");
  const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
  const approvalRes = await internalFetch(`${clientsUrl}/internal/approvals/create`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      clientId: campaign.clientId,
      campaignId: id,
      type: "campaign_launch",
      requestedBy: userId,
    }),
  });
  if (!approvalRes.ok) {
    const err = await approvalRes.json().catch(() => ({}));
    return res.status(approvalRes.status).json({ error: (err as { error?: string }).error ?? "Failed to create approval request" });
  }
  const approvalRequest = (await approvalRes.json()) as { id: string };
  await prisma.adCampaign.update({
    where: { id },
    data: { status: "pending_review" },
  });
  res.json({ ok: true, status: "pending_review", approvalRequestId: approvalRequest.id });
});

/** POST /ads/campaigns/:id/pause — pause campaign (editors only) */
router.post("/campaigns/:id/pause", requireWriteAccess, async (req, res) => {
  const id = req.params.id;
  const campaign = await prisma.adCampaign.findUnique({ where: { id }, include: { connection: true } });
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });
  const allowedPause = await verifyClientAccess(req.user!, campaign.clientId);
  if (!allowedPause) return res.status(403).json({ error: "Forbidden" });
  if (campaign.platformCampaignId) {
    const adapter = getAdapter(campaign.platform);
    if (adapter?.pauseCampaign) {
      try {
        const fresh = await ensureFreshConnection(campaign.connection);
        await adapter.pauseCampaign(connectionForAdapter(fresh), campaign.platformCampaignId);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Pause failed";
        svcLog.warn("[ads/pause] platform pause failed:", message);
        return res.status(502).json({ error: message, code: "PAUSE_FAILED" });
      }
    }
  }
  await prisma.adCampaign.update({
    where: { id },
    data: { status: "paused" },
  });
  res.json({ ok: true });
});

/** GET /ads/campaigns/:id/insights — campaign metrics (Meta adapter when available; else cached platformData) */
router.get("/campaigns/:id/insights", async (req, res) => {
  const id = req.params.id;
  const campaign = await prisma.adCampaign.findUnique({ where: { id }, include: { connection: true } });
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });
  const allowedInsights = await verifyClientAccess(req.user!, campaign.clientId);
  if (!allowedInsights) return res.status(403).json({ error: "Forbidden" });
  const pd =
    campaign.platformData && typeof campaign.platformData === "object"
      ? (campaign.platformData as Record<string, unknown>)
      : {};
  const fromCache = {
    impressions: Number(pd.insightsImpressions ?? 0) || 0,
    reach: Number(pd.insightsReach ?? 0) || 0,
    spend: Number(pd.insightsSpend ?? 0) || 0,
    clicks: Number(pd.insightsClicks ?? 0) || 0,
    conversions: Number(pd.insightsConversions ?? 0) || 0,
    lastSyncedAt: pd.lastSyncedAt ?? null,
    source: "cache" as const,
  };
  if (!campaign.platformCampaignId) {
    return res.json({ ...fromCache, message: "Campaign not linked to platform yet" });
  }
  const adapter = campaign.platform ? getAdapter(campaign.platform) : null;
  if (adapter?.getCampaignInsights) {
    try {
      const conn = connectionForAdapter(campaign.connection);
      const ci = await adapter.getCampaignInsights(conn, campaign.platformCampaignId);
      return res.json({
        impressions: ci.impressions,
        reach: ci.reach,
        spend: ci.spend,
        clicks: ci.clicks,
        conversions: ci.conversions ?? 0,
        platformCampaignId: ci.platformCampaignId,
        fetchedAt: ci.fetchedAt instanceof Date ? ci.fetchedAt.toISOString() : String(ci.fetchedAt),
        source: "live",
      });
    } catch (e) {
      svcLog.warn("[ads/insights] live fetch failed:", e instanceof Error ? e.message : e);
      return res.json({
        ...fromCache,
        source: "cache",
        message: "Live insights unavailable; showing last synced values if any",
      });
    }
  }
  return res.json({
    ...fromCache,
    source: "cache",
    message: "No insights adapter for this platform; run ad sync or connect Meta",
  });
});

router.use(adSetsRoutes);
router.use(adCreativesRoutes);

export { router as adsRoutes };
