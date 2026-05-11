import crypto from "crypto";
import { Router } from "express";
import { prisma } from "../lib/db";
import { requireAuth } from "../middleware/tenant";
import { validateExternalUrl, validateExternalUrlWithDns } from "../lib/url-validator";
import { canEditAsAgency } from "../lib/access";

const router = Router();
router.use(requireAuth);

/** GET /webhooks — list webhook endpoints for agency */
router.get("/", async (req: any, res) => {
  const { agencyId } = req.user;
  if (!agencyId) return res.status(403).json({ error: "Agency membership required" });

  const endpoints = await prisma.webhookEndpoint.findMany({
    where: { agencyId },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: { id: true, url: true, events: true, isActive: true, failCount: true, lastSentAt: true, createdAt: true, updatedAt: true },
  });
  return res.json(endpoints);
});

/** POST /webhooks — create webhook endpoint */
router.post("/", async (req: any, res) => {
  const { agencyId } = req.user;
  if (!agencyId) return res.status(403).json({ error: "Agency membership required" });
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can manage webhooks" });

  const { url, events } = req.body ?? {};
  if (!url || typeof url !== "string") return res.status(400).json({ error: "URL is required" });
  if (!Array.isArray(events) || events.length === 0) return res.status(400).json({ error: "At least one event is required" });

  const urlCheck = validateExternalUrl(url);
  if (!urlCheck.valid) return res.status(400).json({ error: urlCheck.error });

  const secret = crypto.randomBytes(32).toString("hex");

  const endpoint = await prisma.webhookEndpoint.create({
    data: {
      agencyId,
      url: url.slice(0, 2048),
      events: events.slice(0, 20).map((e: unknown) => String(e).slice(0, 100)),
      secret,
      isActive: true,
      failCount: 0,
    },
  });
  return res.status(201).json(endpoint);
});

/** PATCH /webhooks/:endpointId — update webhook endpoint */
router.patch("/:endpointId", async (req: any, res) => {
  const { agencyId } = req.user;
  if (!agencyId) return res.status(403).json({ error: "Agency membership required" });
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can manage webhooks" });

  const { endpointId } = req.params;
  const body = req.body ?? {};
  const data: Record<string, unknown> = {};

  if (body.url !== undefined) {
    const urlCheck = validateExternalUrl(String(body.url));
    if (!urlCheck.valid) return res.status(400).json({ error: urlCheck.error });
    data.url = String(body.url).slice(0, 2048);
  }
  if (Array.isArray(body.events)) data.events = body.events.slice(0, 20).map((e: unknown) => String(e).slice(0, 100));
  if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);

  const updated = await prisma.webhookEndpoint.updateMany({
    where: { id: endpointId, agencyId },
    data: data as any,
  });
  if (updated.count === 0) return res.status(404).json({ error: "Webhook endpoint not found" });

  const endpoint = await prisma.webhookEndpoint.findUnique({
    where: { id: endpointId },
    select: { id: true, url: true, events: true, isActive: true, failCount: true, lastSentAt: true, createdAt: true, updatedAt: true },
  });
  return res.json(endpoint);
});

/** DELETE /webhooks/:endpointId — delete webhook endpoint */
router.delete("/:endpointId", async (req: any, res) => {
  const { agencyId } = req.user;
  if (!agencyId) return res.status(403).json({ error: "Agency membership required" });
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can manage webhooks" });

  const deleted = await prisma.webhookEndpoint.deleteMany({
    where: { id: req.params.endpointId, agencyId },
  });
  if (deleted.count === 0) return res.status(404).json({ error: "Webhook endpoint not found" });
  return res.json({ success: true });
});

/** POST /webhooks/:endpointId/test — send a test webhook */
router.post("/:endpointId/test", async (req: any, res) => {
  const { agencyId } = req.user;
  if (!agencyId) return res.status(403).json({ error: "Agency membership required" });
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can manage webhooks" });

  const endpoint = await prisma.webhookEndpoint.findFirst({
    where: { id: req.params.endpointId, agencyId },
  });
  if (!endpoint) return res.status(404).json({ error: "Webhook endpoint not found" });

  const urlCheck = await validateExternalUrlWithDns(endpoint.url);
  if (!urlCheck.valid) return res.status(400).json({ error: urlCheck.error ?? "Invalid webhook URL" });

  const payload = JSON.stringify({
    event: "test",
    timestamp: new Date().toISOString(),
    data: { message: "This is a test webhook from Sabuji" },
  });
  const signature = crypto
    .createHmac("sha256", endpoint.secret)
    .update(payload)
    .digest("hex");

  try {
    const response = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Sabuji-Signature": signature,
        "X-Sabuji-Event": "test",
      },
      body: payload,
      signal: AbortSignal.timeout(10_000),
    });

    return res.json({
      success: response.ok,
      statusCode: response.status,
      statusText: response.statusText,
    });
  } catch (err: any) {
    return res.json({
      success: false,
      error: "Connection to webhook URL failed",
    });
  }
});

export { router as webhookRoutes };
