import { Router } from "express";
import { normalizeLanguageList } from "@sabuji/regional-data";
import { requireAuth } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { canAccessClient as checkAccess, isAgencyUser, canEditAsAgency } from "../lib/access";
import { strategyRoutes } from "./strategy";
import { contentRoutes } from "./content";
import { creativesRoutes } from "./creatives";
import { stakeholdersRoutes } from "./stakeholders";
import { discoveryRoutes } from "./discovery";
import { metricsRoutes } from "./metrics";
import { approvalsRoutes } from "./approvals";
import { sharesRoutes } from "./shares";
import { brandAssetsRoutes } from "./brand-assets";
import { analysisRoutes } from "./analysis";
import { pulseRoutes } from "./pulse";
import { brandVoiceRoutes } from "./brand-voice";
import { intelligenceRoutes } from "./intelligence";
import { milestonesRoutes } from "./milestones";
import { swipeRoutes } from "./swipe";
import { voiceCheckRoutes } from "./voice-check";
import { brandBlueprintRoutes } from "./brand-blueprint";
import { trendTagsRoutes } from "./trend-tags";
import { competitorRoutes } from "./competitors";
import { roiRoutes } from "./roi";
import { mediaRoutes } from "./media";
import { contentRepurposeRoutes } from "./content-repurpose";
import { taskRoutes } from "./tasks";
import { contentCommentRoutes } from "./content-comments";
import { hashtagSetRoutes } from "./hashtag-sets";
import { creditAllocationRoutes } from "./credit-allocations";
import { abTestRoutes } from "./ab-tests";
import { reportRoutes } from "./reports";
import { presenceRoutes } from "./presence";
import campaignRequirementRoutes from "./campaign-requirements";
import { adCopyRoutes } from "./ad-copy";
import { audienceRoutes } from "./audience";
import { adStrategyRoutes } from "./ad-strategy";
import { seoToolsRoutes } from "./seo-tools";
import { listeningRoutes } from "./listening";
import { pulseHistoryRoutes } from "./pulse-history";
import { checkClientLimit } from "../lib/plan-limits-check";
import { fetchSocialHandlesFromWebsiteUrl } from "../lib/website-social-from-url";
import { getServiceUrl } from "../lib/env";

const router = Router();
router.use(requireAuth);

const MAX_LENGTHS = {
  businessName: 255,
  businessDescription: 5000,
  industry: 255,
  targetAudience: 1000,
  websiteUrl: 2048,
  primaryGoal: 500,
} as const;

function truncateOrValidate(value: unknown, max: number, _field?: string): string {
  if (value == null) return "";
  const s = String(value).trim();
  if (s.length > max) return s.slice(0, max);
  return s;
}

const CUID_REGEX = /^c[a-z0-9]{24,}$/i;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isValidClientOrHandleId(id: string): boolean {
  return CUID_REGEX.test(id) || UUID_RE.test(id);
}
function sanitizeSocialStr(val: unknown, maxLen = 2000): string | null {
  if (val == null) return null;
  const s = String(val).trim();
  return s.length > 0 ? s.slice(0, maxLen) : null;
}

/** GET /clients - list clients for tenant (paginated, max 100 per page). Query includeArchived=1 to list archived brands (agency / platform). Stakeholder-only users always see every brand they are assigned to, including archived. */
router.get("/", async (req: any, res) => {
  const { agencyId, isPlatformAdmin, stakeholderClients } = req.user;
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
  const offset = Math.max(Number(req.query.offset) || 0, 0);
  const includeArchived = req.query.includeArchived === "true" || req.query.includeArchived === "1";
  const notArchived = includeArchived ? {} : { lifecycleStatus: { not: "archived" as const } };
  const stakeholderIds = (stakeholderClients ?? []).map((s: { clientId: string }) => s.clientId);
  const where = isPlatformAdmin
    ? notArchived
    : agencyId
      ? { agencyId, ...notArchived }
      : { id: { in: stakeholderIds } };
  const [clients, total] = await Promise.all([
    prisma.client.findMany({
      where,
      include: {
        marketingStrategy: { select: { id: true } },
        brandAssets: { where: { type: "logo", status: "approved" }, take: 1, orderBy: { createdAt: "desc" } },
        _count: { select: { campaigns: true, contentCalendar: true } },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
    }),
    prisma.client.count({ where }),
  ]);
  const withAgency = clients.map((c) => {
    const contentCount = c._count?.contentCalendar ?? 0;
    const hasStrategy = !!c.marketingStrategy;
    const fallbackScore = Math.min(100, (hasStrategy ? 50 : 0) + Math.min(contentCount * 5, 50));
    const logoAsset = (c as any).brandAssets?.[0];
    return {
      ...c,
      brandAssets: undefined,
      logoUrl: logoAsset?.url ?? null,
      agency: c.agencyId ? { id: c.agencyId, name: "", slug: "" } : undefined,
      healthScore: c.presenceScore ?? fallbackScore,
    };
  });
  return res.json({ items: withAgency, total });
});

/** POST /clients - create client (free onboarding — no credits for KYC) */
router.post("/", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can create clients" });
  const { agencyId } = req.user;
  if (!agencyId) {
    return res.status(403).json({
      error: "Platform admin cannot create clients here. Create an agency first and use the agency account.",
    });
  }
  const clientCount = await prisma.client.count({ where: { agencyId, lifecycleStatus: { not: "archived" } } });
  const limitCheck = await checkClientLimit(agencyId, clientCount);
  if (!limitCheck.allowed) {
    return res.status(403).json({ error: limitCheck.reason });
  }
  const body = req.body ?? {};
  const { businessName, industry, businessDescription, websiteUrl, businessLocation, contactEmail, contactName, legalName, socialHandles, currency, timezone } = body;
  if (typeof businessName !== "string" || !businessName.trim()) {
    return res.status(400).json({ error: "Business name is required" });
  }
  const handleList = Array.isArray(socialHandles) ? socialHandles : [];
  const hasHandle = handleList.some(
    (h: { handle?: unknown; profileUrl?: unknown }) =>
      (typeof h?.handle === "string" && h.handle.trim().length > 0) ||
      (typeof h?.profileUrl === "string" && h.profileUrl.trim().length > 0),
  );
  const hasWebsite = typeof websiteUrl === "string" && websiteUrl.trim().length > 0;
  if (!hasWebsite && !hasHandle) {
    return res.status(400).json({ error: "Add a website or at least one social handle" });
  }
  if (industry != null && typeof industry !== "string") {
    return res.status(400).json({ error: "Industry must be text" });
  }
  if (typeof contactEmail === "string" && contactEmail.trim()) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      return res.status(400).json({ error: "Enter a valid business contact email" });
    }
  }
  const safeBusinessName = truncateOrValidate(businessName, MAX_LENGTHS.businessName, "businessName");
  const safeIndustry = truncateOrValidate(industry ?? "", MAX_LENGTHS.industry, "industry");
  const safeBusinessDescription = truncateOrValidate(businessDescription ?? "", MAX_LENGTHS.businessDescription, "businessDescription");
  const safeWebsiteUrl = websiteUrl ? truncateOrValidate(websiteUrl, MAX_LENGTHS.websiteUrl, "websiteUrl") : null;

  const client = await prisma.client.create({
    data: {
      agencyId,
      createdById: req.user.sub,
      businessName: safeBusinessName,
      businessDescription: safeBusinessDescription,
      industry: safeIndustry,
      targetAudience: "",
      websiteUrl: safeWebsiteUrl,
      competitorWebsites: [],
      marketingGoals: [],
      primaryGoal: "",
      targetMetrics: {},
      budget: {},
      onboardingStatus: "kyc",
      lifecycleStatus: "active",
      businessLocation: businessLocation ? truncateOrValidate(businessLocation, 255, "businessLocation") : undefined,
      contactEmail: contactEmail ? truncateOrValidate(contactEmail, 255, "contactEmail") : undefined,
      contactName: contactName ? truncateOrValidate(contactName, 255, "contactName") : undefined,
      legalName: legalName ? truncateOrValidate(legalName, 255, "legalName") : undefined,
      currency: currency ? truncateOrValidate(currency, 8, "currency") : "USD",
      timezone: timezone ? truncateOrValidate(timezone, 64, "timezone") : "UTC",
    },
  });
  if (Array.isArray(socialHandles) && socialHandles.length > 0) {
    const handleData = socialHandles.slice(0, 10).filter((h: any) => h?.platform && (h?.handle || h?.profileUrl)).map((h: any) => ({
      clientId: client.id,
      platform: String(h.platform).slice(0, 64),
      handle: h.handle ? String(h.handle).slice(0, 255) : null,
      profileUrl: h.profileUrl ? String(h.profileUrl).slice(0, 2048) : null,
    }));
    if (handleData.length > 0) {
      await prisma.clientSocialHandle.createMany({ data: handleData });
    }
  }
  void (async () => {
    const { sendActionEmail, fetchUserById, getAppBase, buildAppLink } = await import("../lib/send-action-email");
    const creator = await fetchUserById(req.user.sub);
    if (!creator?.email) return;
    const appBase = await getAppBase();
    await sendActionEmail({
      slug: "brand_created",
      to: creator.email,
      variables: {
        name: creator.name || "there",
        brandName: safeBusinessName,
        industry: safeIndustry,
        dashboardUrl: buildAppLink(appBase, `/dashboard/${client.id}`),
      },
    });
  })().catch(() => {});
  return res.status(201).json(client);
});

/** POST /clients/preview-website — crawl URL and return social handles found in page (for onboarding; no client yet) */
router.post("/preview-website", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can preview websites" });
  const raw = req.body?.url;
  if (!raw || typeof raw !== "string" || raw.trim().length < 4) {
    return res.status(400).json({ error: "url is required" });
  }
  const businessName =
    typeof req.body?.businessName === "string" && req.body.businessName.trim()
      ? req.body.businessName.trim()
      : undefined;
  try {
    const { handles, byPlatform, followerCounts, source } = await fetchSocialHandlesFromWebsiteUrl(raw, {
      businessName,
    });
    return res.json({ handles, byPlatform, followerCounts, ...(source ? { source } : {}) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Could not fetch website";
    return res.status(422).json({ error: msg });
  }
});

/** Validate clientId format for routes that use it (CUID or UUID, same as portal) */
router.use("/:clientId", (req: any, res, next) => {
  const { clientId } = req.params;
  if (clientId && !isValidClientOrHandleId(clientId)) {
    return res.status(400).json({ error: "Invalid client ID" });
  }
  next();
});

/** Mount nested routes (mergeParams so :clientId is available) */
router.use("/:clientId/strategy", strategyRoutes);
router.use("/:clientId/content", contentRoutes);
router.use("/:clientId/content", contentRepurposeRoutes);
router.use("/:clientId/creatives", creativesRoutes);
router.use("/:clientId/stakeholders", stakeholdersRoutes);
router.use("/:clientId/discovery", discoveryRoutes);
router.use("/:clientId/metrics", metricsRoutes);
router.use("/:clientId/approvals", approvalsRoutes);
router.use("/:clientId/shares", sharesRoutes);
router.use("/:clientId/brand-assets", brandAssetsRoutes);
router.use("/:clientId/analysis", analysisRoutes);
router.use("/:clientId/pulse", pulseRoutes);
router.use("/:clientId/brand-voice", brandVoiceRoutes);
router.use("/:clientId/brand-blueprint", brandBlueprintRoutes);
router.use("/:clientId/trend-tags", trendTagsRoutes);
router.use("/:clientId/intelligence", intelligenceRoutes);
router.use("/:clientId/milestones", milestonesRoutes);
router.use("/:clientId/swipe", swipeRoutes);
router.use("/:clientId/voice-check", voiceCheckRoutes);
router.use("/:clientId/competitors", competitorRoutes);
router.use("/:clientId/roi", roiRoutes);
router.use("/:clientId/tasks", taskRoutes);
router.use("/:clientId/content", contentCommentRoutes);
router.use("/:clientId/hashtag-sets", hashtagSetRoutes);
router.use("/:clientId/campaign-requirements", campaignRequirementRoutes);
router.use("/:clientId/ad-copy", adCopyRoutes);
router.use("/:clientId/audience", audienceRoutes);
router.use("/:clientId/ad-strategy", adStrategyRoutes);
router.use("/:clientId/seo", seoToolsRoutes);
router.use("/:clientId/listening", listeningRoutes);
router.use("/:clientId/pulse-history", pulseHistoryRoutes);
router.use("/:clientId/media", mediaRoutes);
router.use("/:clientId/credit-allocation", creditAllocationRoutes);
router.use("/:clientId/ab-tests", abTestRoutes);
router.use("/:clientId/reports", reportRoutes);
router.use("/:clientId/presence", presenceRoutes);

/** GET /clients/:clientId/social-handles */
router.get("/:clientId/social-handles", async (req: any, res) => {
  const { clientId } = req.params;
  if (!isValidClientOrHandleId(clientId)) return res.status(400).json({ error: "Invalid clientId" });
  const allowed = await checkAccess(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  const list = await prisma.clientSocialHandle.findMany({
    where: { clientId },
    orderBy: { createdAt: "asc" },
  });
  return res.json(list);
});

/** POST /clients/:clientId/social-handles */
router.post("/:clientId/social-handles", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can edit social profiles" });
  const { clientId } = req.params;
  if (!isValidClientOrHandleId(clientId)) return res.status(400).json({ error: "Invalid clientId" });
  const allowed = await checkAccess(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  const body = req.body ?? {};
  if (!body.platform || typeof body.platform !== "string") return res.status(400).json({ error: "Platform is required" });
  const platform = body.platform.trim();
  if (platform.length > 100) return res.status(400).json({ error: "Platform name too long" });
  const item = await prisma.clientSocialHandle.create({
    data: {
      clientId,
      platform,
      handle: sanitizeSocialStr(body.handle, 500),
      profileUrl: sanitizeSocialStr(body.profileUrl, 2000),
      notes: sanitizeSocialStr(body.notes, 5000),
    },
  });
  return res.status(201).json(item);
});

/** PATCH /clients/:clientId/social-handles/:id */
router.patch("/:clientId/social-handles/:id", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can edit social profiles" });
  const { clientId, id } = req.params;
  if (!isValidClientOrHandleId(clientId) || !isValidClientOrHandleId(id)) return res.status(400).json({ error: "Invalid id" });
  const allowed = await checkAccess(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  const update: Record<string, unknown> = {};
  if (req.body.platform !== undefined) {
    if (typeof req.body.platform !== "string" || !req.body.platform.trim()) {
      return res.status(400).json({ error: "Platform is required" });
    }
    const p = req.body.platform.trim();
    if (p.length > 100) return res.status(400).json({ error: "Platform name too long" });
    update.platform = p;
  }
  if (req.body.handle !== undefined) update.handle = sanitizeSocialStr(req.body.handle, 500);
  if (req.body.profileUrl !== undefined) update.profileUrl = sanitizeSocialStr(req.body.profileUrl, 2000);
  if (req.body.notes !== undefined) update.notes = sanitizeSocialStr(req.body.notes, 5000);
  const r = await prisma.clientSocialHandle.updateMany({
    where: { id, clientId },
    data: update,
  });
  if (r.count === 0) return res.status(404).json({ error: "Not found" });
  const item = await prisma.clientSocialHandle.findUnique({ where: { id } });
  return res.json(item);
});

/** DELETE /clients/:clientId/social-handles/:id */
router.delete("/:clientId/social-handles/:id", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can edit social profiles" });
  const { clientId, id } = req.params;
  if (!isValidClientOrHandleId(clientId) || !isValidClientOrHandleId(id)) return res.status(400).json({ error: "Invalid id" });
  const allowed = await checkAccess(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  await prisma.clientSocialHandle.deleteMany({ where: { id, clientId } });
  return res.json({ ok: true });
});

/** GET /clients/:clientId — agency sees full client; stakeholder sees only basic + requirements/handles/assets (no strategy, content, metrics) */
router.get("/:clientId", async (req: any, res) => {
  const { clientId } = req.params;
  const agencyView = isAgencyUser(req.user);
  if (agencyView) {
    // Combine access check + data fetch in a single query using agencyId filter.
    const whereClause = req.user.isPlatformAdmin
      ? { id: clientId }
      : { id: clientId, agencyId: req.user.agencyId };
    const client = await prisma.client.findFirst({
      where: whereClause,
      include: {
        marketingStrategy: { include: { predictions: { take: 10 } } },
        requirements: true,
        contentCalendar: {
          where: { deletedAt: null },
          orderBy: { createdAt: "desc" },
          take: 60,
          select: {
            id: true, title: true, platform: true, scheduledFor: true,
            status: true, caption: true, imageUrl: true, videoUrl: true,
            createdAt: true, updatedAt: true, contentType: true,
            hashtags: true, contentTheme: true, cta: true,
            posted: true, postedAt: true, deletedAt: true,
            campaignRequirementId: true,
          },
        },
        socialHandles: true,
        connectedPlatforms: { select: { platform: true, accountHandle: true } },
        insights: { orderBy: { createdAt: "desc" }, take: 10 },
        siteAnalyses: { orderBy: { crawledAt: "desc" }, take: 3 },
        _count: { select: { contentCalendar: true, campaigns: true, creatives: true, stakeholders: true, brandAssets: true } },
      },
    });
    if (!client) return res.status(404).json({ error: "Client not found" });
    return res.json(client);
  }
  // Stakeholder view — verify access from JWT claims directly (no extra DB call).
  const hasStakeholder = req.user.stakeholderClients?.some((s: { clientId: string }) => s.clientId === clientId);
  if (!hasStakeholder && !req.user.isPlatformAdmin) {
    return res.status(404).json({ error: "Client not found" });
  }
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    include: {
      requirements: true,
      socialHandles: true,
      brandAssets: true,
      _count: { select: { stakeholders: true } },
    },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });
  return res.json(client);
});

/** PATCH /clients/:clientId — agency only (stakeholders edit via portal routes) */
router.patch("/:clientId", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can edit client details" });
  const { clientId } = req.params;
  const allowed = await checkAccess(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  const body = req.body ?? {};
  if (body.industry != null && typeof body.industry !== "string") {
    return res.status(400).json({ error: "Industry must be text" });
  }
  if (typeof body.contactEmail === "string" && body.contactEmail.trim()) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.contactEmail.trim())) {
      return res.status(400).json({ error: "Enter a valid business contact email" });
    }
  }
  const data: Record<string, unknown> = {};
  const fieldMax: Record<string, number> = {
    businessName: MAX_LENGTHS.businessName,
    businessDescription: MAX_LENGTHS.businessDescription,
    industry: MAX_LENGTHS.industry,
    targetAudience: MAX_LENGTHS.targetAudience,
    websiteUrl: MAX_LENGTHS.websiteUrl,
    primaryGoal: MAX_LENGTHS.primaryGoal,
    contactEmail: 255,
    contactName: 255,
    legalName: 255,
    businessLocation: 255,
    serviceArea: 500,
    currency: 8,
    timezone: 64,
  };
  const fields = [
    "businessName", "businessDescription", "industry", "targetAudience", "websiteUrl",
    "competitorWebsites", "marketingGoals", "primaryGoal", "targetMetrics", "budget",
    "contactEmail", "contactName", "legalName", "businessLocation",
    "serviceArea", "targetGeographies", "languages", "currency", "timezone",
  ];
  for (const f of fields) {
    if (body[f] === undefined) continue;
    if (f === "competitorWebsites" || f === "marketingGoals" || f === "targetGeographies" || f === "languages") {
      if (f === "languages") {
        data[f] = normalizeLanguageList(
          Array.isArray(body[f]) ? body[f].map((x: unknown) => String(x).slice(0, 2048)) : [],
        );
      } else {
        data[f] = Array.isArray(body[f]) ? body[f].slice(0, 20).map((x: unknown) => String(x).slice(0, 2048)) : [];
      }
    } else if (f === "targetMetrics" || f === "budget") {
      data[f] = body[f] && typeof body[f] === "object" && !Array.isArray(body[f]) ? body[f] : (f === "targetMetrics" ? {} : {});
    } else if (fieldMax[f]) {
      data[f] = truncateOrValidate(body[f], fieldMax[f], f);
    } else {
      data[f] = body[f];
    }
  }
  if (body.lifecycleStatus !== undefined) {
    const v = String(body.lifecycleStatus).toLowerCase();
    if (v === "archived") {
      data.lifecycleStatus = "archived";
      data.archivedAt = new Date();
    } else if (v === "active") {
      data.lifecycleStatus = "active";
      data.archivedAt = null;
    }
  }
  if (body.brandTone !== undefined) {
    const s = truncateOrValidate(body.brandTone, 255, "brandTone");
    data.brandTone = s.length > 0 ? s : null;
  }
  if (body.preferredPlatforms !== undefined) {
    data.preferredPlatforms = Array.isArray(body.preferredPlatforms)
      ? body.preferredPlatforms
          .map((x: unknown) => String(x).trim().slice(0, 64))
          .filter(Boolean)
          .slice(0, 20)
      : [];
  }
  if (body.clientNotes !== undefined) {
    const notes = typeof body.clientNotes === "string" ? body.clientNotes.trim() : "";
    data.clientNotes = notes.length > 0 ? notes.slice(0, 10000) : null;
  }
  if (body.onboardingStatus !== undefined) {
    const v = String(body.onboardingStatus).trim().slice(0, 64);
    if (v) data.onboardingStatus = v;
  }
  const updated = await prisma.client.update({ where: { id: clientId }, data: data as any });
  return res.json(updated);
});

/** POST /clients/:clientId/import-prospect-scan — apply completed free Pulse check (ProspectScan) to this brand */
router.post("/:clientId/import-prospect-scan", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can import prospect scans" });
  const { clientId } = req.params;
  const allowed = await checkAccess(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  if (!isValidClientOrHandleId(clientId)) return res.status(400).json({ error: "Invalid client ID" });
  const prospectScanId = typeof req.body?.prospectScanId === "string" ? req.body.prospectScanId.trim() : "";
  if (!prospectScanId) return res.status(400).json({ error: "prospectScanId required" });

  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002").replace(/\/$/, "");
  type ScanResp = {
    score?: number | null;
    breakdown?: unknown;
    status?: string;
    websiteUrl?: string;
  };
  let scan: ScanResp;
  try {
    const r = await fetch(`${platformUrl}/public/prospect-scan/${encodeURIComponent(prospectScanId)}`, {
      signal: AbortSignal.timeout(12_000),
    });
    if (!r.ok) return res.status(400).json({ error: "Prospect scan not found" });
    scan = (await r.json()) as ScanResp;
  } catch {
    return res.status(502).json({ error: "Could not reach platform service for prospect scan" });
  }

  if (scan.status !== "complete") return res.status(400).json({ error: "Prospect scan is not complete yet" });

  const score = typeof scan.score === "number" ? Math.round(Math.max(0, Math.min(100, scan.score))) : null;
  const breakdown = scan.breakdown && typeof scan.breakdown === "object" ? scan.breakdown : null;

  const clientRow = await prisma.client.findUnique({
    where: { id: clientId },
    select: { websiteUrl: true },
  });
  const data: Record<string, unknown> = {
    pulseGeneratedAt: new Date(),
    onboardingStatus: "pulse_ready",
  };
  if (score != null) data.presenceScore = score;
  if (breakdown != null) data.presenceBreakdown = breakdown;

  const site = typeof scan.websiteUrl === "string" ? scan.websiteUrl.trim() : "";
  if (site && !(clientRow?.websiteUrl ?? "").trim()) {
    data.websiteUrl = truncateOrValidate(site, MAX_LENGTHS.websiteUrl, "websiteUrl") || undefined;
  }

  const updated = await prisma.client.update({ where: { id: clientId }, data: data as any });
  return res.json({ ok: true, client: updated });
});

/** DELETE /clients/:clientId — agency editors only */
router.delete("/:clientId", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can delete clients" });
  const { clientId } = req.params;
  const allowed = await checkAccess(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  await prisma.client.delete({ where: { id: clientId } });
  return res.json({ success: true });
});

export { router as clientsRoutes };
