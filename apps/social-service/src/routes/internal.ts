import { svcLog} from "@sabuji/shared";
import { Router } from "express";
import { prisma } from "../lib/db";
import { addPublishJob } from "../lib/queue";
import { addTrendJob } from "../lib/queue";
import { addAdSyncJob } from "../lib/queue";
import { mapAdObjective } from "../platforms/ad-objectives";
import { ensureFreshConnection } from "../lib/ensure-fresh-connection";
import { monitoringRoutes } from "./monitoring";
import { runMentionPoll } from "../lib/mention-poller";

const router = Router();

router.use(monitoringRoutes);

/** POST /internal/mentions/poll — body: { keywords: PollKeyword[] } */
router.post("/mentions/poll", async (req, res) => {
  const { keywords } = req.body ?? {};
  if (!Array.isArray(keywords)) {
    return res.status(400).json({ error: "keywords array required" });
  }
  try {
    const result = await runMentionPoll(keywords);
    return res.json(result);
  } catch (e) {
    svcLog.error("[internal/mentions/poll]", e);
    return res.status(500).json({ error: "poll failed" });
  }
});

/** GET /internal/trends/:clientId — internal: get latest trends for strategy */
router.get("/trends/:clientId", async (req, res) => {
  const clientId = req.params.clientId;
  const platform = (req.query.platform as string) || "instagram";
  const latest = await prisma.trendReport.findFirst({
    where: { clientId, platform, expiresAt: { gt: new Date() } },
    orderBy: { fetchedAt: "desc" },
  });
  if (!latest) {
    return res.json({ trendingHashtags: [], trendingTopics: [], contentFormatTrends: [], audienceBehaviorInsights: [], competitorMoves: [], recommendations: [], confidence: 0 });
  }
  const data = latest.data as Record<string, unknown>;
  res.json({
    trendingHashtags: Array.isArray(data.trendingHashtags) ? data.trendingHashtags : [],
    trendingTopics: Array.isArray(data.trendingTopics) ? data.trendingTopics : [],
    contentFormatTrends: Array.isArray(data.contentFormatTrends) ? data.contentFormatTrends : [],
    audienceBehaviorInsights: Array.isArray(data.audienceBehaviorInsights) ? data.audienceBehaviorInsights : [],
    competitorMoves: Array.isArray(data.competitorMoves) ? data.competitorMoves : [],
    recommendations: Array.isArray(data.recommendations) ? data.recommendations : [],
    confidence: typeof data.confidence === "number" ? data.confidence : 0,
  });
});

/** POST /internal/release-publish — called by Clients service when approval is granted. Queues publish job for content. */
router.post("/release-publish", async (req, res) => {
  const body = req.body ?? {};
  const contentId = body.contentId ?? req.query.contentId;
  if (!contentId) return res.status(400).json({ error: "contentId required" });
  const job = await prisma.publishJob.findFirst({
    where: { contentItemId: contentId, status: "awaiting_approval" },
    orderBy: { createdAt: "desc" },
  });
  if (!job) return res.status(404).json({ error: "No awaiting-approval job found for this content" });
  await prisma.publishJob.update({ where: { id: job.id }, data: { status: "queued" } });
  const delay = job.scheduledFor ? Math.max(0, new Date(job.scheduledFor).getTime() - Date.now()) : 0;
  await addPublishJob(job.id, delay > 0 ? { delay } : undefined);
  return res.json({ jobId: job.id, status: "queued" });
});

/** POST /internal/ads/campaigns/:id/launch — called by Clients service when campaign_launch approval is granted. Performs actual platform launch. */
router.post("/ads/campaigns/:id/launch", async (req, res) => {
  const id = req.params.id;
  const idempotencyKey = req.headers["x-idempotency-key"] as string | undefined;

  if (!idempotencyKey) {
    return res.status(400).json({
      error: "Missing idempotency key",
      detail: "The x-idempotency-key header is required to prevent duplicate campaign launches.",
      code: "MISSING_IDEMPOTENCY_KEY",
    });
  }

  // Check for existing launch attempt with this idempotency key
  const existingAttempt = await prisma.campaignLaunchAttempt.findUnique({
    where: { idempotencyKey },
  });

  if (existingAttempt) {
    if (existingAttempt.campaignId !== id) {
      return res.status(409).json({
        error: "Idempotency key conflict",
        detail: `This idempotency key was used for a different campaign (${existingAttempt.campaignId}). Use a unique key per campaign.`,
        code: "IDEMPOTENCY_KEY_CONFLICT",
      });
    }
    if (existingAttempt.status === "completed") {
      svcLog.info(`[ads/launch] Returning cached result for idempotency key ${idempotencyKey}`);
      return res.json({
        ok: true,
        platformCampaignId: existingAttempt.platformCampaignId,
        cached: true,
        adSetsCreated: (existingAttempt.platformAdSetIds as string[])?.length ?? 0,
        adsCreated: (existingAttempt.platformAdIds as string[])?.length ?? 0,
      });
    }
    if (existingAttempt.status === "failed") {
      return res.status(400).json({
        error: "Previous launch attempt failed",
        detail: existingAttempt.errorMessage,
        attemptId: existingAttempt.id,
        code: "PREVIOUS_ATTEMPT_FAILED",
      });
    }
    if (existingAttempt.status === "pending") {
      return res.status(409).json({
        error: "Launch already in progress",
        attemptId: existingAttempt.id,
        code: "LAUNCH_IN_PROGRESS",
      });
    }
    return res.status(500).json({
      error: "Unexpected launch attempt state",
      detail: `Launch attempt has unrecognized status: ${existingAttempt.status}`,
      attemptId: existingAttempt.id,
      code: "UNEXPECTED_ATTEMPT_STATUS",
    });
  }

  const campaign = await prisma.adCampaign.findUnique({
    where: { id },
    include: {
      connection: true,
      adSets: { include: { ads: true } },
    },
  });
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });
  if (campaign.status !== "pending_review") {
    return res.status(400).json({ error: "Campaign must be pending_review to launch via approval" });
  }

  // Check if campaign was already launched (has platformCampaignId)
  if (campaign.platformCampaignId) {
    svcLog.info(`[ads/launch] Campaign ${id} already has platformCampaignId ${campaign.platformCampaignId}`);
    return res.json({
      ok: true,
      platformCampaignId: campaign.platformCampaignId,
      cached: true,
      message: "Campaign was already launched",
    });
  }

  // BLOCKER GUARD: Validate adAccountId exists for Meta platforms
  const metaPlatforms = ["meta", "facebook", "instagram"];
  const isMeta = metaPlatforms.includes(campaign.platform.toLowerCase());
  const connMeta = campaign.connection.metadata as Record<string, unknown> | null;
  const platformKey = campaign.platform.toLowerCase();
  if (platformKey === "google_ads" && (typeof connMeta?.customerId !== "string" || !connMeta.customerId.trim())) {
    return res.status(400).json({
      error: "Google Ads customer not selected",
      detail: "Choose a Google Ads customer on this connection before launching.",
      code: "MISSING_AD_ACCOUNT",
    });
  }
  if (platformKey === "tiktok_ads" && (typeof connMeta?.advertiserId !== "string" || !connMeta.advertiserId.trim())) {
    return res.status(400).json({
      error: "TikTok advertiser not selected",
      detail: "Choose a TikTok advertiser on this connection before launching.",
      code: "MISSING_AD_ACCOUNT",
    });
  }
  if (isMeta) {
    const adAccountId = connMeta?.adAccountId;
    if (!adAccountId) {
      svcLog.warn(`[ads/launch] Campaign ${id} blocked: no adAccountId on connection ${campaign.connectionId}`);
      return res.status(400).json({
        error: "Ad Account not configured",
        detail: "This connection does not have a Meta Ad Account linked. Please reconnect Facebook with ads_management permission, or select an Ad Account in connection settings.",
        code: "MISSING_AD_ACCOUNT",
      });
    }
  }

  const platforms = await import("../platforms");
  const adapter = platforms.getAdapter(campaign.platform);
  if (!adapter || !platforms.supportsAdLaunch(campaign.platform)) {
    return res.status(400).json(platforms.ADS_PLATFORM_UNSUPPORTED);
  }
  if (platforms.adLevelFor(campaign.platform) === "campaign") {
    const budget = campaign.budget && typeof campaign.budget === "object" ? (campaign.budget as { daily?: unknown; lifetime?: unknown }) : {};
    const hasBudget = (typeof budget.daily === "number" && budget.daily > 0) || (typeof budget.lifetime === "number" && budget.lifetime > 0);
    if (!hasBudget) {
      return res.status(400).json({
        error: "A daily or lifetime budget is required before launch",
        code: "BUDGET_REQUIRED",
      });
    }
  }

  let liveConnection = campaign.connection;
  try {
    liveConnection = await ensureFreshConnection(campaign.connection);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Token refresh failed";
    return res.status(502).json({ error: message, code: "TOKEN_REFRESH_FAILED" });
  }

  // Create launch attempt record for idempotency (handle race condition on unique constraint)
  let launchAttempt;
  try {
    launchAttempt = await prisma.campaignLaunchAttempt.create({
      data: {
        campaignId: id,
        idempotencyKey,
        status: "pending",
        attemptNumber: 1,
      },
    });
  } catch (e: any) {
    if (e?.code === "P2002") {
      return res.status(409).json({
        error: "Launch already in progress",
        detail: "A concurrent request with the same idempotency key is being processed.",
        code: "LAUNCH_IN_PROGRESS",
      });
    }
    svcLog.error(`[ads/launch] Failed to create launch attempt for campaign ${id}:`, e);
    return res.status(500).json({
      error: "Failed to initialize launch",
      detail: e instanceof Error ? e.message : "Database error while creating launch attempt.",
      code: "LAUNCH_INIT_FAILED",
    });
  }

  try {
    const { decrypt } = await import("../lib/encryption");
    const connForAdapter = {
      ...liveConnection,
      accessToken: decrypt(liveConnection.accessToken),
      refreshToken: liveConnection.refreshToken ? decrypt(liveConnection.refreshToken) : null,
    };

    // Step 1: Create the campaign on the platform (starts PAUSED)
    const campaignResult = await (adapter as any).createCampaign(connForAdapter, {
      name: campaign.name,
      objective: mapAdObjective(campaign.platform, campaign.objective),
      budget: campaign.budget as any,
      targeting: campaign.targeting as any,
      schedule: campaign.schedule as any,
    });
    const platformCampaignId = campaignResult.platformCampaignId;

    // Track created platform IDs for the response
    const createdAdSets: Array<{ localId: string; platformId: string }> = [];
    const createdAds: Array<{ localId: string; platformId: string; creativeId?: string }> = [];

    // Step 2: Build the pyramid (AdSet → AdCreative → Ad) for Meta
    if (isMeta && campaign.adSets.length > 0) {
      const pageId = (campaign.connection.metadata as Record<string, unknown> | null)?.pageId as string | undefined;
      const instagramActorId = (campaign.connection.metadata as Record<string, unknown> | null)?.instagramBusinessAccountId as string | undefined;

      if (!pageId) {
        await prisma.campaignLaunchAttempt.update({
          where: { id: launchAttempt.id },
          data: { status: "failed", errorMessage: "Facebook Page ID not found in connection metadata. Reconnect your Facebook page.", completedAt: new Date() },
        });
        return res.status(400).json({
          error: "Facebook Page ID not configured",
          detail: "Ad creatives require a Facebook Page ID. Ensure your connection has a linked Facebook Page.",
          code: "MISSING_PAGE_ID",
        });
      }

      for (const adSet of campaign.adSets) {
        // Parse targeting from adSet or fall back to campaign targeting with validation
        const rawAdSetTargeting = adSet.targeting && typeof adSet.targeting === "object" ? adSet.targeting : null;
        const rawCampaignTargeting = campaign.targeting && typeof campaign.targeting === "object" ? campaign.targeting : null;
        const adSetTargeting = (rawAdSetTargeting ?? rawCampaignTargeting ?? {}) as Record<string, unknown>;
        const adSetBudget = (adSet.budget && typeof adSet.budget === "object" ? adSet.budget : {}) as Record<string, unknown>;

        // Validate and extract targeting fields with proper type guards
        const extractGeoLocations = (): { countries?: string[] } => {
          const geo = adSetTargeting.geoLocations;
          if (geo && typeof geo === "object") {
            const geoObj = geo as Record<string, unknown>;
            const countries = Array.isArray(geoObj.countries) ? geoObj.countries.filter((c): c is string => typeof c === "string") : undefined;
            return countries?.length ? { countries } : { countries: ["US"] };
          }
          return { countries: ["US"] };
        };

        const extractNumber = (key: string, defaultVal: number): number => {
          const val = adSetTargeting[key];
          return typeof val === "number" && !isNaN(val) ? val : defaultVal;
        };

        const extractNumberArray = (key: string): number[] | undefined => {
          const val = adSetTargeting[key];
          return Array.isArray(val) ? val.filter((n): n is number => typeof n === "number") : undefined;
        };

        const extractObjectArray = (key: string): Array<{ id: string; name?: string }> | undefined => {
          const val = adSetTargeting[key];
          if (!Array.isArray(val) || val.length === 0) return undefined;
          return val.filter((item): item is { id: string; name?: string } =>
            item && typeof item === "object" && typeof (item as Record<string, unknown>).id === "string"
          );
        };

        const extractStringArray = (key: string): string[] | undefined => {
          const val = adSetTargeting[key];
          if (!Array.isArray(val) || val.length === 0) return undefined;
          const filtered = val.filter((s): s is string => typeof s === "string");
          return filtered.length > 0 ? filtered : undefined;
        };

        const extractString = (key: string, defaultVal: string): string => {
          const val = adSetTargeting[key];
          return typeof val === "string" && val.trim() ? val : defaultVal;
        };

        // Determine publisher platforms with proper empty array handling
        const rawPlatforms = extractStringArray("publisherPlatforms");
        const defaultPlatforms = campaign.platform === "instagram" ? ["instagram"] : ["facebook", "instagram"];
        const publisherPlatforms = rawPlatforms ?? defaultPlatforms;

        // Create AdSet on Meta
        if ((adapter as any).createAdSet) {
          const adSetPayload = {
            name: adSet.name,
            campaignId: platformCampaignId,
            targeting: {
              geoLocations: extractGeoLocations(),
              ageMin: extractNumber("ageMin", 18),
              ageMax: extractNumber("ageMax", 65),
              genders: extractNumberArray("genders"),
              interests: extractObjectArray("interests"),
              behaviors: extractObjectArray("behaviors"),
              customAudiences: extractObjectArray("customAudiences"),
              publisherPlatforms,
            },
            optimizationGoal: extractString("optimizationGoal", "REACH"),
            billingEvent: extractString("billingEvent", "IMPRESSIONS"),
            dailyBudget: typeof adSetBudget.daily === "number" ? adSetBudget.daily : (typeof (campaign.budget as Record<string, unknown>)?.daily === "number" ? (campaign.budget as Record<string, unknown>).daily as number : undefined),
            lifetimeBudget: typeof adSetBudget.lifetime === "number" ? adSetBudget.lifetime : (typeof (campaign.budget as Record<string, unknown>)?.lifetime === "number" ? (campaign.budget as Record<string, unknown>).lifetime as number : undefined),
            status: "PAUSED",
          };

          const adSetResult = await (adapter as any).createAdSet(connForAdapter, adSetPayload);
          createdAdSets.push({ localId: adSet.id, platformId: adSetResult.platformAdSetId });

          // Update local adSet with platform ID (stays paused until campaign activates it)
          await prisma.adSet.update({
            where: { id: adSet.id },
            data: { platformAdSetId: adSetResult.platformAdSetId, status: "paused" },
          });

          // Create Ads within this AdSet
          for (const ad of adSet.ads) {
            if ((adapter as any).createAdCreative && (adapter as any).createAd) {
              // Build ad creative
              const creativePayload: any = {
                name: `${ad.headline ?? adSet.name} Creative`,
                objectStorySpec: {
                  pageId,
                  instagramActorId: campaign.platform === "instagram" ? instagramActorId : undefined,
                  linkData: ad.destinationUrl ? {
                    link: ad.destinationUrl,
                    message: ad.body ?? "",
                    name: ad.headline ?? "",
                    callToAction: ad.cta ? { type: ad.cta.toUpperCase().replace(/ /g, "_"), value: { link: ad.destinationUrl } } : undefined,
                  } : undefined,
                },
              };

              const creativeResult = await (adapter as any).createAdCreative(connForAdapter, creativePayload);

              // Create the Ad
              const adPayload = {
                name: ad.headline ?? `Ad ${ad.id.slice(0, 8)}`,
                adSetId: adSetResult.platformAdSetId,
                creativeId: creativeResult.platformCreativeId,
                status: "PAUSED",
              };

              const adResult = await (adapter as any).createAd(connForAdapter, adPayload);
              createdAds.push({
                localId: ad.id,
                platformId: adResult.platformAdId,
                creativeId: creativeResult.platformCreativeId,
              });

              // Update local ad with platform ID (stays paused until campaign activates it)
              await prisma.ad.update({
                where: { id: ad.id },
                data: { platformAdId: adResult.platformAdId, status: "paused" },
              });
            }
          }
        }
      }
    }

    // Step 3: Activate the campaign and its children on the platform
    if ((adapter as any).activateCampaign) {
      await (adapter as any).activateCampaign(connForAdapter, platformCampaignId);
    }

    // Activate ad sets and ads on Meta (campaign activation alone doesn't cascade)
    if (isMeta && (adapter as any).updateAdSet && (adapter as any).updateAd) {
      for (const adSetInfo of createdAdSets) {
        await (adapter as any).updateAdSet(connForAdapter, adSetInfo.platformId, { status: "ACTIVE" });
      }
      for (const adInfo of createdAds) {
        await (adapter as any).updateAd(connForAdapter, adInfo.platformId, { status: "ACTIVE" });
      }
    }

    // Update local campaign status
    await prisma.adCampaign.update({
      where: { id },
      data: {
        status: "active",
        platformCampaignId,
        platformData: {
          ...(campaignResult.platformData ?? {}),
          launchedAt: new Date().toISOString(),
          adSetsCreated: createdAdSets.length,
          adsCreated: createdAds.length,
        },
      },
    });

    // Update local ad sets and ads to active now that platform activation succeeded
    if (createdAdSets.length > 0) {
      await prisma.adSet.updateMany({
        where: { id: { in: createdAdSets.map((s) => s.localId) } },
        data: { status: "active" },
      });
    }
    if (createdAds.length > 0) {
      await prisma.ad.updateMany({
        where: { id: { in: createdAds.map((a) => a.localId) } },
        data: { status: "active" },
      });
    }

    // Enqueue sync job for metrics
    await addAdSyncJob(id).catch((e) => svcLog.warn("[ads] ad-sync enqueue:", e));

    // Mark launch attempt as completed
    await prisma.campaignLaunchAttempt.update({
      where: { id: launchAttempt.id },
      data: {
        status: "completed",
        platformCampaignId,
        platformAdSetIds: createdAdSets.map((s) => s.platformId),
        platformAdIds: createdAds.map((a) => a.platformId),
        completedAt: new Date(),
      },
    });

    const adLevel = platforms.adLevelFor(campaign.platform);
    return res.json({
      ok: true,
      platformCampaignId,
      adLevel,
      adSetsCreated: createdAdSets.length,
      adsCreated: createdAds.length,
      details: { adSets: createdAdSets, ads: createdAds },
      message:
        adLevel === "campaign"
          ? "Campaign launched. Ad groups and creatives are managed in the platform's own ads manager."
          : undefined,
      attemptId: launchAttempt.id,
    });
  } catch (e) {
    const errorMessage = e instanceof Error ? e.message : "Launch failed";
    svcLog.error(`[ads/launch] Campaign ${id} failed:`, e);

    // Mark launch attempt as failed
    await prisma.campaignLaunchAttempt.update({
      where: { id: launchAttempt.id },
      data: {
        status: "failed",
        errorMessage,
        completedAt: new Date(),
      },
    });

    return res.status(502).json({
      error: errorMessage,
      attemptId: launchAttempt.id,
      code: "LAUNCH_FAILED",
    });
  }
});

/** POST /internal/ads/campaigns/:id/revert-review — called by Clients service when campaign_launch is rejected. Moves campaign back to draft. */
router.post("/ads/campaigns/:id/revert-review", async (req, res) => {
  const id = req.params.id;
  const campaign = await prisma.adCampaign.findUnique({ where: { id } });
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });
  if (campaign.status !== "pending_review") return res.status(400).json({ error: "Campaign is not pending_review" });
  await prisma.adCampaign.update({
    where: { id },
    data: { status: "draft" },
  });
  return res.json({ ok: true });
});

/** GET /internal/agency/:agencyId/connection-counts — returns { [clientId]: count } for usage aggregation */
router.get("/agency/:agencyId/connection-counts", async (req, res) => {
  const { agencyId } = req.params;
  const rows = await prisma.platformConnection.groupBy({
    by: ["clientId"],
    where: { agencyId, isActive: true },
    _count: { id: true },
  });
  const counts: Record<string, number> = {};
  for (const r of rows) counts[r.clientId] = r._count.id;
  return res.json(counts);
});

/** GET /internal/health — no auth health check */
router.get("/health", (_req, res) => res.json({ status: "ok", service: "social" }));

/** POST /internal/trigger-competitor-scan — enqueue trend jobs for competitor refresh */
router.post("/trigger-competitor-scan", async (req, res) => {
  const { clientId, agencyId, platform, platforms } = req.body ?? {};
  if (!clientId || !agencyId) {
    return res.status(400).json({ error: "clientId and agencyId are required" });
  }
  const targets = Array.isArray(platforms) && platforms.length > 0
    ? platforms
    : [typeof platform === "string" ? platform : "instagram"];
  for (const p of targets) {
    await addTrendJob(String(agencyId), String(p), String(clientId));
  }
  return res.json({ queued: true, jobs: targets.length });
});

/**
 * POST /internal/cron/enqueue-client-trends
 * Called by clients-service daily cron. Enqueues trend AI jobs with stable jobIds (one per client/platform/day when Redis is enabled).
 */
/** POST /internal/cron/enqueue-ad-sync — refresh metrics for live campaigns. Call about every 6 hours. */
router.post("/cron/enqueue-ad-sync", async (_req, res) => {
  const campaigns = await prisma.adCampaign.findMany({
    where: { status: { in: ["active", "paused"] }, platformCampaignId: { not: null } },
    select: { id: true },
    take: 500,
  });
  let queued = 0;
  for (const campaign of campaigns) {
    await addAdSyncJob(campaign.id);
    queued += 1;
  }
  return res.json({ ok: true, queued });
});

router.post("/cron/enqueue-client-trends", async (req, res) => {
  const { clientId, agencyId, platforms, jobIdSuffix } = req.body ?? {};
  if (!clientId || !agencyId) {
    return res.status(400).json({ error: "clientId and agencyId are required" });
  }
  const targets = Array.isArray(platforms) && platforms.length > 0
    ? platforms.map(String)
    : ["instagram"];
  const suffix =
    typeof jobIdSuffix === "string" && jobIdSuffix.length > 0
      ? jobIdSuffix.slice(0, 32)
      : new Date().toISOString().slice(0, 10);
  let queued = 0;
  for (const p of targets) {
    const jobId = `trend-cron-${clientId}-${p}-${suffix}`;
    await addTrendJob(String(agencyId), p, String(clientId), { jobId });
    queued++;
  }
  return res.json({ ok: true, queued, platforms: targets });
});

/** POST /internal/users/:userId/delete — GDPR: revoke and remove OAuth tokens for all connections owned by the user's agency */
router.post("/users/:userId/delete", async (req, res) => {
  const agencyId = req.body?.agencyId;
  if (!agencyId) {
    return res.json({ ok: true, message: "No agencyId provided, nothing to clean" });
  }

  try {
    // Scrub access/refresh tokens for all connections in this agency
    const connections = await prisma.platformConnection.findMany({
      where: { agencyId },
      select: { id: true },
    });
    if (connections.length > 0) {
      await prisma.platformConnection.updateMany({
        where: { agencyId },
        data: { accessToken: "REDACTED", refreshToken: null, isActive: false },
      });
    }

    // Also scrub Google integrations
    await prisma.googleIntegration.updateMany({
      where: { agencyId },
      data: { accessToken: "REDACTED", refreshToken: null, isActive: false },
    });

    return res.json({ ok: true, connectionsRedacted: connections.length });
  } catch (e) {
    svcLog.error("[internal/users/delete] GDPR cleanup failed:", e);
    return res.status(500).json({ error: "GDPR cleanup failed" });
  }
});

/** GET /internal/users/:userId/export-data — GDPR: export social connections and publish jobs */
router.get("/users/:userId/export-data", async (req, res) => {
  const agencyId = (req.query.agencyId as string) || undefined;
  if (!agencyId) {
    return res.json({ connections: [], publishJobs: [] });
  }

  try {
    const connections = await prisma.platformConnection.findMany({
      where: { agencyId },
      select: {
        id: true,
        platform: true,
        accountName: true,
        accountHandle: true,
        isActive: true,
        createdAt: true,
      },
    });

    const publishJobs = await prisma.publishJob.findMany({
      where: { connection: { agencyId } },
      select: {
        id: true,
        platform: true,
        status: true,
        platformPostUrl: true,
        publishedAt: true,
        createdAt: true,
      },
      take: 500,
      orderBy: { createdAt: "desc" },
    });

    return res.json({ connections, publishJobs });
  } catch (e) {
    svcLog.error("[internal/users/export-data] GDPR export failed:", e);
    return res.status(500).json({ error: "Export failed" });
  }
});

export { router as internalRoutes };
