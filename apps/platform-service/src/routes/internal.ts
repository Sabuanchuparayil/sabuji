import { Router } from "express";
import { prisma } from "../lib/db";
import { decrypt } from "../lib/encryption";

const router = Router();

/** GET /internal/agency/:id/suspended - used by Auth service */
router.get("/agency/:id/suspended", async (req, res) => {
  const { id } = req.params;
  const agency = await prisma.agency.findUnique({
    where: { id },
    select: { suspended: true },
  });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  return res.json({ suspended: agency.suspended });
});

/** POST /internal/credits/check - body: { agencyId, required } */
router.post("/credits/check", async (req, res) => {
  const { agencyId, required = 1 } = req.body ?? {};
  if (!agencyId) return res.status(400).json({ error: "agencyId required" });
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { credits: true, creditExempt: true },
  });
  if (!agency) return res.status(404).json({ allowed: false, reason: "Agency not found" });
  if (agency.creditExempt) return res.json({ allowed: true, agency: { credits: agency.credits ?? 0, creditExempt: true } });
  const credits = agency.credits ?? 0;
  if (credits < required) {
    return res.status(200).json({
      allowed: false,
      reason: "Insufficient credits. Contact your Sabuji admin or upgrade your plan.",
      agency: { credits, creditExempt: false },
    });
  }
  return res.json({ allowed: true, agency: { credits, creditExempt: false } });
});

/** POST /internal/credits/deduct - body: { agencyId, amount }. Returns 402 if insufficient. */
router.post("/credits/deduct", async (req, res) => {
  const { agencyId, amount } = req.body ?? {};
  if (!agencyId || typeof amount !== "number" || amount < 0) {
    return res.status(400).json({ error: "agencyId and amount required" });
  }
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { creditExempt: true, credits: true },
  });
  if (!agency || agency.creditExempt) return res.json({ ok: true });
  const balance = agency.credits ?? 0;
  if (balance < amount) {
    return res.status(402).json({ error: "Insufficient credits", allowed: false });
  }
  await prisma.$executeRaw`
    UPDATE "Agency"
    SET credits = GREATEST(0, COALESCE(credits, 0) - ${amount})
    WHERE id = ${agencyId}
  `;
  return res.json({ ok: true });
});

/** POST /internal/credits/refund - body: { agencyId, amount }. For rollback when create fails after deduct. */
router.post("/credits/refund", async (req, res) => {
  const { agencyId, amount } = req.body ?? {};
  if (!agencyId || typeof amount !== "number" || amount < 0) {
    return res.status(400).json({ error: "agencyId and amount required" });
  }
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { creditExempt: true },
  });
  if (!agency || agency.creditExempt) return res.json({ ok: true });
  await prisma.agency.update({
    where: { id: agencyId },
    data: { credits: { increment: amount } },
  });
  return res.json({ ok: true });
});

/** POST /internal/credits/add - body: { agencyId, amount }. Add credits (e.g. after Stripe purchase). */
router.post("/credits/add", async (req, res) => {
  const { agencyId, amount } = req.body ?? {};
  if (!agencyId || typeof amount !== "number" || amount <= 0) {
    return res.status(400).json({ error: "agencyId and positive amount required" });
  }
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { id: true },
  });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  await prisma.agency.update({
    where: { id: agencyId },
    data: { credits: { increment: amount } },
  });
  return res.json({ ok: true });
});

const KNOWN_FEATURES = ["own_api", "trend_intelligence", "ad_management"] as const;

/** GET /internal/agency/:agencyId/features - returns { own_api, trend_intelligence, ad_management } booleans */
router.get("/agency/:agencyId/features", async (req, res) => {
  const { agencyId } = req.params;
  const rows = await prisma.agencyFeature.findMany({
    where: { agencyId },
  });
  const map = new Map(rows.map((r) => [r.feature, r.enabled]));
  const result: Record<string, boolean> = {};
  for (const f of KNOWN_FEATURES) {
    result[f] = map.get(f) ?? false;
  }
  return res.json(result);
});

/** GET /internal/agency/:agencyId/feature/:feature - returns { enabled: boolean } */
router.get("/agency/:agencyId/feature/:feature", async (req, res) => {
  const { agencyId, feature } = req.params;
  const row = await prisma.agencyFeature.findUnique({
    where: { agencyId_feature: { agencyId, feature } },
  });
  return res.json({ enabled: row?.enabled ?? false });
});

/** GET /internal/agency/:agencyId/ai-config - for AI key resolution. Query: ?action=strategy|content|discovery|trend_analysis */
router.get("/agency/:agencyId/ai-config", async (req, res) => {
  const { agencyId } = req.params;
  const action = (req.query.action as string) || "content";

  const ownApi = await prisma.agencyFeature.findUnique({
    where: { agencyId_feature: { agencyId, feature: "own_api" } },
  });
  if (!ownApi?.enabled) {
    const assignments = await prisma.aiActionAssignment.findMany({
      where: { action },
      orderBy: { priority: "asc" },
      include: {
        config: { select: { apiKey: true, model: true, provider: true, isActive: true } },
      },
    });
    const providers: { apiKey: string; model: string; provider: string }[] = [];
    for (const a of assignments) {
      if (!a.config || !a.config.isActive) continue;
      try {
        const apiKey = decrypt(a.config.apiKey);
        providers.push({ apiKey, model: a.config.model, provider: a.config.provider });
      } catch {
        /* skip invalid config */
      }
    }
    if (providers.length > 0) {
      return res.json({ useSystemApi: true, providers });
    }
    return res.json({ useSystemApi: true });
  }

  const config = await prisma.agencyApiConfig.findFirst({
    where: { agencyId, isActive: true },
    orderBy: { provider: "asc" },
  });
  if (!config) return res.json({ useSystemApi: true });
  let decryptedKey: string;
  try {
    decryptedKey = decrypt(config.apiKey);
  } catch {
    return res.json({ useSystemApi: true });
  }
  return res.json({
    useSystemApi: false,
    apiKey: decryptedKey,
    model: config.model,
    provider: config.provider,
  });
});

export { router as internalRoutes };
