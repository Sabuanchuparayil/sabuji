import { Router } from "express";
import { benchmarksInternalRouter } from "./benchmarks";
import { prisma } from "../lib/db";
import { decrypt } from "../lib/encryption";
import { getPlanLimitsForAgency, syncPlanFeatures } from "../lib/plan-limits";
import { hasClientPortalAccess } from "../lib/client-portal-access";
import { isFeatureEnabled, getAllFeaturesForAgency } from "../lib/feature-access";
import { getServiceUrl } from "../lib/env";
import { internalFetch } from "../lib/internal-fetch";
import { agencyAddonColumnForParam } from "../lib/agency-addon";

const router = Router();

router.use("/benchmarks", benchmarksInternalRouter);

/** GET /internal/users/:userId/export-data - GDPR export: agency (if agencyId provided), notifications for user */
router.get("/users/:userId/export-data", async (req, res) => {
  const { userId } = req.params;
  const agencyId = (req.query.agencyId as string) || null;
  let agency: { id: string; name: string; slug: string; plan: string; timezone: string | null; createdAt: Date } | null = null;
  if (agencyId) {
    const a = await prisma.agency.findUnique({
      where: { id: agencyId },
      select: { id: true, name: true, slug: true, plan: true, timezone: true, createdAt: true },
    });
    if (a) agency = a;
  }
  const notifications = await prisma.notification.findMany({
    where: { userId },
    select: { id: true, type: true, title: true, body: true, link: true, readAt: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  return res.json({
    agency: agency ? { id: agency.id, name: agency.name, slug: agency.slug, plan: agency.plan, timezone: agency.timezone, joinedAt: agency.createdAt } : null,
    notifications: notifications.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      link: n.link,
      readAt: n.readAt,
      createdAt: n.createdAt,
    })),
  });
});

/** POST /internal/users/:userId/delete - GDPR deletion: remove user data from Platform */
router.post("/users/:userId/delete", async (req, res) => {
  const { userId } = req.params;
  await prisma.notification.deleteMany({ where: { userId } });
  return res.json({ ok: true });
});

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

/** GET /internal/agency/:agencyId/client-portal — whether stakeholder Brand Portal is enabled (clients-service) */
router.get("/agency/:agencyId/client-portal", async (req, res) => {
  const { agencyId } = req.params;
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { id: true },
  });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  const enabled = await hasClientPortalAccess(agencyId);
  return res.json({ enabled });
});

/** GET /internal/agency/:agencyId/portal-branding — partner white-label for stakeholder portal (clients-service) */
router.get("/agency/:agencyId/portal-branding", async (req, res) => {
  const { agencyId } = req.params;
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { name: true, whiteLabelConfig: true },
  });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  return res.json({
    agencyName: agency.name,
    whiteLabelConfig: agency.whiteLabelConfig,
  });
});

/** GET /internal/agency/:agencyId/plan-limits - returns { maxClients, maxContentPerMonth } for plan limits check */
router.get("/agency/:agencyId/plan-limits", async (req, res) => {
  const { agencyId } = req.params;
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { plan: true, creditExempt: true },
  });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  const limits = await getPlanLimitsForAgency(agencyId);
  return res.json(limits);
});

/** POST /internal/notifications - create notifications. Body: { userIds: string[], type, title, body?, link?, metadata?, agencyId? } */
router.post("/notifications", async (req, res) => {
  const { userIds, type, title, body, link, metadata, agencyId } = req.body ?? {};
  if (!Array.isArray(userIds) || userIds.length === 0 || !type || !title) {
    return res.status(400).json({ error: "userIds (array), type, title required" });
  }
  const created = await prisma.notification.createMany({
    data: userIds.map((userId: string) => ({
      userId: String(userId),
      agencyId: agencyId ?? null,
      type: String(type),
      title: String(title),
      body: body != null ? String(body) : null,
      link: link != null ? String(link) : null,
      metadata: metadata != null ? (metadata as object) : undefined,
    })),
  });
  return res.status(201).json({ count: created.count });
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
  if (!agency) return res.status(404).json({ ok: false, error: "Agency not found" });
  if (agency.creditExempt) return res.json({ ok: true });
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
  if (!agency) return res.status(404).json({ ok: false, error: "Agency not found" });
  if (agency.creditExempt) return res.json({ ok: true });
  await prisma.agency.update({
    where: { id: agencyId },
    data: { credits: { increment: amount } },
  });
  return res.json({ ok: true });
});

/** POST /internal/api-usage/record - body: { agencyId, action, count? }. Records API usage for metering. */
router.post("/api-usage/record", async (req, res) => {
  const { agencyId, action, count = 1 } = req.body ?? {};
  if (!agencyId || !action || typeof action !== "string") {
    return res.status(400).json({ error: "agencyId and action required" });
  }
  const n = Math.max(1, Math.min(10000, typeof count === "number" ? count : 1));
  const now = new Date();
  const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  try {
    await prisma.apiUsage.upsert({
      where: {
        agencyId_action_month: { agencyId, action, month },
      },
      create: { agencyId, action, month, count: n },
      update: { count: { increment: n } },
    });
  } catch (e) {
    if ((e as { code?: string })?.code === "P2003") {
      return res.status(404).json({ error: "Agency not found" });
    }
    throw e;
  }
  return res.json({ ok: true });
});

/** GET /internal/api-usage/:agencyId - returns usage summary for agency (by month, by action). */
router.get("/api-usage/:agencyId", async (req, res) => {
  const { agencyId } = req.params;
  const month = req.query.month as string | undefined;
  const rows = await prisma.apiUsage.findMany({
    where: { agencyId, ...(month ? { month } : {}) },
    orderBy: [{ month: "desc" }, { action: "asc" }],
    take: 100,
  });
  const byMonth: Record<string, Record<string, number>> = {};
  let total = 0;
  for (const r of rows) {
    if (!byMonth[r.month]) byMonth[r.month] = {};
    byMonth[r.month][r.action] = r.count;
    total += r.count;
  }
  return res.json({ byMonth, total, rows });
});

/** POST /internal/subscription/sync - body: { agencyId, stripeCustomerId?, stripeSubscriptionId?, plan? }. Update agency subscription state. */
router.post("/subscription/sync", async (req, res) => {
  const { agencyId, stripeCustomerId, stripeSubscriptionId, plan } = req.body ?? {};
  if (!agencyId) return res.status(400).json({ error: "agencyId required" });
  const agency = await prisma.agency.findUnique({ where: { id: agencyId }, select: { id: true } });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  const data: Record<string, unknown> = {};
  if (stripeCustomerId !== undefined) data.stripeCustomerId = stripeCustomerId ?? null;
  if (stripeSubscriptionId !== undefined) data.stripeSubscriptionId = stripeSubscriptionId ?? null;
  if (plan !== undefined) data.plan = plan ?? "starter";
  if (Object.keys(data).length === 0) return res.json({ ok: true });
  await prisma.agency.update({
    where: { id: agencyId },
    data: data as any,
  });
  if (plan) {
    await syncPlanFeatures(agencyId, String(plan)).catch(() => {});
  }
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

/** POST /internal/create-agency-with-user — atomic B2B/B2C signup. Creates agency + user in auth-service. */
router.post("/create-agency-with-user", async (req, res) => {
  const { name, email, password, mode = "business", profileImage } = req.body ?? {};
  if (!name || !email) return res.status(400).json({ error: "name and email required" });

  const normalizedEmail = String(email).trim().toLowerCase();
  const slug = normalizedEmail.split("@")[0].replace(/[^a-z0-9-]/g, "-").slice(0, 40) + "-" + Date.now().toString(36);
  const agencyMode = mode === "agency" ? "AGENCY" : "BUSINESS";
  const plan = mode === "agency" ? "agency_starter" : "starter";
  const agencyRole = mode === "agency" ? "AGENCY_SUPER_ADMIN" : "AGENCY_SUPER_ADMIN";

  try {
    const agency = await prisma.agency.create({
      data: {
        name: mode === "agency" ? `${String(name).trim()}'s Agency` : `${String(name).trim()}'s Brand`,
        slug,
        plan,
        mode: agencyMode,
        credits: 0,
        creditExempt: false,
      },
    });

    const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
    const createUserRes = await internalFetch(`${authUrl}/internal/create-user`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: normalizedEmail,
        name: String(name).trim(),
        password: String(password),
        agencyId: agency.id,
        agencyRole,
        profileImage: profileImage ?? null,
      }),
    });

    if (!createUserRes.ok) {
      await prisma.agency.delete({ where: { id: agency.id } }).catch(() => {});
      const err = await createUserRes.json().catch(() => ({}));
      return res.status(createUserRes.status).json(err);
    }

    const userData = await createUserRes.json();
    return res.status(201).json({ agency: { id: agency.id, name: agency.name, mode: agencyMode }, user: userData });
  } catch (e) {
    console.error("[create-agency-with-user] error:", e);
    return res.status(500).json({ error: "Failed to create account" });
  }
});

/** GET /internal/agency/:agencyId/features - returns plan feature booleans */
router.get("/agency/:agencyId/features", async (req, res) => {
  const { agencyId } = req.params;
  const result = await getAllFeaturesForAgency(agencyId);
  return res.json(result);
});

/** GET /internal/agency/:agencyId/feature/:feature - returns { enabled: boolean } */
router.get("/agency/:agencyId/feature/:feature", async (req, res) => {
  const { agencyId, feature } = req.params;
  const enabled = await isFeatureEnabled(agencyId, feature);
  return res.json({ enabled });
});

/** GET /internal/agency/:agencyId/addon/:addon - returns { enabled: boolean } for purchased add-ons */
router.get("/agency/:agencyId/addon/:addon", async (req, res) => {
  const { agencyId, addon } = req.params;
  const col = agencyAddonColumnForParam(addon);
  if (!col) return res.json({ enabled: false });
  const agency = await prisma.agency.findUnique({ where: { id: agencyId }, select: { [col]: true } });
  if (!agency) return res.status(404).json({ enabled: false });
  return res.json({ enabled: !!(agency as Record<string, unknown>)[col] });
});

/** Admin-level provider chain: action assignments, then global configs (same as agency fallback). */
async function getAdminLevelAiProviders(action: string): Promise<{ apiKey: string; model: string; provider: string }[]> {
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
    } catch (decErr) {
      console.error(`[ai-config] decrypt failed for provider ${a.config.provider}: ${decErr instanceof Error ? decErr.message : decErr}`);
    }
  }
  if (providers.length > 0) return providers;
  const globalConfigs = await prisma.apiProviderConfig.findMany({
    where: { isActive: true },
    orderBy: { priority: "asc" },
  });
  const globalProviders: { apiKey: string; model: string; provider: string }[] = [];
  for (const c of globalConfigs) {
    try {
      const apiKey = decrypt(c.apiKey);
      globalProviders.push({ apiKey, model: c.model, provider: c.provider });
    } catch {
      /* skip */
    }
  }
  return globalProviders;
}

const DEFAULT_PULSE_AGENT_NAMES = ["Vinod", "Anjana", "Revathy", "Sarah", "Stephen"];

/** GET /internal/system/ai-config — platform-wide AI chain (no agency). Used by marketing Pulse chatbot. Query: ?action=pulse_chat */
router.get("/system/ai-config", async (req, res) => {
  const action = (req.query.action as string) || "pulse_chat";
  const providers = await getAdminLevelAiProviders(action);
  if (providers.length > 0) {
    console.log(`[system-ai-config] action=${action} providers=${providers.length}`);
    return res.json({ useSystemApi: true, providers });
  }
  return res.json({ useSystemApi: true });
});

/** GET /internal/pulse-chatbot-public — agent display names for marketing chatbot (no secrets). */
router.get("/pulse-chatbot-public", async (_req, res) => {
  const row = await prisma.platformSetting.findUnique({ where: { key: "pulse_chatbot_agent_names" } });
  if (!row?.value) {
    return res.json({ agentNames: DEFAULT_PULSE_AGENT_NAMES });
  }
  try {
    const raw = decrypt(row.value);
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.every((x) => typeof x === "string" && String(x).trim().length > 0)) {
      return res.json({ agentNames: parsed.map((s) => String(s).trim()).filter(Boolean).slice(0, 50) });
    }
  } catch {
    /* fall through */
  }
  return res.json({ agentNames: DEFAULT_PULSE_AGENT_NAMES });
});

/** GET /internal/agency/:agencyId/ai-config - for AI key resolution. Query: ?action=strategy|content|discovery|trend_analysis */
router.get("/agency/:agencyId/ai-config", async (req, res) => {
  const { agencyId } = req.params;
  const action = (req.query.action as string) || "content";

  const ownApi = await prisma.agencyFeature.findUnique({
    where: { agencyId_feature: { agencyId, feature: "own_api" } },
  });
  let ownApiEnabled = ownApi?.enabled ?? false;
  if (!ownApiEnabled) {
    const ag = await prisma.agency.findUnique({ where: { id: agencyId }, select: { plan: true } });
    if (ag?.plan) {
      const pl = await prisma.planLimit.findUnique({
        where: { plan: ag.plan.toLowerCase(), isActive: true },
        select: { ownApiKeys: true },
      });
      if (pl?.ownApiKeys) ownApiEnabled = true;
    }
  }
  console.log(`[ai-config] agencyId=${agencyId}, action=${action}, ownApi=${ownApiEnabled}`);

  // When ownApi is enabled, try agency-specific configs first
  if (ownApiEnabled) {
    const configs = await prisma.agencyApiConfig.findMany({
      where: { agencyId, isActive: true },
      orderBy: { provider: "asc" },
    });
    const agencyProviders: { apiKey: string; model: string; provider: string }[] = [];
    for (const c of configs) {
      try {
        const apiKey = decrypt(c.apiKey);
        agencyProviders.push({ apiKey, model: c.model, provider: c.provider });
      } catch (decErr) {
        console.error(`[ai-config] decrypt failed for agency provider ${c.provider}: ${decErr instanceof Error ? decErr.message : decErr}`);
      }
    }
    if (agencyProviders.length > 0) {
      console.log(`[ai-config] returning ${agencyProviders.length} agency providers: ${agencyProviders.map(p => p.provider).join(", ")}`);
      return res.json({ useSystemApi: true, providers: agencyProviders });
    }
    console.log(`[ai-config] ownApi=true but no agency configs found, falling through to admin-level configs`);
  }

  // Admin-level: action-specific assignments first, then global provider configs
  const providers = await getAdminLevelAiProviders(action);
  console.log(`[ai-config] action=${action} admin-level providers: ${providers.length}`);
  if (providers.length > 0) {
    console.log(`[ai-config] returning ${providers.length} providers: ${providers.map((p) => p.provider).join(", ")}`);
    return res.json({ useSystemApi: true, providers });
  }
  return res.json({ useSystemApi: true });
});

/** GET /internal/roles/:id - fetch custom role by ID (used by auth-service for JWT permissions) */
router.get("/roles/:id", async (req, res) => {
  const { id } = req.params;
  const role = await prisma.customRole.findUnique({ where: { id } });
  if (!role) return res.status(404).json({ error: "Role not found" });
  return res.json({ id: role.id, name: role.name, permissions: role.permissions, tier: role.tier, isActive: role.isActive });
});

/** GET /internal/settings/:keys — resolve one or more platform setting values (decrypted).
 *  Keys are comma-separated. Returns DB value first, then env var fallback. */
router.get("/settings/:keys", async (req, res) => {
  const keys = (req.params.keys ?? "").split(",").map((k) => k.trim()).filter(Boolean);
  if (keys.length === 0) return res.status(400).json({ error: "keys required" });

  const rows = await prisma.platformSetting.findMany({ where: { key: { in: keys } } });
  const dbMap = new Map(rows.map((r) => [r.key, r.value]));

  const result: Record<string, string | null> = {};
  for (const key of keys) {
    const dbVal = dbMap.get(key);
    if (dbVal) {
      try { result[key] = decrypt(dbVal); } catch { result[key] = null; }
    } else {
      result[key] = process.env[key]?.trim() || null;
    }
  }
  return res.json(result);
});

export { router as internalRoutes };
