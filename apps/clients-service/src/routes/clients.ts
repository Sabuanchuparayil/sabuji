import { Router } from "express";
import { requireAuth } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { canAccessClient as checkAccess } from "../lib/access";
import { strategyRoutes } from "./strategy";
import { contentRoutes } from "./content";
import { creativesRoutes } from "./creatives";
import { stakeholdersRoutes } from "./stakeholders";
import { discoveryRoutes } from "./discovery";
import { metricsRoutes } from "./metrics";
import { approvalsRoutes } from "./approvals";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";

const router = Router();
router.use(requireAuth);

async function canAccessClient(req: any): Promise<boolean> {
  return checkAccess(req.user, req.params.clientId);
}

/** GET /clients - list clients for tenant */
router.get("/", async (req: any, res) => {
  const { agencyId, isPlatformAdmin, stakeholderClients } = req.user;
  const where = isPlatformAdmin ? {} : agencyId ? { agencyId } : { id: { in: (stakeholderClients ?? []).map((s: any) => s.clientId) } };
  const clients = await prisma.client.findMany({
    where,
    include: {
      marketingStrategy: { select: { id: true } },
      _count: { select: { campaigns: true, contentCalendar: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  const withAgency = clients.map((c) => ({
    ...c,
    agency: c.agencyId ? { id: c.agencyId, name: "", slug: "" } : undefined,
  }));
  return res.json(withAgency);
});

/** POST /clients - create client (credit check via Platform) */
router.post("/", async (req: any, res) => {
  const { agencyId, isPlatformAdmin, user } = req.user;
  if (!agencyId && !isPlatformAdmin) return res.status(403).json({ error: "Forbidden" });
  if (!agencyId) {
    return res.status(403).json({
      error: "Platform admin cannot create clients here. Create an agency first and use the agency account.",
    });
  }
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
  const checkRes = await internalFetch(`${platformUrl}/internal/credits/check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ agencyId, required: 1 }),
  });
  const checkData = await checkRes.json();
  if (!checkData.allowed) {
    return res.status(402).json({ error: checkData.reason ?? "Insufficient credits" });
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
  } = body;
  if (!businessName || !industry) {
    return res.status(400).json({ error: "Business name and industry are required" });
  }
  const client = await prisma.client.create({
    data: {
      agencyId,
      createdById: req.user.sub,
      businessName,
      businessDescription: businessDescription ?? "",
      industry,
      targetAudience: targetAudience ?? "",
      websiteUrl: websiteUrl ?? null,
      competitorWebsites: competitorWebsites ?? [],
      marketingGoals: marketingGoals ?? [],
      primaryGoal: primaryGoal ?? "",
      targetMetrics: {},
      budget: budget ?? {},
    },
  });
  await internalFetch(`${platformUrl}/internal/credits/deduct`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ agencyId, amount: 1 }),
  });
  return res.status(201).json(client);
});

/** Mount nested routes (mergeParams so :clientId is available) */
router.use("/:clientId/strategy", strategyRoutes);
router.use("/:clientId/content", contentRoutes);
router.use("/:clientId/creatives", creativesRoutes);
router.use("/:clientId/stakeholders", stakeholdersRoutes);
router.use("/:clientId/discovery", discoveryRoutes);
router.use("/:clientId/metrics", metricsRoutes);
router.use("/:clientId/approvals", approvalsRoutes);

/** GET /clients/:clientId */
router.get("/:clientId", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    include: {
      marketingStrategy: true,
      requirements: true,
      _count: { select: { contentCalendar: true, campaigns: true, creatives: true, stakeholders: true } },
    },
  });
  if (!client) return res.status(404).json({ error: "Client not found" });
  return res.json(client);
});

/** PATCH /clients/:clientId */
router.patch("/:clientId", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  const body = req.body ?? {};
  const data: Record<string, unknown> = {};
  const fields = [
    "businessName", "businessDescription", "industry", "targetAudience", "websiteUrl",
    "competitorWebsites", "marketingGoals", "primaryGoal", "targetMetrics", "budget",
  ];
  for (const f of fields) {
    if (body[f] !== undefined) data[f] = body[f];
  }
  const updated = await prisma.client.update({ where: { id: clientId }, data: data as any });
  return res.json(updated);
});

export { router as clientsRoutes };
