import { Router } from "express";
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
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";
import { checkClientLimit } from "../lib/plan-limits-check";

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

function truncateOrValidate(value: unknown, max: number, field: string): string {
  if (value == null) return "";
  const s = String(value).trim();
  if (s.length > max) return s.slice(0, max);
  return s;
}

const CUID_REGEX = /^c[a-z0-9]{24,}$/i;
function isValidCuid(id: unknown): boolean {
  return typeof id === "string" && CUID_REGEX.test(id);
}

/** GET /clients - list clients for tenant (paginated, max 100 per page) */
router.get("/", async (req: any, res) => {
  const { agencyId, isPlatformAdmin, stakeholderClients } = req.user;
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
  const offset = Math.max(Number(req.query.offset) || 0, 0);
  const where = isPlatformAdmin ? {} : agencyId ? { agencyId } : { id: { in: (stakeholderClients ?? []).map((s: any) => s.clientId) } };
  const [clients, total] = await Promise.all([
    prisma.client.findMany({
      where,
      include: {
        marketingStrategy: { select: { id: true } },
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
    const healthScore = Math.min(100, (hasStrategy ? 50 : 0) + Math.min(contentCount * 5, 50));
    return {
      ...c,
      agency: c.agencyId ? { id: c.agencyId, name: "", slug: "" } : undefined,
      healthScore,
    };
  });
  return res.json({ items: withAgency, total });
});

/** POST /clients - create client (deduct first, then create; refund on failure) */
router.post("/", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can create clients" });
  const { agencyId, isPlatformAdmin } = req.user;
  if (!agencyId) {
    return res.status(403).json({
      error: "Platform admin cannot create clients here. Create an agency first and use the agency account.",
    });
  }
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  const clientCount = await prisma.client.count({ where: { agencyId } });
  const limitCheck = await checkClientLimit(agencyId, clientCount);
  if (!limitCheck.allowed) {
    return res.status(403).json({ error: limitCheck.reason });
  }
  const body = req.body ?? {};
  const {
    businessName,
    businessDescription,
    industry,
    targetAudience,
    websiteUrl,
    competitorWebsites,
    marketingGoals,
    primaryGoal,
    budget,
    businessLocation,
    serviceArea,
    targetGeographies,
    languages,
    currency,
    timezone,
  } = body;
  if (!businessName || !industry) {
    return res.status(400).json({ error: "Business name and industry are required" });
  }
  const safeBusinessName = truncateOrValidate(businessName, MAX_LENGTHS.businessName, "businessName");
  const safeIndustry = truncateOrValidate(industry, MAX_LENGTHS.industry, "industry");
  const safeBusinessDescription = truncateOrValidate(businessDescription, MAX_LENGTHS.businessDescription, "businessDescription");
  const safeTargetAudience = truncateOrValidate(targetAudience, MAX_LENGTHS.targetAudience, "targetAudience");
  const safeWebsiteUrl = websiteUrl ? truncateOrValidate(websiteUrl, MAX_LENGTHS.websiteUrl, "websiteUrl") : null;
  const safePrimaryGoal = truncateOrValidate(primaryGoal, MAX_LENGTHS.primaryGoal, "primaryGoal");
  const safeCompetitorWebsites = Array.isArray(competitorWebsites) ? competitorWebsites.slice(0, 20).map((x) => String(x).slice(0, 2048)) : [];
  const safeMarketingGoals = Array.isArray(marketingGoals) ? marketingGoals.slice(0, 10).map((x) => String(x).slice(0, 255)) : [];
  const safeBudget = budget && typeof budget === "object" && !Array.isArray(budget) ? budget : {};
  const safeTargetGeographies = Array.isArray(targetGeographies) ? targetGeographies.slice(0, 20).map((x) => String(x).slice(0, 128)) : [];
  const safeLanguages = Array.isArray(languages) ? languages.slice(0, 10).map((x) => String(x).slice(0, 64)) : [];

  const deductRes = await internalFetch(`${platformUrl}/internal/credits/deduct`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ agencyId, amount: 1 }),
  });
  if (!deductRes.ok) {
    const errData = await deductRes.json().catch(() => ({}));
    return res.status(402).json({ error: errData.error ?? "Insufficient credits" });
  }
  try {
    const client = await prisma.client.create({
      data: {
        agencyId,
        createdById: req.user.sub,
        businessName: safeBusinessName,
        businessDescription: safeBusinessDescription,
        industry: safeIndustry,
        targetAudience: safeTargetAudience,
        websiteUrl: safeWebsiteUrl,
        competitorWebsites: safeCompetitorWebsites,
        marketingGoals: safeMarketingGoals,
        primaryGoal: safePrimaryGoal,
        targetMetrics: {},
        budget: safeBudget,
        businessLocation: businessLocation ? truncateOrValidate(businessLocation, 255, "businessLocation") : undefined,
        serviceArea: serviceArea ? truncateOrValidate(serviceArea, 64, "serviceArea") : undefined,
        targetGeographies: safeTargetGeographies,
        languages: safeLanguages,
        currency: currency ? truncateOrValidate(currency, 8, "currency") : "USD",
        timezone: timezone ? truncateOrValidate(timezone, 64, "timezone") : "UTC",
      },
    });
    return res.status(201).json(client);
  } catch (createErr) {
    await internalFetch(`${platformUrl}/internal/credits/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agencyId, amount: 1 }),
    }).catch(() => {});
    throw createErr;
  }
});

/** Validate clientId format for routes that use it */
router.use("/:clientId", (req: any, res, next) => {
  const { clientId } = req.params;
  if (clientId && !isValidCuid(clientId)) {
    return res.status(400).json({ error: "Invalid client ID" });
  }
  next();
});

/** Mount nested routes (mergeParams so :clientId is available) */
router.use("/:clientId/strategy", strategyRoutes);
router.use("/:clientId/content", contentRoutes);
router.use("/:clientId/creatives", creativesRoutes);
router.use("/:clientId/stakeholders", stakeholdersRoutes);
router.use("/:clientId/discovery", discoveryRoutes);
router.use("/:clientId/metrics", metricsRoutes);
router.use("/:clientId/approvals", approvalsRoutes);
router.use("/:clientId/shares", sharesRoutes);
router.use("/:clientId/brand-assets", brandAssetsRoutes);
router.use("/:clientId/analysis", analysisRoutes);

/** GET /clients/:clientId — agency sees full client; stakeholder sees only basic + requirements/handles/assets (no strategy, content, metrics) */
router.get("/:clientId", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await checkAccess(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  const agencyView = isAgencyUser(req.user);
  if (agencyView) {
    const client = await prisma.client.findUnique({
      where: { id: clientId },
      include: {
        marketingStrategy: { include: { predictions: true } },
        requirements: true,
        contentCalendar: { orderBy: { createdAt: "desc" } },
        _count: { select: { contentCalendar: true, campaigns: true, creatives: true, stakeholders: true } },
      },
    });
    if (!client) return res.status(404).json({ error: "Client not found" });
    return res.json(client);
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
  const data: Record<string, unknown> = {};
  const fieldMax: Record<string, number> = {
    businessName: MAX_LENGTHS.businessName,
    businessDescription: MAX_LENGTHS.businessDescription,
    industry: MAX_LENGTHS.industry,
    targetAudience: MAX_LENGTHS.targetAudience,
    websiteUrl: MAX_LENGTHS.websiteUrl,
    primaryGoal: MAX_LENGTHS.primaryGoal,
  };
  const fields = [
    "businessName", "businessDescription", "industry", "targetAudience", "websiteUrl",
    "competitorWebsites", "marketingGoals", "primaryGoal", "targetMetrics", "budget",
  ];
  for (const f of fields) {
    if (body[f] === undefined) continue;
    if (f === "competitorWebsites" || f === "marketingGoals") {
      data[f] = Array.isArray(body[f]) ? body[f].slice(0, f === "competitorWebsites" ? 20 : 10).map((x) => String(x).slice(0, 2048)) : [];
    } else if (f === "targetMetrics" || f === "budget") {
      data[f] = body[f] && typeof body[f] === "object" && !Array.isArray(body[f]) ? body[f] : (f === "targetMetrics" ? {} : {});
    } else if (fieldMax[f]) {
      data[f] = truncateOrValidate(body[f], fieldMax[f], f);
    } else {
      data[f] = body[f];
    }
  }
  const updated = await prisma.client.update({ where: { id: clientId }, data: data as any });
  return res.json(updated);
});

export { router as clientsRoutes };
