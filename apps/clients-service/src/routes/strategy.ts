import { svcLog, extendRequestTimeout } from "@sabuji/shared";
import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, isAgencyUser, canEditAsAgency } from "../lib/access";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import { enqueueStrategyJob } from "../lib/job-queue";
import {
  assertStrategyAiConfigured,
  executeStrategyGeneration,
  reserveStrategyCredits,
  runStrategyJobWorker,
  type StrategyGenError,
} from "../lib/strategy-generate";

const router = Router({ mergeParams: true });

/** GET /clients/:clientId/strategy — agency only; clients see shared strategy via GET /shares?forStakeholder=true */
router.get("/", async (req: any, res) => {
  if (!isAgencyUser(req.user)) return res.status(403).json({ error: "Strategy is agency-only. Ask your agency to share it with you." });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  const strategy = await prisma.marketingStrategy.findUnique({
    where: { clientId: req.params.clientId },
    include: { predictions: true },
  });
  if (!strategy) return res.status(404).json({ error: "Strategy not found" });
  return res.json(strategy);
});

/** POST /clients/:clientId/strategy/generate-async — queue job; poll GET /jobs/:jobId */
router.post("/generate-async", aiRateLimit("strategy"), async (req: any, res) => {
  const { clientId } = req.params;
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can generate strategy" });
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  const client = await prisma.client.findFirst({ where: { id: clientId } });
  if (!client) return res.status(404).json({ error: "Client not found" });

  const agencyId = req.user.agencyId ?? client.agencyId ?? null;
  const body = req.body ?? {};

  try {
    await assertStrategyAiConfigured(agencyId);
  } catch (e) {
    const err = e as StrategyGenError;
    return res.status(err.status ?? 503).json({ error: err.message, code: err.code });
  }

  let creditCost = 0;
  if (agencyId) {
    try {
      const credit = await reserveStrategyCredits(agencyId);
      if (!credit.allowed) {
        return res.status(402).json({ error: credit.reason ?? "Insufficient credits" });
      }
      creditCost = credit.creditCost;
    } catch (creditErr) {
      svcLog.error("[strategy] Credit check failed — blocking generation:", creditErr);
      return res.status(503).json({ error: "Credit verification service is temporarily unavailable. Please try again in a moment." });
    }
  }

  const job = await prisma.strategyGenerationJob.create({
    data: {
      clientId,
      agencyId,
      createdByUserId: req.user.sub,
      status: "pending",
      requestBody: body,
      creditCost,
    },
  });

  void enqueueStrategyJob(job.id, () => runStrategyJobWorker(job.id));
  return res.status(202).json({ jobId: job.id, status: "pending" });
});

/** GET /clients/:clientId/strategy/jobs/:jobId — poll async strategy job */
router.get("/jobs/:jobId", async (req: any, res) => {
  if (!isAgencyUser(req.user)) return res.status(403).json({ error: "Forbidden" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  const job = await prisma.strategyGenerationJob.findFirst({
    where: { id: req.params.jobId, clientId: req.params.clientId },
  });
  if (!job) return res.status(404).json({ error: "Job not found" });

  return res.json({
    id: job.id,
    status: job.status,
    errorMessage: job.errorMessage,
    errorCode: job.errorCode,
    strategyId: job.strategyId,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  });
});

/** POST /clients/:clientId/strategy — sync generation (legacy); prefer generate-async */
router.post("/", aiRateLimit("strategy"), async (req: any, res) => {
  extendRequestTimeout(req, 300_000);
  const { clientId } = req.params;
  svcLog.info("[strategy] POST sync received", { clientId });
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can generate strategy" });
  try {
    const allowed = await canAccessClient(req.user, clientId);
    if (!allowed) return res.status(404).json({ error: "Client not found" });
    const client = await prisma.client.findFirst({ where: { id: clientId } });
    if (!client) return res.status(404).json({ error: "Client not found" });

    const agencyId = req.user.agencyId ?? client.agencyId ?? null;
    const saved = await executeStrategyGeneration({
      clientId,
      agencyId,
      userId: req.user.sub,
      body: req.body ?? {},
    });
    return res.status(201).json(saved);
  } catch (e) {
    const err = e as StrategyGenError;
    if (err.status === 402) return res.status(402).json({ error: err.message });
    if (err.status === 404) return res.status(404).json({ error: err.message });
    svcLog.error("Strategy error:", e);
    return res.status(err.status ?? 503).json({
      error: err.message ?? "Strategy generation failed. Your discovery data was saved — try again from the Strategy tab.",
      hint: err.hint,
      code: err.code ?? "STRATEGY_ERROR",
    });
  }
});

export { router as strategyRoutes, runStrategyJobWorker };
