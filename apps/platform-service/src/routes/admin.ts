import crypto from "crypto";
import { svcLog, probeBrevoApiKey, probePlunkApiKey, probeResendApiKey, DEFAULT_PULSE_AGENT_NAMES, resolveProviderApiKey } from "@sabuji/shared";
import { Router, type Request, type Response } from "express";
import type { Prisma } from "../generated/platform-client/client";
import { requireAuth, requirePlatformAdmin } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { encrypt, decrypt } from "../lib/encryption";
import { getServiceUrl } from "../lib/env";
import { resolveSetting } from "../lib/resolve-setting";
import { internalFetch } from "../lib/internal-fetch";
import { ROLE_TEMPLATES, PERMISSIONS, ALL_PERMISSIONS } from "@sabuji/types";
import { testProviderConnection } from "../lib/test-provider";
import { syncPlanFeatures } from "../lib/plan-limits";
import { isSchemaDriftError } from "../lib/prisma-errors";
import { mergePulseLeadTemplates, type PulseLeadMessageTemplates } from "../lib/pulse-lead-template-defaults";
import { startingCreditsForPlan } from "../lib/plan-credits";

const router = Router();
router.use(requireAuth);
router.use(requirePlatformAdmin);

const AI_ACTIONS = ["strategy", "content", "discovery", "trend_analysis", "pulse_chat", "intelligence", "image_generation", "video_generation"] as const;

const MEDIA_ACTION_PROVIDERS: Record<string, Set<string>> = {
  image_generation: new Set(["meta", "fal"]),
  video_generation: new Set(["fal", "meta"]),
};

const VALID_PERMISSION_SET = new Set<string>(ALL_PERMISSIONS);

/** Logs Prisma error code + meta (e.g. missing column) for production debugging. */
function logPrismaError(route: string, err: unknown): void {
  const e = err as { code?: string; message?: string; meta?: unknown } | null;
  svcLog.error(route, {
    code: e?.code,
    meta: e?.meta,
    err: err instanceof Error ? err.message : String(err),
  });
}

function filterAllowedPermissions(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((p): p is string => typeof p === "string" && VALID_PERMISSION_SET.has(p))
    .slice(0, 50);
}

async function getUserAndClientCountsByAgency(): Promise<{
  users: Record<string, number>;
  clients: Record<string, number>;
}> {
  const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
  const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
  try {
    const [uRes, cRes] = await Promise.all([
      internalFetch(`${authUrl}/internal/stats/user-counts-by-agency`),
      internalFetch(`${clientsUrl}/internal/stats/client-counts-by-agency`),
    ]);
    const users = uRes.ok ? ((await uRes.json()) as Record<string, number>) : {};
    const clients = cRes.ok ? ((await cRes.json()) as Record<string, number>) : {};
    return { users, clients };
  } catch {
    return { users: {}, clients: {} };
  }
}

async function logAdminAction(
  userId: string,
  action: string,
  resourceType: string,
  resourceId: string | null,
  details?: Record<string, unknown>
) {
  await prisma.adminAuditLog.create({
    data: { userId, action, resourceType, resourceId, details: details == null ? undefined : (details as Prisma.InputJsonValue) },
  });
}

/** GET /admin/gtm-metrics — AN-002 funnel KPIs */
router.get("/gtm-metrics", async (_req, res) => {
  try {
    const { getGtmMetrics } = await import("../lib/gtm-metrics");
    return res.json(await getGtmMetrics());
  } catch (e) {
    logPrismaError("[admin/gtm-metrics]", e);
    return res.status(500).json({ error: "Failed to load GTM metrics" });
  }
});

/** GET /admin/agencies */
router.get("/agencies", async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 50));
    const skip = (page - 1) * limit;
    const [agencies, total, countMaps] = await Promise.all([
      prisma.agency.findMany({
        orderBy: { createdAt: "desc" },
        take: limit,
        skip,
      }),
      prisma.agency.count(),
      getUserAndClientCountsByAgency(),
    ]);
    const agencyIds = agencies.map((a) => a.id);
    const inviteCounts: Record<string, number> = {};
    if (agencyIds.length > 0) {
      try {
        const inviteRows = await prisma.agencyInvite.groupBy({
          by: ["agencyId"],
          where: { agencyId: { in: agencyIds } },
          _count: { id: true },
        });
        for (const r of inviteRows) {
          inviteCounts[r.agencyId] = r._count.id;
        }
      } catch {
        /* adapter may not support this groupBy — fall back to zero */
      }
    }
    const withCounts = agencies.map((a) => ({
      ...a,
      _count: {
        agencyInvites: inviteCounts[a.id] ?? 0,
        users: countMaps.users[a.id] ?? 0,
        clients: countMaps.clients[a.id] ?? 0,
      },
    }));
    return res.json({ items: withCounts, total, page, limit });
  } catch (err) {
    logPrismaError("[GET /admin/agencies]", err);
    if (isSchemaDriftError(err)) {
      return res.status(503).json({
        error:
          "Database schema is out of date. Redeploy platform-service so Prisma migrations run, or run: pnpm --filter platform-service exec prisma migrate deploy",
        code: "SCHEMA_DRIFT",
      });
    }
    return res.status(500).json({ error: "Failed to load agencies" });
  }
});

/** POST /admin/agencies */
router.post("/agencies", async (req: any, res) => {
  const { name, slug, plan, credits, adminEmail, adminName, adminPassword } = req.body ?? {};
  if (!name || !slug) return res.status(400).json({ error: "name and slug are required" });
  const normalized = String(slug).trim().toLowerCase().replace(/\s+/g, "-");
  const existing = await prisma.agency.findUnique({ where: { slug: normalized } });
  if (existing) return res.status(400).json({ error: "An agency with this identifier already exists" });
  const resolvedPlan = typeof plan === "string" && plan.trim() ? plan.trim() : "launch";
  const agency = await prisma.agency.create({
    data: {
      name: String(name).trim(),
      slug: normalized,
      plan: resolvedPlan,
      credits:
        typeof credits === "number" && credits >= 0
          ? credits
          : startingCreditsForPlan(resolvedPlan),
    },
  });
  await logAdminAction(req.user.sub, "agency.create", "Agency", agency.id, { name: agency.name, slug: agency.slug });

  if (adminEmail && adminPassword) {
    try {
      const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
      const userRes = await internalFetch(`${authUrl}/internal/create-user`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(adminEmail).trim(),
          password: String(adminPassword),
          name: adminName ? String(adminName).trim() : String(adminEmail).split("@")[0],
          agencyId: agency.id,
          agencyRole: "AGENCY_SUPER_ADMIN",
        }),
      });
      if (!userRes.ok) {
        const err = await userRes.json().catch(() => ({}));
        return res.status(201).json({ ...agency, adminWarning: err.error || "User creation failed — invite them manually" });
      }
      await logAdminAction(req.user.sub, "agency.create_admin", "User", null, { agencyId: agency.id, email: adminEmail });
    } catch {
      return res.status(201).json({ ...agency, adminWarning: "Could not create admin user — invite them manually" });
    }
  }

  return res.status(201).json(agency);
});

/** GET /admin/agencies/:agencyId */
router.get("/agencies/:agencyId", async (req, res) => {
  try {
    const agency = await prisma.agency.findUnique({
      where: { id: req.params.agencyId },
    });
    if (!agency) return res.status(404).json({ error: "Agency not found" });
    const [inviteCount, countMaps] = await Promise.all([
      prisma.agencyInvite.count({ where: { agencyId: agency.id } }).catch(() => 0),
      getUserAndClientCountsByAgency(),
    ]);
    return res.json({
      ...agency,
      _count: {
        agencyInvites: inviteCount,
        users: countMaps.users[agency.id] ?? 0,
        clients: countMaps.clients[agency.id] ?? 0,
      },
    });
  } catch (err) {
    svcLog.error("[GET /admin/agencies/:id]", err instanceof Error ? err.message : err);
    return res.status(500).json({ error: "Failed to load agency" });
  }
});

/** PATCH /admin/agencies/:agencyId */
router.patch("/agencies/:agencyId", async (req: any, res) => {
  const { agencyId } = req.params;
  const agency = await prisma.agency.findUnique({ where: { id: agencyId } });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  const body = req.body ?? {};
  const {
    name,
    slug,
    plan,
    credits,
    creditExempt,
    suspended,
    whiteLabelConfig,
    clientPortalAddOn,
    clientPortalGrandfathered,
    videoGenerationAddOn,
    pulseBadgeEnabled,
  } = body;
  const data: Record<string, unknown> = {};
  if (typeof name === "string" && name.trim()) data.name = name.trim();
  if (whiteLabelConfig !== undefined) {
    data.whiteLabelConfig = whiteLabelConfig === null || whiteLabelConfig === "" ? null : (typeof whiteLabelConfig === "object" ? whiteLabelConfig : null);
  }
  if (typeof slug === "string" && slug.trim()) {
    const normalized = slug.trim().toLowerCase().replace(/\s+/g, "-");
    const existing = await prisma.agency.findFirst({ where: { slug: normalized, NOT: { id: agencyId } } });
    if (existing) return res.status(400).json({ error: "Slug already in use" });
    data.slug = normalized;
  }
  if (typeof plan === "string" && plan.trim()) {
    const pk = plan.trim().toLowerCase();
    const planRow = await prisma.planLimit.findUnique({
      where: { plan: pk, isActive: true },
      select: { plan: true },
    });
    if (!planRow) {
      return res.status(400).json({
        error: `Unknown or inactive plan "${plan.trim()}". Add it under Plan limits first, or choose an existing plan.`,
      });
    }
    data.plan = pk;
  }
  if (typeof credits === "number" && credits >= 0) data.credits = credits;
  if (typeof creditExempt === "boolean") data.creditExempt = creditExempt;
  if (typeof suspended === "boolean") data.suspended = suspended;
  if (typeof clientPortalAddOn === "boolean") data.clientPortalAddOn = clientPortalAddOn;
  if (typeof clientPortalGrandfathered === "boolean") data.clientPortalGrandfathered = clientPortalGrandfathered;
  if (typeof videoGenerationAddOn === "boolean") data.videoGenerationAddOn = videoGenerationAddOn;
  if (typeof pulseBadgeEnabled === "boolean") data.pulseBadgeEnabled = pulseBadgeEnabled;
  const updated = await prisma.agency.update({ where: { id: agencyId }, data: data as any });
  const action = data.suspended === true ? "agency.suspend" : data.suspended === false ? "agency.unsuspend" : "agency.update";
  await logAdminAction(req.user.sub, action, "Agency", agencyId, data);
  if (data.plan) {
    await syncPlanFeatures(agencyId, String(data.plan)).catch(() => {});
  }
  return res.json(updated);
});

const KNOWN_FEATURES = ["own_api", "trend_intelligence", "ad_management", "webhooks", "social_listening"] as const;

/** GET /admin/agencies/:agencyId/features - list all feature flags for agency */
router.get("/agencies/:agencyId/features", async (req, res) => {
  const { agencyId } = req.params;
  const agency = await prisma.agency.findUnique({ where: { id: agencyId } });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  const rows = await prisma.agencyFeature.findMany({
    where: { agencyId },
  });
  const map = new Map(rows.map((r) => [r.feature, r.enabled]));
  const features = KNOWN_FEATURES.map((feature) => ({
    feature,
    enabled: map.get(feature) ?? false,
  }));
  return res.json(features);
});

/** PUT /admin/agencies/:agencyId/features/:feature - enable/disable a feature */
router.put("/agencies/:agencyId/features/:feature", async (req: any, res) => {
  const { agencyId, feature } = req.params;
  const { enabled } = req.body ?? {};
  if (!KNOWN_FEATURES.includes(feature as any)) {
    return res.status(400).json({
      error: "Unknown feature. Use: own_api, trend_intelligence, ad_management, webhooks, social_listening",
    });
  }
  const agency = await prisma.agency.findUnique({ where: { id: agencyId } });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  const updated = await prisma.agencyFeature.upsert({
    where: {
      agencyId_feature: { agencyId, feature },
    },
    create: { agencyId, feature, enabled: !!enabled },
    update: { enabled: !!enabled },
  });
  await logAdminAction(req.user.sub, "agency.feature.update", "AgencyFeature", updated.id, { agencyId, feature, enabled: updated.enabled });
  return res.json(updated);
});

/** GET /admin/agencies/:agencyId/users - list agency users */
router.get("/agencies/:agencyId/users", async (req, res) => {
  const { agencyId } = req.params;
  const agency = await prisma.agency.findUnique({ where: { id: agencyId } });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
  const uRes = await internalFetch(`${authUrl}/internal/agency/${agencyId}/users`);
  if (!uRes.ok) return res.status(uRes.status).json(await uRes.json().catch(() => ({ error: "Failed to fetch users" })));
  const users = await uRes.json();
  return res.json(users);
});

/** POST /admin/agencies/:agencyId/users - create user with password */
router.post("/agencies/:agencyId/users", async (req: any, res) => {
  const { agencyId } = req.params;
  const { email, name, password, agencyRole } = req.body ?? {};
  const agency = await prisma.agency.findUnique({ where: { id: agencyId } });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  if (!email || !password) return res.status(400).json({ error: "email and password required" });
  const role = agencyRole && ["AGENCY_SUPER_ADMIN", "AGENCY_ADMIN", "AGENCY_EDITOR", "AGENCY_VIEWER"].includes(agencyRole) ? agencyRole : "AGENCY_EDITOR";
  const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
  const createRes = await internalFetch(`${authUrl}/internal/create-user`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: String(email).trim(),
      name: typeof name === "string" && name.trim() ? name.trim() : String(email).split("@")[0],
      password: String(password),
      agencyId,
      agencyRole: role,
    }),
  });
  const data = await createRes.json().catch(() => ({}));
  if (!createRes.ok) {
    if (data.code === "USER_EXISTS") return res.status(400).json({ error: "Email already registered. Use invite or reset password." });
    return res.status(createRes.status).json(data);
  }
  await logAdminAction(req.user.sub, "agency.user.create", "User", null, { agencyId, email: String(email).trim() });
  const uRes = await internalFetch(`${authUrl}/internal/agency/${agencyId}/users`);
  const users = uRes.ok ? await uRes.json() : [];
  return res.status(201).json(users);
});

/** POST /admin/users/:userId/set-password - reset user password */
router.post("/users/:userId/set-password", async (req: any, res) => {
  const { userId } = req.params;
  const { newPassword } = req.body ?? {};
  if (!newPassword) return res.status(400).json({ error: "newPassword required" });
  const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
  const pwRes = await internalFetch(`${authUrl}/internal/set-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, newPassword: String(newPassword) }),
  });
  const data = await pwRes.json().catch(() => ({}));
  if (!pwRes.ok) return res.status(pwRes.status).json(data);
  await logAdminAction(req.user.sub, "user.password.reset", "User", userId, {});
  return res.json({ ok: true });
});

/** Proxy to auth-service — platform staff users (auth requires JWT role PLATFORM_ADMIN). */
async function proxyAuthPlatformUsers(req: Request, res: Response, method: string, pathSuffix: string) {
  const u = (req as Request & { user?: { agencyId?: string | null; agencyRole?: string } }).user;
  if (!u || u.agencyId != null || u.agencyRole !== "PLATFORM_ADMIN") {
    return res.status(403).json({ error: "Platform administrator only" });
  }
  const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
  const authHeader = req.headers.authorization ?? "";
  const url = `${authUrl}/admin/users${pathSuffix}`;
  const init: RequestInit = { method, headers: { Authorization: authHeader } };
  if (method === "POST" || method === "PATCH") {
    (init.headers as Record<string, string>)["Content-Type"] = "application/json";
    init.body = JSON.stringify(req.body ?? {});
  }
  const r = await fetch(url, init);
  const data = await r.json().catch(() => ({}));
  return res.status(r.status).json(data);
}

/** GET /admin/platform-staff */
router.get("/platform-staff", async (req, res) => proxyAuthPlatformUsers(req, res, "GET", ""));

/** POST /admin/platform-staff */
router.post("/platform-staff", async (req, res) => proxyAuthPlatformUsers(req, res, "POST", ""));

/** PATCH /admin/platform-staff/:id */
router.patch("/platform-staff/:id", async (req, res) => {
  const u = (req as Request & { user?: { agencyId?: string | null; agencyRole?: string } }).user;
  if (!u || u.agencyId != null || u.agencyRole !== "PLATFORM_ADMIN") {
    return res.status(403).json({ error: "Platform administrator only" });
  }
  const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
  const authHeader = req.headers.authorization ?? "";
  const r = await fetch(`${authUrl}/admin/users/${encodeURIComponent(req.params.id)}`, {
    method: "PATCH",
    headers: { Authorization: authHeader, "Content-Type": "application/json" },
    body: JSON.stringify(req.body ?? {}),
  });
  const data = await r.json().catch(() => ({}));
  return res.status(r.status).json(data);
});

/** GET /admin/audit-logs */
router.get("/audit-logs", async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 100);
  const page = Math.max(1, Number(req.query.page) || 1);
  const offset = (page - 1) * limit;
  const actionQ = typeof req.query.action === "string" ? req.query.action.trim() : "";
  const actorQ = typeof req.query.actor === "string" ? req.query.actor.trim() : "";
  const fromRaw = typeof req.query.from === "string" ? req.query.from.trim() : "";
  const toRaw = typeof req.query.to === "string" ? req.query.to.trim() : "";

  const where: Prisma.AdminAuditLogWhereInput = {};
  if (actionQ) {
    where.action = { contains: actionQ, mode: "insensitive" };
  }
  const createdAt: Prisma.DateTimeFilter = {};
  if (fromRaw) {
    const d = new Date(fromRaw);
    if (!Number.isNaN(d.getTime())) createdAt.gte = d;
  }
  if (toRaw) {
    const d = new Date(toRaw);
    if (!Number.isNaN(d.getTime())) {
      const end = new Date(d);
      end.setHours(23, 59, 59, 999);
      createdAt.lte = end;
    }
  }
  if (Object.keys(createdAt).length > 0) {
    where.createdAt = createdAt;
  }

  if (actorQ.length >= 2) {
    try {
      const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
      const sRes = await internalFetch(`${authUrl}/internal/users/search-ids?q=${encodeURIComponent(actorQ)}`);
      if (sRes.ok) {
        const data = (await sRes.json()) as { ids?: string[] };
        const actorUserIds = Array.isArray(data.ids) ? data.ids : [];
        if (actorUserIds.length === 0) {
          return res.json({ logs: [], total: 0, page });
        }
        where.userId = { in: actorUserIds };
      }
    } catch {
      /* ignore actor filter if auth unreachable */
    }
  }

  const [logs, total] = await Promise.all([
    prisma.adminAuditLog.findMany({ where, orderBy: { createdAt: "desc" }, take: limit, skip: offset }),
    prisma.adminAuditLog.count({ where }),
  ]);
  const userIds = [...new Set(logs.map((l) => l.userId))];
  let userMap: Record<string, { name: string; email: string }> = {};
  if (userIds.length > 0) {
    try {
      const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
      const uRes = await internalFetch(`${authUrl}/internal/users?ids=${userIds.join(",")}`);
      if (uRes.ok) {
        const users = (await uRes.json()) as { id: string; name: string; email: string }[];
        userMap = Object.fromEntries(users.map((u) => [u.id, { name: u.name, email: u.email }]));
      }
    } catch {
      // ignore; frontend falls back to userId
    }
  }
  const enriched = logs.map((log) => ({
    ...log,
    user: userMap[log.userId] ?? undefined,
  }));
  return res.json({ logs: enriched, total, page });
});

/** GET /admin/api-settings - list API provider configs and AI action assignments */
router.get("/api-settings", async (_req, res) => {
  const [configs, assignments] = await Promise.all([
    prisma.apiProviderConfig.findMany({ orderBy: [{ priority: "asc" }, { provider: "asc" }] }),
    prisma.aiActionAssignment.findMany({
      orderBy: [{ action: "asc" }, { priority: "asc" }],
      include: { config: { select: { id: true, provider: true, displayName: true, model: true, isActive: true } } },
    }),
  ]);
  const masked = configs.map((c) => {
    let keyPreview = "";
    try {
      const { apiKey: raw } = resolveProviderApiKey(c.apiKey, c.provider, { model: c.model, displayName: c.displayName });
      keyPreview = raw.length > 12 ? `${raw.slice(0, 8)}...${raw.slice(-4)}` : "****";
    } catch {
      keyPreview = c.apiKey ? `${c.apiKey.slice(0, 8)}...` : "";
    }
    return { ...c, apiKey: keyPreview };
  });
  const byAction: Record<string, { configId: string; provider: string; displayName: string; model: string; isActive: boolean }[]> = {};
  for (const a of AI_ACTIONS) byAction[a] = [];
  for (const a of assignments) {
    if (AI_ACTIONS.includes(a.action as any) && a.config) {
      byAction[a.action].push({
        configId: a.config.id,
        provider: a.config.provider,
        displayName: a.config.displayName,
        model: a.config.model,
        isActive: a.config.isActive,
      });
    }
  }
  return res.json({ configs: masked, aiAssignments: byAction });
});

/** POST /admin/api-settings - create API provider config */
router.post("/api-settings", async (req: any, res) => {
  const body = req.body ?? {};
  const {
    provider,
    displayName,
    apiKey,
    model,
    isActive = true,
    priority = 0,
    maxTokens = 4000,
    costPer1kIn = 0,
    costPer1kOut = 0,
    notes,
  } = body;
  if (!provider || !displayName || !apiKey || !model) {
    return res.status(400).json({ error: "provider, displayName, apiKey, model required" });
  }
  const config = await prisma.apiProviderConfig.create({
    data: {
      provider: String(provider).trim().toLowerCase(),
      displayName: String(displayName).trim(),
      apiKey: encrypt(String(apiKey)),
      model: String(model),
      isActive: !!isActive,
      priority: Number(priority) || 0,
      maxTokens: Number(maxTokens) || 4000,
      costPer1kIn: Number(costPer1kIn) || 0,
      costPer1kOut: Number(costPer1kOut) || 0,
      notes: notes != null ? String(notes) : null,
    },
  });
  await logAdminAction(req.user.sub, "api_settings.create", "ApiProviderConfig", config.id, {
    provider: config.provider,
    displayName: config.displayName,
    model: config.model,
  });
  return res.status(201).json({ ...config, apiKey: maskKey(String(apiKey)) });
});

/** PATCH /admin/api-settings - update API provider config */
router.patch("/api-settings", async (req: any, res) => {
  const body = req.body ?? {};
  const { id, ...rest } = body;
  if (!id) return res.status(400).json({ error: "id required" });
  const data: Record<string, unknown> = {};
  if (rest.provider !== undefined) data.provider = String(rest.provider).trim().toLowerCase();
  if (rest.displayName !== undefined) data.displayName = String(rest.displayName).trim();
  if (rest.apiKey && String(rest.apiKey).trim()) data.apiKey = encrypt(String(rest.apiKey).trim());
  if (rest.model !== undefined) data.model = String(rest.model);
  if (rest.isActive !== undefined) data.isActive = !!rest.isActive;
  if (rest.priority !== undefined) data.priority = Number(rest.priority);
  if (rest.maxTokens !== undefined) data.maxTokens = Number(rest.maxTokens);
  if (rest.costPer1kIn !== undefined) data.costPer1kIn = Number(rest.costPer1kIn);
  if (rest.costPer1kOut !== undefined) data.costPer1kOut = Number(rest.costPer1kOut);
  if (rest.notes !== undefined) data.notes = rest.notes != null ? String(rest.notes) : null;
  const config = await prisma.apiProviderConfig.update({
    where: { id: String(id) },
    data: data as any,
  });
  await logAdminAction(req.user.sub, "api_settings.update", "ApiProviderConfig", String(id), {
    fields: Object.keys(data),
  });
  let keyPreview = "";
  try {
    const { apiKey: raw } = resolveProviderApiKey(config.apiKey, config.provider, {
      model: config.model,
      displayName: config.displayName,
    });
    keyPreview = raw.length > 12 ? `${raw.slice(0, 8)}...${raw.slice(-4)}` : "****";
  } catch {
    keyPreview = "****";
  }
  return res.json({ ...config, apiKey: keyPreview });
});

/** DELETE /admin/api-settings?id=... */
router.delete("/api-settings", async (req: any, res) => {
  const id = req.query.id;
  if (!id || typeof id !== "string") return res.status(400).json({ error: "id query required" });
  await prisma.apiProviderConfig.delete({ where: { id } });
  await logAdminAction(req.user.sub, "api_settings.delete", "ApiProviderConfig", id, {});
  return res.json({ ok: true });
});

/** POST /admin/api-settings/test - test one or all API provider connections. Body: { id?: string }. */
router.post("/api-settings/test", async (req: any, res) => {
  const id = req.body?.id;
  const where = id ? { id: String(id) } : { isActive: true };
  const configs = await prisma.apiProviderConfig.findMany({ where, orderBy: [{ priority: "asc" }, { provider: "asc" }] });
  const results: { id: string; provider: string; displayName: string; model: string; status: "ok" | "error"; message?: string }[] = [];
  for (const c of configs) {
    let apiKey: string;
    try {
      ({ apiKey } = resolveProviderApiKey(c.apiKey, c.provider, { model: c.model, displayName: c.displayName }));
    } catch {
      results.push({ id: c.id, provider: c.provider, displayName: c.displayName, model: c.model, status: "error", message: "Could not decrypt API key (wrong ENCRYPTION_KEY?)" });
      continue;
    }
    const out = await testProviderConnection(c.provider, apiKey, c.model);
    results.push({
      id: c.id,
      provider: c.provider,
      displayName: c.displayName,
      model: c.model,
      status: out.status,
      ...(out.status === "error" ? { message: out.message } : {}),
    });
  }
  await logAdminAction(req.user.sub, "api_settings.test", "ApiProviderConfig", id ? String(id) : "all", {
    tested: results.length,
    okCount: results.filter((r) => r.status === "ok").length,
  });
  return res.json({ results });
});

/** GET /admin/ai-actions - list action assignments with fallback chains */
router.get("/ai-actions", async (_req, res) => {
  const assignments = await prisma.aiActionAssignment.findMany({
    orderBy: [{ action: "asc" }, { priority: "asc" }],
    include: {
      config: { select: { id: true, provider: true, displayName: true, model: true, isActive: true } },
    },
  });
  const byAction: Record<string, { configId: string; provider: string; displayName: string; model: string; isActive: boolean }[]> = {};
  for (const a of AI_ACTIONS) byAction[a] = [];
  for (const a of assignments) {
    if (AI_ACTIONS.includes(a.action as any)) {
      byAction[a.action].push({
        configId: a.config.id,
        provider: a.config.provider,
        displayName: a.config.displayName,
        model: a.config.model,
        isActive: a.config.isActive,
      });
    }
  }
  return res.json({
    actions: AI_ACTIONS,
    assignments: byAction,
  });
});

/** GET /admin/plans - list all plan limit templates */
router.get("/plans", async (_req, res) => {
  try {
    const plans = await prisma.planLimit.findMany({
      orderBy: [{ sortOrder: "asc" }, { plan: "asc" }],
      take: 50,
    });
    return res.json(plans);
  } catch (err) {
    logPrismaError("[GET /admin/plans]", err);
    if (isSchemaDriftError(err)) {
      return res.status(503).json({
        error:
          "Database schema is out of date. Redeploy platform-service so Prisma migrations run, or run: pnpm --filter platform-service exec prisma migrate deploy",
        code: "SCHEMA_DRIFT",
      });
    }
    return res.status(500).json({ error: "Failed to load plans" });
  }
});

/** POST /admin/plans - create plan template */
router.post("/plans", async (req: any, res) => {
  const body = req.body ?? {};
  const {
    plan, displayName, maxClients, maxContentPerMonth, maxCampaigns, maxTeamMembers,
    maxPlatformConnections, maxApiCallsPerMonth, priceMonthlyCents, priceAnnualCents,
    clientPortal,
    videoTrialGenerationsPerMonth, videoTrialMaxSeconds, videoGenerationIncluded,
    isActive = true, sortOrder = 0,
  } = body;
  if (!plan || !displayName) return res.status(400).json({ error: "plan and displayName required" });
  const key = String(plan).trim().toLowerCase();
  const existing = await prisma.planLimit.findUnique({ where: { plan: key } });
  if (existing) return res.status(400).json({ error: "Plan already exists" });
  const num = (v: unknown): number | null => {
    if (v === null || v === "" || v === undefined) return null;
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };
  const created = await prisma.planLimit.create({
    data: {
      plan: key,
      displayName: String(displayName).trim(),
      description: body.description ? String(body.description).trim() : null,
      maxClients: num(maxClients) ?? null,
      maxContentPerMonth: num(maxContentPerMonth) ?? null,
      maxCampaigns: num(maxCampaigns) ?? null,
      maxTeamMembers: num(maxTeamMembers) ?? null,
      maxPlatformConnections: num(maxPlatformConnections) ?? null,
      maxApiCallsPerMonth: num(maxApiCallsPerMonth) ?? null,
      priceMonthlyCents: num(priceMonthlyCents) ?? null,
      priceAnnualCents: num(priceAnnualCents) ?? null,
      stripePriceIdMonthly: body.stripePriceIdMonthly ? String(body.stripePriceIdMonthly).trim() : null,
      stripePriceIdAnnual: body.stripePriceIdAnnual ? String(body.stripePriceIdAnnual).trim() : null,
      adManagement: !!body.adManagement,
      trendIntelligence: !!body.trendIntelligence,
      socialListening: !!body.socialListening,
      ownApiKeys: !!body.ownApiKeys || !!body.apiAccess,
      whiteLabel: !!body.whiteLabel,
      prioritySupport: !!body.prioritySupport,
      webhooks: !!body.webhooks,
      clientPortal: !!clientPortal,
      videoTrialGenerationsPerMonth: num(videoTrialGenerationsPerMonth),
      videoTrialMaxSeconds: num(videoTrialMaxSeconds),
      videoGenerationIncluded: !!videoGenerationIncluded,
      isActive: !!isActive,
      sortOrder: Number(sortOrder) || 0,
    },
  });
  await logAdminAction(req.user.sub, "plan.create", "PlanLimit", created.id, { plan: key });
  return res.status(201).json(created);
});

/** PATCH /admin/plans/:id - update plan template */
router.patch("/plans/:id", async (req: any, res) => {
  const { id } = req.params;
  const body = req.body ?? {};
  const data: Record<string, unknown> = {};
  const num = (v: unknown): number | null => {
    if (v === null || v === "" || v === undefined) return null;
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };
  if (body.displayName !== undefined) data.displayName = String(body.displayName).trim();
  if (body.description !== undefined) data.description = body.description ? String(body.description).trim() : null;
  if (body.maxClients !== undefined) data.maxClients = num(body.maxClients);
  if (body.maxContentPerMonth !== undefined) data.maxContentPerMonth = num(body.maxContentPerMonth);
  if (body.maxCampaigns !== undefined) data.maxCampaigns = num(body.maxCampaigns);
  if (body.maxTeamMembers !== undefined) data.maxTeamMembers = num(body.maxTeamMembers);
  if (body.maxPlatformConnections !== undefined) data.maxPlatformConnections = num(body.maxPlatformConnections);
  if (body.maxApiCallsPerMonth !== undefined) data.maxApiCallsPerMonth = num(body.maxApiCallsPerMonth);
  if (body.priceMonthlyCents !== undefined) data.priceMonthlyCents = num(body.priceMonthlyCents);
  if (body.priceAnnualCents !== undefined) data.priceAnnualCents = num(body.priceAnnualCents);
  if (body.stripePriceIdMonthly !== undefined) data.stripePriceIdMonthly = body.stripePriceIdMonthly ? String(body.stripePriceIdMonthly).trim() : null;
  if (body.stripePriceIdAnnual !== undefined) data.stripePriceIdAnnual = body.stripePriceIdAnnual ? String(body.stripePriceIdAnnual).trim() : null;
  if (body.adManagement !== undefined) data.adManagement = !!body.adManagement;
  if (body.trendIntelligence !== undefined) data.trendIntelligence = !!body.trendIntelligence;
  if (body.socialListening !== undefined) data.socialListening = !!body.socialListening;
  if (body.ownApiKeys !== undefined) data.ownApiKeys = !!body.ownApiKeys;
  if (body.apiAccess !== undefined) data.ownApiKeys = !!body.apiAccess;
  if (body.whiteLabel !== undefined) data.whiteLabel = !!body.whiteLabel;
  if (body.prioritySupport !== undefined) data.prioritySupport = !!body.prioritySupport;
  if (body.webhooks !== undefined) data.webhooks = !!body.webhooks;
  if (body.clientPortal !== undefined) data.clientPortal = !!body.clientPortal;
  if (body.videoTrialGenerationsPerMonth !== undefined) data.videoTrialGenerationsPerMonth = num(body.videoTrialGenerationsPerMonth);
  if (body.videoTrialMaxSeconds !== undefined) data.videoTrialMaxSeconds = num(body.videoTrialMaxSeconds);
  if (body.videoGenerationIncluded !== undefined) data.videoGenerationIncluded = !!body.videoGenerationIncluded;
  if (body.isActive !== undefined) data.isActive = !!body.isActive;
  if (body.sortOrder !== undefined) data.sortOrder = Number(body.sortOrder) || 0;
  const updated = await prisma.planLimit.update({
    where: { id },
    data: data as any,
  });
  await logAdminAction(req.user.sub, "plan.update", "PlanLimit", id, data);
  return res.json(updated);
});

/** DELETE /admin/plans/:id - delete plan template */
router.delete("/plans/:id", async (req: any, res) => {
  const { id } = req.params;
  await prisma.planLimit.delete({ where: { id } });
  await logAdminAction(req.user.sub, "plan.delete", "PlanLimit", id, {});
  return res.json({ ok: true });
});

/** GET /admin/agencies/:agencyId/plan-override - get agency plan override */
router.get("/agencies/:agencyId/plan-override", async (req, res) => {
  const { agencyId } = req.params;
  const agency = await prisma.agency.findUnique({ where: { id: agencyId } });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  const override = await prisma.agencyPlanOverride.findUnique({
    where: { agencyId },
  });
  return res.json(override ?? { maxClients: null, maxContentPerMonth: null });
});

/** PUT /admin/agencies/:agencyId/plan-override - set agency plan override */
router.put("/agencies/:agencyId/plan-override", async (req: any, res) => {
  const { agencyId } = req.params;
  const agency = await prisma.agency.findUnique({ where: { id: agencyId } });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  const { maxClients, maxContentPerMonth, clear } = req.body ?? {};
  if (clear === true) {
    await prisma.agencyPlanOverride.deleteMany({ where: { agencyId } });
    await logAdminAction(req.user.sub, "agency.plan_override.clear", "AgencyPlanOverride", agencyId, {});
    return res.json({ ok: true, override: null });
  }
  const data: { maxClients?: number | null; maxContentPerMonth?: number | null } = {};
  if (maxClients !== undefined) data.maxClients = maxClients === null ? null : (typeof maxClients === "number" && maxClients >= 0 ? maxClients : undefined);
  if (maxContentPerMonth !== undefined) data.maxContentPerMonth = maxContentPerMonth === null ? null : (typeof maxContentPerMonth === "number" && maxContentPerMonth >= 0 ? maxContentPerMonth : undefined);
  const override = await prisma.agencyPlanOverride.upsert({
    where: { agencyId },
    create: { agencyId, ...data },
    update: data,
  });
  await logAdminAction(req.user.sub, "agency.plan_override.update", "AgencyPlanOverride", override.id, data);
  return res.json(override);
});

/** PUT /admin/ai-actions - set fallback chain for an action. Body: { action, configIds: [id1, id2, ...] } */
router.put("/ai-actions", async (req: any, res) => {
  const { action, configIds } = req.body ?? {};
  if (!action || !Array.isArray(configIds)) {
    return res.status(400).json({ error: "action and configIds (array) required" });
  }
  if (!AI_ACTIONS.includes(action)) {
    return res.status(400).json({ error: `action must be one of: ${AI_ACTIONS.join(", ")}` });
  }
  const ids = configIds.filter((id: unknown) => typeof id === "string") as string[];
  const configs = await prisma.apiProviderConfig.findMany({
    where: { id: { in: ids } },
    select: { id: true, provider: true },
  });
  const allowed = MEDIA_ACTION_PROVIDERS[action];
  const byId = new Map(configs.map((c) => [c.id, c]));
  const ordered = ids.filter((id) => {
    const cfg = byId.get(id);
    if (!cfg) return false;
    if (!allowed) return true;
    return allowed.has(cfg.provider.toLowerCase());
  });
  if (allowed && ordered.length !== ids.length) {
    return res.status(400).json({
      error: `Only ${[...allowed].join(", ")} providers are allowed for ${action}`,
    });
  }

  await prisma.$transaction([
    prisma.aiActionAssignment.deleteMany({ where: { action } }),
    ...ordered.map((configId, i) =>
      prisma.aiActionAssignment.create({
        data: { action, configId, priority: i },
      })
    ),
  ]);

  const assignments = await prisma.aiActionAssignment.findMany({
    where: { action },
    orderBy: { priority: "asc" },
    include: { config: { select: { id: true, provider: true, displayName: true, model: true, isActive: true } } },
  });
  await logAdminAction(req.user.sub, "ai_action.update", "AiActionAssignment", null, { action, configIds: ordered });
  return res.json(assignments);
});

/** GET /admin/pulse-chatbot — display names for marketing Pulse chatbot (editable list) */
router.get("/pulse-chatbot", async (_req, res) => {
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

/** PUT /admin/pulse-chatbot — save agent names */
router.put("/pulse-chatbot", async (req: any, res) => {
  const names = req.body?.agentNames;
  if (!Array.isArray(names) || names.length === 0 || !names.every((n: unknown) => typeof n === "string" && String(n).trim().length > 0)) {
    return res.status(400).json({ error: "agentNames must be a non-empty array of non-empty strings" });
  }
  const cleaned = names.map((n: string) => String(n).trim()).filter(Boolean).slice(0, 50);
  const encrypted = encrypt(JSON.stringify(cleaned));
  await prisma.platformSetting.upsert({
    where: { key: "pulse_chatbot_agent_names" },
    update: {
      value: encrypted,
      label: "Pulse chatbot agent names",
      category: "marketing",
      updatedBy: req.user?.sub ?? null,
    },
    create: {
      key: "pulse_chatbot_agent_names",
      value: encrypted,
      label: "Pulse chatbot agent names",
      category: "marketing",
      updatedBy: req.user?.sub ?? null,
    },
  });
  await logAdminAction(req.user.sub, "pulse_chatbot.agents", "PlatformSetting", "pulse_chatbot_agent_names", { count: cleaned.length });
  return res.json({ agentNames: cleaned });
});

/** GET /admin/pulse-lead-templates — email + WhatsApp copy for Pulse chatbot lead flow */
router.get("/pulse-lead-templates", async (_req, res) => {
  const row = await prisma.platformSetting.findUnique({ where: { key: "pulse_lead_message_templates" } });
  if (!row?.value) {
    return res.json(mergePulseLeadTemplates(null));
  }
  try {
    const raw = decrypt(row.value);
    const parsed = JSON.parse(raw) as Partial<PulseLeadMessageTemplates>;
    return res.json(mergePulseLeadTemplates(parsed));
  } catch {
    return res.json(mergePulseLeadTemplates(null));
  }
});

/** PUT /admin/pulse-lead-templates — save templates (placeholders: {{name}}, {{email}}, {{brand}}, {{businessName}}, {{verifyUrl}}, {{signupUrl}}) */
router.put("/pulse-lead-templates", async (req: any, res) => {
  const b = req.body ?? {};
  const partial: Partial<PulseLeadMessageTemplates> = {};
  for (const k of [
    "emailVerifySubject",
    "emailVerifyHtml",
    "registrationSubject",
    "registrationHtml",
    "whatsappText",
  ] as const) {
    if (typeof b[k] === "string") partial[k] = b[k];
  }
  const merged = mergePulseLeadTemplates(partial);
  if (!merged.emailVerifySubject.trim() || !merged.registrationSubject.trim()) {
    return res.status(400).json({ error: "emailVerifySubject and registrationSubject are required" });
  }
  const encrypted = encrypt(JSON.stringify(merged));
  await prisma.platformSetting.upsert({
    where: { key: "pulse_lead_message_templates" },
    update: {
      value: encrypted,
      label: "Pulse lead email & WhatsApp templates",
      category: "marketing",
      updatedBy: req.user?.sub ?? null,
    },
    create: {
      key: "pulse_lead_message_templates",
      value: encrypted,
      label: "Pulse lead email & WhatsApp templates",
      category: "marketing",
      updatedBy: req.user?.sub ?? null,
    },
  });
  await logAdminAction(req.user.sub, "pulse_lead_templates.update", "PlatformSetting", "pulse_lead_message_templates", {});
  return res.json(merged);
});

/** GET /admin/email-templates — list action email templates */
router.get("/email-templates", async (_req, res) => {
  const rows = await prisma.emailTemplate.findMany({
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });
  return res.json(
    rows.map((r: (typeof rows)[number]) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      description: r.description,
      subject: r.subject,
      htmlBody: r.htmlBody,
      enabled: r.enabled,
      variables: r.variables,
      category: r.category,
      updatedAt: r.updatedAt,
    }))
  );
});

/** GET /admin/email-templates/:slug */
router.get("/email-templates/:slug", async (req, res) => {
  const row = await prisma.emailTemplate.findUnique({ where: { slug: req.params.slug } });
  if (!row) return res.status(404).json({ error: "Template not found" });
  return res.json(row);
});

/** PUT /admin/email-templates/:slug */
router.put("/email-templates/:slug", async (req: any, res) => {
  const { slug } = req.params;
  const existing = await prisma.emailTemplate.findUnique({ where: { slug } });
  if (!existing) return res.status(404).json({ error: "Template not found" });

  const { subject, htmlBody, enabled, description } = req.body ?? {};
  const data: Record<string, unknown> = {};
  if (typeof subject === "string" && subject.trim()) data.subject = subject.trim();
  if (typeof htmlBody === "string") data.htmlBody = htmlBody;
  if (typeof enabled === "boolean") data.enabled = enabled;
  if (typeof description === "string") data.description = description.trim() || null;

  if (Object.keys(data).length === 0) {
    return res.status(400).json({ error: "No valid fields to update" });
  }

  const updated = await prisma.emailTemplate.update({
    where: { slug },
    data: data as any,
  });
  await logAdminAction(req.user.sub, "email_template.update", "EmailTemplate", slug, { enabled: updated.enabled });
  return res.json(updated);
});

/** POST /admin/email-templates/:slug/test — send test email to admin */
router.post("/email-templates/:slug/test", async (req: any, res) => {
  const { slug } = req.params;
  const to = typeof req.body?.to === "string" && req.body.to.includes("@")
    ? req.body.to.trim().toLowerCase()
    : req.user?.email;
  if (!to) return res.status(400).json({ error: "Recipient email required" });

  const { sendActionEmail } = await import("../lib/send-action-email");
  const sampleVars: Record<string, string> = {
    name: "Alex",
    brandName: "Sample Brand Co.",
    industry: "Technology",
    dashboardUrl: "https://www.sabujipro.com/dashboard/sample",
    email: to,
    agencyName: "Alex's Workspace",
    loginUrl: "https://www.sabujipro.com/dashboard",
    helpUrl: "https://www.sabujipro.com/help",
    featuresUrl: "https://www.sabujipro.com/features",
    type: "Marketing Strategy",
    viewUrl: "https://www.sabujipro.com/dashboard/sample/strategy",
    platform: "Instagram",
    postCount: "5",
    studioUrl: "https://www.sabujipro.com/dashboard/sample/studio",
    inviteeName: "Alex",
    inviterName: "Jordan",
    teamName: "Sample Agency",
    role: "Editor",
    acceptUrl: "https://www.sabujipro.com/auth/accept-agency-invite?token=test",
    score: "72",
    competitorCount: "3",
    reportUrl: "https://www.sabujipro.com/dashboard/sample/competitors",
    brand: "Sabuji",
  };

  const ok = await sendActionEmail({ slug, to, variables: sampleVars });
  if (!ok) return res.status(503).json({ error: "Failed to send test email. Check Brevo configuration." });
  return res.json({ ok: true, to });
});

/** GET /admin/roles - list custom roles */
router.get("/roles", async (_req, res) => {
  const roles = await prisma.customRole.findMany({
    orderBy: [{ tier: "asc" }, { name: "asc" }],
    take: 100,
  });
  return res.json(roles);
});

/** POST /admin/roles - create custom role */
router.post("/roles", async (req: any, res) => {
  const { name, description, tier, baseTemplate, permissions, agencyId } = req.body ?? {};
  if (!name || !tier) return res.status(400).json({ error: "name and tier required" });
  if (!["platform", "partner", "client"].includes(tier)) return res.status(400).json({ error: "tier must be platform, partner, or client" });
  const safeName = String(name).trim().slice(0, 64);
  const safePerms = filterAllowedPermissions(permissions);
  const created = await prisma.customRole.create({
    data: {
      name: safeName,
      description: description ? String(description).trim().slice(0, 500) : null,
      tier: String(tier),
      baseTemplate: baseTemplate ? String(baseTemplate).trim() : null,
      permissions: safePerms,
      agencyId: agencyId ?? null,
    },
  });
  await logAdminAction(req.user.sub, "create_role", "custom_role", created.id, { name: safeName, tier });
  return res.status(201).json(created);
});

/** PATCH /admin/roles/:id - update custom role */
router.patch("/roles/:id", async (req: any, res) => {
  const { id } = req.params;
  const role = await prisma.customRole.findUnique({ where: { id } });
  if (!role) return res.status(404).json({ error: "Role not found" });
  const body = req.body ?? {};
  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = String(body.name).trim().slice(0, 64);
  if (body.description !== undefined) data.description = body.description ? String(body.description).trim().slice(0, 500) : null;
  if (body.permissions !== undefined) data.permissions = filterAllowedPermissions(body.permissions);
  if (body.isActive !== undefined) data.isActive = !!body.isActive;
  if (Object.keys(data).length === 0) return res.json(role);
  const updated = await prisma.customRole.update({ where: { id }, data: data as any });
  await logAdminAction(req.user.sub, "update_role", "custom_role", id, data);
  return res.json(updated);
});

/** DELETE /admin/roles/:id - delete custom role */
router.delete("/roles/:id", async (req: any, res) => {
  const { id } = req.params;
  const role = await prisma.customRole.findUnique({ where: { id } });
  if (!role) return res.status(404).json({ error: "Role not found" });
  await prisma.customRole.delete({ where: { id } });
  await logAdminAction(req.user.sub, "delete_role", "custom_role", id, { name: role.name });
  return res.json({ ok: true });
});

/** GET /admin/role-templates - list predefined role templates with their permissions */
router.get("/role-templates", async (_req, res) => {
  return res.json({ templates: ROLE_TEMPLATES, permissions: PERMISSIONS });
});

/** PATCH /admin/agencies/:agencyId/partner - update partner type + commission settings */
router.patch("/agencies/:agencyId/partner", async (req: any, res) => {
  const { agencyId } = req.params;
  const agency = await prisma.agency.findUnique({ where: { id: agencyId } });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  const body = req.body ?? {};
  const data: Record<string, unknown> = {};
  if (body.partnerType !== undefined) {
    const valid = ["AGENCY", "RESELLER", "ENTERPRISE"];
    data.partnerType = valid.includes(body.partnerType) ? body.partnerType : "AGENCY";
  }
  if (body.commissionPercent !== undefined) {
    const pct = Number(body.commissionPercent);
    data.commissionPercent = Number.isFinite(pct) && pct >= 0 && pct <= 100 ? pct : null;
  }
  if (body.commissionModel !== undefined) {
    const valid = ["revenue_share", "per_client", "flat_fee"];
    data.commissionModel = valid.includes(body.commissionModel) ? body.commissionModel : null;
  }
  if (body.partnerStatus !== undefined) {
    const valid = ["active", "pending", "suspended", "inactive"];
    data.partnerStatus = valid.includes(body.partnerStatus) ? body.partnerStatus : "active";
  }
  if (body.referredBy !== undefined) data.referredBy = body.referredBy || null;
  if (body.onboardedAt !== undefined) data.onboardedAt = body.onboardedAt ? new Date(body.onboardedAt) : null;
  if (Object.keys(data).length === 0) return res.json(agency);
  const updated = await prisma.agency.update({ where: { id: agencyId }, data: data as any });
  await logAdminAction(req.user.sub, "update_partner", "agency", agencyId, data);

  if (data.partnerType === "RESELLER") {
    await prisma.agencyFeature.upsert({
      where: { agencyId_feature: { agencyId, feature: "own_api" } },
      create: { agencyId, feature: "own_api", enabled: true },
      update: { enabled: true },
    });
  }

  return res.json(updated);
});

/** Railway URLs are often pasted with an extra path; health lives at /health on the service root only. */
function serviceUrlOriginOnly(raw: string): string {
  const trimmed = raw.trim().replace(/\/$/, "");
  try {
    return new URL(trimmed).origin;
  } catch {
    return trimmed;
  }
}

/** GET /admin/integrations — aggregate integration status from all services */
router.get("/integrations", async (_req, res) => {
  const dbSettings = await prisma.platformSetting.findMany().catch(() => []);
  const dbKeys = new Set(dbSettings.map((s) => s.key));
  const has = (key: string) => dbKeys.has(key) || !!(process.env[key]?.trim());

  const platform = {
    resend: { configured: has("RESEND_API_KEY"), label: "Email (Resend)" },
    brevo: { configured: has("BREVO_API_KEY"), label: "Email (Brevo)" },
    plunk: { configured: has("PLUNK_API_KEY"), label: "Email (Plunk)" },
    stripe: { configured: has("STRIPE_SECRET_KEY"), label: "Billing (Stripe)" },
    encryption: { configured: !!(process.env.ENCRYPTION_KEY?.trim()), label: "Data Encryption" },
    googleSignIn: {
      configured: has("GOOGLE_CLIENT_ID") && has("GOOGLE_CLIENT_SECRET"),
      label: "Google sign-in (users)",
    },
    facebookSignIn: {
      configured: (has("FACEBOOK_APP_ID") || has("META_APP_ID")) && (has("FACEBOOK_APP_SECRET") || has("META_APP_SECRET")),
      label: "Facebook sign-in (users)",
    },
    metaApi: {
      configured: has("META_APP_ID") && has("META_APP_SECRET"),
      label: "Meta Graph API (Facebook / Instagram / WhatsApp / Threads publishing & webhooks)",
    },
    whatsappWebhook: {
      configured: has("META_APP_SECRET") && (has("WHATSAPP_WEBHOOK_VERIFY_TOKEN") || has("META_WEBHOOK_VERIFY_TOKEN")),
      label: "WhatsApp webhook verification",
    },
  };

  const services: Record<string, { url: string; healthy: boolean }> = {};
  const serviceChecks: Array<{ name: string; envKey: string }> = [
    { name: "auth", envKey: "AUTH_SERVICE_URL" },
    { name: "clients", envKey: "CLIENTS_SERVICE_URL" },
    { name: "social", envKey: "SOCIAL_SERVICE_URL" },
    { name: "intelligence", envKey: "INTELLIGENCE_SERVICE_URL" },
  ];

  await Promise.all(
    serviceChecks.map(async ({ name, envKey }) => {
      const url = process.env[envKey]?.trim();
      if (!url) { services[name] = { url: "", healthy: false }; return; }
      const root = serviceUrlOriginOnly(url);
      try {
        const r = await fetch(`${root}/health`, { signal: AbortSignal.timeout(5000) });
        services[name] = { url: root, healthy: r.ok };
      } catch {
        services[name] = { url: root, healthy: false };
      }
    })
  );

  let clientsIntegrations = null;
  const clientsUrl = process.env.CLIENTS_SERVICE_URL?.trim();
  const token = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  if (clientsUrl && token) {
    try {
      const r = await fetch(`${clientsUrl.replace(/\/$/, "")}/internal/integrations`, {
        headers: { "x-internal-token": token },
        signal: AbortSignal.timeout(5000),
      });
      if (r.ok) clientsIntegrations = await r.json();
    } catch { /* service unavailable */ }
  }

  return res.json({ platform, services, clientsIntegrations });
});

/** POST /admin/integrations/test — test a specific platform integration */
router.post("/integrations/test", async (req, res) => {
  const { integration } = req.body ?? {};
  const results: Array<{ name: string; status: "ok" | "error" | "not_configured"; message?: string }> = [];

  if (!integration || integration === "resend" || integration === "brevo" || integration === "plunk") {
    const [resendKey, brevoKey, plunkKey, plunkBase, emailFrom] = await Promise.all([
      resolveSetting("RESEND_API_KEY"),
      resolveSetting("BREVO_API_KEY"),
      resolveSetting("PLUNK_API_KEY"),
      resolveSetting("PLUNK_API_BASE_URL"),
      resolveSetting("EMAIL_FROM"),
    ]);
    const fromWarning = !emailFrom
      ? "Warning: EMAIL_FROM is not set — emails will fail. Set it in Admin → API Settings."
      : undefined;

    if (resendKey) {
      const probe = await probeResendApiKey(resendKey);
      if (!probe.ok) {
        const message =
          probe.status === 0
            ? `Connection failed${probe.error ? `: ${probe.error}` : ""}`
            : "Invalid Resend API key — check RESEND_API_KEY in Admin → API Settings.";
        results.push({ name: "Email (Resend)", status: "error", message });
      } else {
        results.push({ name: "Email (Resend)", status: "ok", message: fromWarning });
      }
    }

    if (brevoKey) {
      const probe = await probeBrevoApiKey(brevoKey);
      if (!probe.ok) {
        const message =
          probe.status === 0
            ? `Connection failed${probe.error ? `: ${probe.error}` : ""}`
            : "Invalid Brevo API key — check your key in Brevo → SMTP & API → API Keys.";
        results.push({ name: "Email (Brevo)", status: "error", message });
      } else {
        results.push({ name: "Email (Brevo)", status: "ok", message: fromWarning });
      }
    }

    if (plunkKey) {
      const probe = await probePlunkApiKey(plunkKey, plunkBase);
      if (!probe.ok) {
        const message =
          probe.status === 0
            ? `Connection failed${probe.error ? `: ${probe.error}` : ""}`
            : "Invalid Plunk API key — check PLUNK_API_KEY in Admin → API Settings.";
        results.push({ name: "Email (Plunk)", status: "error", message });
      } else {
        results.push({ name: "Email (Plunk)", status: "ok", message: fromWarning });
      }
    }

    if (!resendKey && !brevoKey && !plunkKey) {
      results.push({
        name: "Email",
        status: "not_configured",
        message: "Set RESEND_API_KEY in Admin → API Settings.",
      });
    }
  }

  if (!integration || integration === "stripe") {
    const key = await resolveSetting("STRIPE_SECRET_KEY");
    if (!key) {
      results.push({ name: "Billing (Stripe)", status: "not_configured" });
    } else {
      try {
        const r = await fetch("https://api.stripe.com/v1/balance", {
          headers: { Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(8000),
        });
        results.push({ name: "Billing (Stripe)", status: r.ok ? "ok" : "error", message: r.ok ? undefined : `HTTP ${r.status}` });
      } catch (e) {
        results.push({ name: "Billing (Stripe)", status: "error", message: "Connection failed" });
      }
    }
  }

  if (integration === "serper" || integration === "news_api" || integration === "youtube_data") {
    const clientsUrl = process.env.CLIENTS_SERVICE_URL?.trim();
    const token = process.env.INTERNAL_SERVICE_TOKEN?.trim();
    if (clientsUrl && token) {
      try {
        const r = await fetch(`${clientsUrl.replace(/\/$/, "")}/internal/integrations/test`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-internal-token": token },
          body: JSON.stringify({ integration }),
          signal: AbortSignal.timeout(15000),
        });
        if (r.ok) {
          const data = await r.json() as { results: Array<{ name: string; status: "ok" | "error" | "not_configured"; message?: string }> };
          results.push(...(data.results ?? []));
        } else {
          results.push({ name: integration, status: "error", message: "Service unavailable" });
        }
      } catch (e) {
        results.push({ name: integration, status: "error", message: "Connection failed" });
      }
    } else {
      results.push({ name: integration, status: "not_configured", message: "Clients service URL not set" });
    }
  }

  return res.json({ results });
});

// ---------------------------------------------------------------------------
// Platform Settings — CRUD for integration keys (encrypted at rest)
// ---------------------------------------------------------------------------

const SETTING_DEFINITIONS: Record<string, { label: string; category: string; envKey?: string; service?: string; sensitive?: boolean }> = {
  SERPER_API_KEY:       { label: "Serper.dev API Key (web search / Pulse footprint)", category: "pulse", envKey: "SERPER_API_KEY", service: "clients", sensitive: true },
  NEWS_API_KEY:         { label: "NewsAPI Key (Pulse footprint + social listening)", category: "pulse", envKey: "NEWS_API_KEY", service: "clients", sensitive: true },
  YOUTUBE_DATA_API_KEY: { label: "YouTube Data API Key", category: "pulse", envKey: "YOUTUBE_DATA_API_KEY", service: "clients", sensitive: true },
  TWITTER_BEARER_TOKEN: { label: "Twitter / X Bearer Token (social listening mentions)", category: "social_listening", envKey: "TWITTER_BEARER_TOKEN", service: "social", sensitive: true },
  GOOGLE_PSI_API_KEY:   { label: "Google PageSpeed Insights API Key", category: "seo", envKey: "GOOGLE_PSI_API_KEY", service: "clients", sensitive: true },
  DATAFORSEO_LOGIN:     { label: "DataForSEO login (email)", category: "seo", envKey: "DATAFORSEO_LOGIN", service: "clients", sensitive: true },
  DATAFORSEO_PASSWORD:  { label: "DataForSEO password", category: "seo", envKey: "DATAFORSEO_PASSWORD", service: "clients", sensitive: true },
  META_AD_LIBRARY_TOKEN: { label: "Meta Marketing API token (Ad Library)", category: "social", envKey: "META_AD_LIBRARY_TOKEN", service: "social", sensitive: true },
  RESEND_API_KEY:       { label: "Email Service (Resend) — API key", category: "platform", envKey: "RESEND_API_KEY", sensitive: true },
  BREVO_API_KEY:        { label: "Email Service (Brevo) — API key", category: "platform", envKey: "BREVO_API_KEY", sensitive: true },
  PLUNK_API_KEY:        { label: "Email Service (Plunk) — API key", category: "platform", envKey: "PLUNK_API_KEY", sensitive: true },
  PLUNK_API_BASE_URL:   { label: "Plunk API base URL (optional; default https://api.useplunk.com)", category: "platform", envKey: "PLUNK_API_BASE_URL" },
  NOTIFY_EMAIL_FROM:    { label: "Transactional email sender (e.g. Sabuji <noreply@sabujipro.com>)", category: "platform", envKey: "NOTIFY_EMAIL_FROM" },
  STRIPE_SECRET_KEY:    { label: "Billing (Stripe) Secret Key", category: "platform", envKey: "STRIPE_SECRET_KEY", service: "bff", sensitive: true },
  STRIPE_PUBLISHABLE_KEY: { label: "Billing (Stripe) Publishable Key", category: "platform", envKey: "STRIPE_PUBLISHABLE_KEY", service: "bff", sensitive: false },
  STRIPE_WEBHOOK_SECRET: { label: "Billing (Stripe) Webhook Signing Secret", category: "platform", envKey: "STRIPE_WEBHOOK_SECRET", service: "bff", sensitive: true },
  EMAIL_FROM:           { label: "Email Sender Address", category: "branding", envKey: "EMAIL_FROM" },
  PLATFORM_NAME:        { label: "Platform Name", category: "branding", envKey: "PLATFORM_NAME" },
  APP_URL:              { label: "App / Portal Base URL", category: "branding", envKey: "APP_URL" },
  PLATFORM_LOGO_URL:    { label: "Platform Logo URL", category: "branding", envKey: "PLATFORM_LOGO_URL" },
  PLATFORM_FAVICON_URL: { label: "Platform Favicon URL", category: "branding", envKey: "PLATFORM_FAVICON_URL" },
  PLATFORM_PRIMARY_COLOR: { label: "Primary brand color (hex)", category: "branding", envKey: "PLATFORM_PRIMARY_COLOR" },
  PLATFORM_TAGLINE:     { label: "Marketing tagline", category: "branding", envKey: "PLATFORM_TAGLINE" },
  SALES_CONTACT_EMAIL:  { label: "Sales Contact Email", category: "branding" },
  CREDITS_PER_PACK:     { label: "Credits per Pack", category: "billing" },
  CREDIT_PACK_PRICE_CENTS: { label: "Credit Pack Price (cents)", category: "billing" },
  AWS_S3_BUCKET:        { label: "S3 Bucket (uploads)", category: "storage", envKey: "AWS_S3_BUCKET" },
  AWS_ACCESS_KEY_ID:    { label: "AWS Access Key ID", category: "storage", envKey: "AWS_ACCESS_KEY_ID", sensitive: true },
  AWS_SECRET_ACCESS_KEY: { label: "AWS Secret Access Key", category: "storage", envKey: "AWS_SECRET_ACCESS_KEY", sensitive: true },
  AWS_REGION:           { label: "AWS Region", category: "storage", envKey: "AWS_REGION" },
  AWS_S3_PUBLIC_URL:    { label: "S3/CDN Public Base URL", category: "storage", envKey: "AWS_S3_PUBLIC_URL" },
  UPLOAD_DIR:           { label: "Local upload directory (relative)", category: "storage", envKey: "UPLOAD_DIR" },
  CLAUDE_API_KEY:       { label: "Anthropic (Claude) API Key — fallback for intelligence-service & social-service", category: "ai", envKey: "CLAUDE_API_KEY", service: "clients", sensitive: true },
  OPENAI_API_KEY:       { label: "OpenAI API Key — text LLM fallback", category: "ai", envKey: "OPENAI_API_KEY", service: "clients", sensitive: true },
  GOOGLE_AI_KEY:        { label: "Google AI / Gemini API Key — text LLM & vision compliance", category: "ai", envKey: "GOOGLE_AI_KEY", service: "clients", sensitive: true },
  AI_MODEL:             { label: "Default AI model override (e.g. claude-sonnet-4-6) — used when no admin LLM config exists", category: "ai", envKey: "AI_MODEL", service: "clients" },
  FAL_KEY:              { label: "fal.ai API Key — image & video (FLUX, LTX, Wan)", category: "ai", envKey: "FAL_KEY", sensitive: true, service: "clients" },
  META_API_KEY:         { label: "Meta Model API Key — Muse Image 2, Muse Video 2, Muse Ember", category: "ai", envKey: "META_API_KEY", sensitive: true, service: "clients" },
  FAL_IMAGE_MODEL:      { label: "fal image endpoint id override (default: flux-2/dev)", category: "ai", envKey: "FAL_IMAGE_MODEL", service: "clients" },
  FAL_VIDEO_MODEL:      { label: "fal video tier: ltx-fast | wan-flash (default: ltx-fast)", category: "ai", envKey: "FAL_VIDEO_MODEL", service: "clients" },
  MUSE_IMAGE_MODEL:     { label: "Meta Muse image model (default: muse-image-2.0)", category: "ai", envKey: "MUSE_IMAGE_MODEL", service: "clients" },
  MUSE_VIDEO_MODEL:     { label: "Meta Muse video model (default: muse-video-2.0)", category: "ai", envKey: "MUSE_VIDEO_MODEL", service: "clients" },
  UNSPLASH_ACCESS_KEY:  { label: "Unsplash Access Key — stock image fallback", category: "ai", envKey: "UNSPLASH_ACCESS_KEY", sensitive: true, service: "clients" },
  LOGIN_RATE_LIMIT_MAX: { label: "Login: max attempts per IP (auth service)", category: "rate_limit", envKey: "LOGIN_RATE_LIMIT_MAX" },
  LOGIN_RATE_LIMIT_WINDOW_MIN: { label: "Login: window (minutes)", category: "rate_limit", envKey: "LOGIN_RATE_LIMIT_WINDOW_MIN" },
  API_RATE_LIMIT_MAX:   { label: "Social API: max requests per IP per window", category: "rate_limit", envKey: "API_RATE_LIMIT_MAX" },
  API_RATE_LIMIT_WINDOW_SEC: { label: "Social API: window (seconds)", category: "rate_limit", envKey: "API_RATE_LIMIT_WINDOW_SEC" },
  AI_RATE_LIMIT_MAX:    { label: "Clients AI: default max calls per user per window", category: "rate_limit", envKey: "AI_RATE_LIMIT_MAX" },
  AI_RATE_LIMIT_WINDOW_MIN: { label: "Clients AI: window (minutes)", category: "rate_limit", envKey: "AI_RATE_LIMIT_WINDOW_MIN" },
  BFF_RATE_LIMIT_LOGIN_MAX: { label: "BFF: login bucket max (Next.js)", category: "rate_limit", envKey: "BFF_RATE_LIMIT_LOGIN_MAX" },
  BFF_RATE_LIMIT_SOCIAL_MAX: { label: "BFF: social proxy max per IP per minute", category: "rate_limit", envKey: "BFF_RATE_LIMIT_SOCIAL_MAX" },
  GOOGLE_CLIENT_ID: {
    label: "Google OAuth Client ID (user sign-in)",
    category: "auth",
    envKey: "GOOGLE_CLIENT_ID",
    service: "auth",
    sensitive: true,
  },
  GOOGLE_CLIENT_SECRET: {
    label: "Google OAuth Client Secret (user sign-in)",
    category: "auth",
    envKey: "GOOGLE_CLIENT_SECRET",
    service: "auth",
    sensitive: true,
  },
  GOOGLE_OAUTH_SCOPES: {
    label: "Google OAuth scopes (user sign-in, space-separated)",
    category: "auth",
    envKey: "GOOGLE_OAUTH_SCOPES",
    service: "auth",
    sensitive: false,
  },
  /** Meta / Facebook / Instagram / WhatsApp / Threads — shared App ID + Secret (Graph API).
   *  Used by social-service for posting, webhook signature verification, OAuth, and by
   *  auth-service as the default Facebook user-login app when FACEBOOK_APP_* are not set. */
  META_APP_ID: {
    label: "Meta App ID (Facebook / Instagram / WhatsApp / Threads)",
    category: "meta",
    envKey: "META_APP_ID",
    service: "social",
    sensitive: true,
  },
  META_APP_SECRET: {
    label: "Meta App Secret (signs Graph API + webhook payloads)",
    category: "meta",
    envKey: "META_APP_SECRET",
    service: "social",
    sensitive: true,
  },
  META_WEBHOOK_VERIFY_TOKEN: {
    label: "Meta webhook verify token (Facebook / Instagram subscriptions)",
    category: "meta",
    envKey: "META_WEBHOOK_VERIFY_TOKEN",
    service: "social",
    sensitive: true,
  },
  WHATSAPP_WEBHOOK_VERIFY_TOKEN: {
    label: "WhatsApp webhook verify token (falls back to META_WEBHOOK_VERIFY_TOKEN)",
    category: "meta",
    envKey: "WHATSAPP_WEBHOOK_VERIFY_TOKEN",
    service: "social",
    sensitive: true,
  },
  FACEBOOK_APP_ID: {
    label: "Facebook App ID — user login override (optional, defaults to META_APP_ID)",
    category: "meta",
    envKey: "FACEBOOK_APP_ID",
    service: "auth",
    sensitive: true,
  },
  FACEBOOK_APP_SECRET: {
    label: "Facebook App Secret — user login override (optional, defaults to META_APP_SECRET)",
    category: "meta",
    envKey: "FACEBOOK_APP_SECRET",
    service: "auth",
    sensitive: true,
  },
  FACEBOOK_LOGIN_SCOPES: {
    label: "Facebook Login scopes (comma-separated, default: email,public_profile)",
    category: "meta",
    envKey: "FACEBOOK_LOGIN_SCOPES",
    service: "auth",
    sensitive: false,
  },
  FACEBOOK_GRAPH_VERSION: {
    label: "Facebook Graph API version (default: v21.0)",
    category: "meta",
    envKey: "FACEBOOK_GRAPH_VERSION",
    service: "auth",
    sensitive: false,
  },
  /** Optional Threads-only app; threads adapter falls back to META_APP_* when unset. */
  THREADS_APP_ID: {
    label: "Threads App ID (optional; defaults to Meta App ID)",
    category: "meta",
    envKey: "THREADS_APP_ID",
    service: "social",
    sensitive: true,
  },
  THREADS_APP_SECRET: {
    label: "Threads App Secret (optional; defaults to Meta App Secret)",
    category: "meta",
    envKey: "THREADS_APP_SECRET",
    service: "social",
    sensitive: true,
  },
  TWITTER_CLIENT_ID: {
    label: "Twitter / X OAuth 2.0 Client ID (publishing)",
    category: "social",
    envKey: "TWITTER_CLIENT_ID",
    service: "social",
    sensitive: true,
  },
  TWITTER_CLIENT_SECRET: {
    label: "Twitter / X OAuth 2.0 Client Secret (publishing)",
    category: "social",
    envKey: "TWITTER_CLIENT_SECRET",
    service: "social",
    sensitive: true,
  },
  LINKEDIN_CLIENT_ID: {
    label: "LinkedIn OAuth Client ID (publishing)",
    category: "social",
    envKey: "LINKEDIN_CLIENT_ID",
    service: "social",
    sensitive: true,
  },
  LINKEDIN_CLIENT_SECRET: {
    label: "LinkedIn OAuth Client Secret (publishing)",
    category: "social",
    envKey: "LINKEDIN_CLIENT_SECRET",
    service: "social",
    sensitive: true,
  },
};

function maskKey(val: string): string {
  if (val.length <= 8) return "••••••••";
  return val.slice(0, 6) + "••••" + val.slice(-4);
}

/** GET /admin/settings — list all platform settings (values masked) */
router.get("/settings", async (_req, res) => {
  try {
    const rows = await prisma.platformSetting.findMany({ orderBy: { key: "asc" } });
    const dbMap = new Map(rows.map((r) => [r.key, r]));

    const settings = Object.entries(SETTING_DEFINITIONS).map(([key, def]) => {
      const row = dbMap.get(key);
      let source: "database" | "environment" | "not_set" = "not_set";
      let maskedValue = "";
      if (row) {
        try {
          maskedValue = maskKey(decrypt(row.value));
          source = "database";
        } catch {
          // Row exists but was encrypted with a previous ENCRYPTION_KEY — fall back to env for display.
          if (def.envKey && process.env[def.envKey]?.trim()) {
            maskedValue = maskKey(process.env[def.envKey]!.trim());
            source = "environment";
          } else {
            maskedValue = "(decryption failed — re-save this key in admin)";
            source = "database";
          }
        }
      } else if (def.envKey && process.env[def.envKey]?.trim()) {
        maskedValue = maskKey(process.env[def.envKey]!.trim());
        source = "environment";
      }
      return { key, label: def.label, category: def.category, source, maskedValue, updatedAt: row?.updatedAt ?? null };
    });

    return res.json({ settings });
  } catch (err) {
    svcLog.error("[admin] GET /settings error:", err instanceof Error ? err.message : err);
    return res.status(500).json({ error: "Failed to load settings" });
  }
});

/** PUT /admin/settings — upsert a platform setting */
router.put("/settings", async (req: any, res) => {
  try {
    const { key, value } = req.body ?? {};
    if (!key || typeof key !== "string" || !SETTING_DEFINITIONS[key]) {
      return res.status(400).json({ error: "Invalid setting key" });
    }
    if (!value || typeof value !== "string" || value.trim().length === 0) {
      return res.status(400).json({ error: "Value is required" });
    }

    const def = SETTING_DEFINITIONS[key];
    const encrypted = encrypt(value.trim());

    await prisma.platformSetting.upsert({
      where: { key },
      update: { value: encrypted, label: def.label, category: def.category, updatedBy: req.user?.sub ?? null },
      create: { key, value: encrypted, label: def.label, category: def.category, updatedBy: req.user?.sub ?? null },
    });

    return res.json({ key, label: def.label, maskedValue: maskKey(value.trim()), source: "database" });
  } catch (err) {
    svcLog.error("[admin] PUT /settings error:", err instanceof Error ? err.message : err);
    return res.status(500).json({ error: "Failed to save setting" });
  }
});

/** DELETE /admin/settings/:key — remove a setting (revert to env var fallback) */
router.delete("/settings/:key", async (req, res) => {
  try {
    const { key } = req.params;
    if (!SETTING_DEFINITIONS[key]) return res.status(400).json({ error: "Invalid setting key" });
    await prisma.platformSetting.deleteMany({ where: { key } });
    return res.json({ key, deleted: true });
  } catch (err) {
    svcLog.error("[admin] DELETE /settings error:", err instanceof Error ? err.message : err);
    return res.status(500).json({ error: "Failed to delete setting" });
  }
});

/** GET /admin/queue-status — proxy social-service BullMQ / inline queue metrics */
router.get("/queue-status", async (_req, res) => {
  try {
    const socialUrl = getServiceUrl("SOCIAL_SERVICE_URL", "http://localhost:4004").replace(/\/$/, "");
    const r = await internalFetch(`${socialUrl}/internal/queue-status`);
    const data = await r.json().catch(() => ({ error: "Invalid response" }));
    return res.status(r.status).json(data);
  } catch (e) {
    return res.status(502).json({ error: "Social service unreachable" });
  }
});

/** GET /admin/worker-health-social — proxy social worker / process summary */
router.get("/worker-health-social", async (_req, res) => {
  try {
    const socialUrl = getServiceUrl("SOCIAL_SERVICE_URL", "http://localhost:4004").replace(/\/$/, "");
    const r = await internalFetch(`${socialUrl}/internal/worker-health`);
    const data = await r.json().catch(() => ({ error: "Invalid response" }));
    return res.status(r.status).json(data);
  } catch (e) {
    return res.status(502).json({ error: "Social service unreachable" });
  }
});

/** GET /admin/webhooks — all webhook endpoints across agencies */
router.get("/webhooks", async (_req, res) => {
  try {
    const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003").replace(/\/$/, "");
    const r = await internalFetch(`${clientsUrl}/internal/webhooks/all`);
    const data = await r.json().catch(() => ({ error: "Invalid response" }));
    return res.status(r.status).json(data);
  } catch (e) {
    return res.status(502).json({ error: "Clients service unreachable" });
  }
});

/** DELETE /admin/webhooks/:id — force-disable webhook endpoint (platform admin) */
router.delete("/webhooks/:id", async (req, res) => {
  try {
    const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003").replace(/\/$/, "");
    const r = await internalFetch(`${clientsUrl}/internal/webhooks/${encodeURIComponent(req.params.id)}/admin-disable`, {
      method: "PATCH",
    });
    const data = await r.json().catch(() => ({}));
    return res.status(r.status).json(data);
  } catch (e) {
    return res.status(502).json({ error: "Clients service unreachable" });
  }
});


/** 
 * ========== NEW ADMIN SETTINGS MANAGEMENT ENDPOINTS ==========
 * High Priority: Audit logs, social media integrations, webhooks, validation
 */

/** GET /admin/agencies/:agencyId/audit-logs — get setting audit trail */
router.get("/agencies/:agencyId/audit-logs", async (req, res) => {
  try {
    const { agencyId } = req.params;
    const take = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
    const skip = Math.max(Number(req.query.offset) || 0, 0);
    const { settingGroup, changeType } = req.query;

    const where: any = { agencyId };
    if (settingGroup) where.settingGroup = settingGroup;
    if (changeType) where.changeType = changeType;

    const logs = await prisma.platformSettingAuditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take,
      skip,
    });

    const total = await prisma.platformSettingAuditLog.count({ where });

    res.json({ logs, total, limit: take, offset: skip });
  } catch (e) {
    svcLog.error("Failed to fetch audit logs", { error: String(e) });
    res.status(500).json({ error: "Failed to fetch audit logs" });
  }
});

/** GET /admin/agencies/:agencyId/social-integrations — list all social integrations */
router.get("/agencies/:agencyId/social-integrations", async (req, res) => {
  try {
    const { agencyId } = req.params;

    const integrations = await prisma.socialMediaIntegration.findMany({
      where: { agencyId },
      select: {
        id: true,
        platform: true,
        isActive: true,
        accountHandle: true,
        expiresAt: true,
        lastSyncedAt: true,
        createdAt: true,
        updatedAt: true,
        // Omit apiKey, apiSecret, accessToken, refreshToken for security
      },
    });

    res.json(integrations);
  } catch (e) {
    svcLog.error("Failed to fetch social integrations", { error: String(e) });
    res.status(500).json({ error: "Failed to fetch social integrations" });
  }
});

/** POST /admin/agencies/:agencyId/social-integrations — create social integration */
router.post("/agencies/:agencyId/social-integrations", async (req, res) => {
  try {
    const { agencyId } = req.params;
    const { platform, apiKey, apiSecret, accountHandle, metadata } = req.body;

    if (!platform || !apiKey) {
      return res.status(400).json({ error: "Missing platform or apiKey" });
    }

    // Check if integration already exists to determine change type
    const existingIntegration = await prisma.socialMediaIntegration.findUnique({
      where: { agencyId_platform: { agencyId, platform } },
    });

    const isUpdate = !!existingIntegration;

    const encryptedApiKey = encrypt(apiKey);
    const encryptedApiSecret = apiSecret ? encrypt(apiSecret) : undefined;

    const integration = await prisma.socialMediaIntegration.upsert({
      where: { agencyId_platform: { agencyId, platform } },
      update: {
        apiKey: encryptedApiKey,
        apiSecret: encryptedApiSecret,
        accountHandle,
        metadata,
        updatedAt: new Date(),
      },
      create: {
        agencyId,
        platform,
        apiKey: encryptedApiKey,
        apiSecret: encryptedApiSecret,
        accountHandle,
        metadata,
        isActive: true,
        createdBy: (req as any).user?.sub || "system",
      },
    });

    // Log this change to audit trail with correct change type
    await prisma.platformSettingAuditLog.create({
      data: {
        agencyId,
        settingKey: `${platform}_integration`,
        settingGroup: "social_integrations",
        changeType: isUpdate ? "update" : "create",
        changedBy: (req as any).user?.sub || "system",
        changedByName: (req as any).user?.name || "System",
        reason: req.body.reason,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
        oldValue: isUpdate ? "***REDACTED***" : null,
        newValue: "***REDACTED***",
      },
    });

    res.status(isUpdate ? 200 : 201).json({ id: integration.id, platform, accountHandle, createdAt: integration.createdAt });
  } catch (e) {
    svcLog.error("Failed to create social integration", { error: String(e) });
    res.status(500).json({ error: "Failed to create social integration" });
  }
});

/** DELETE /admin/agencies/:agencyId/social-integrations/:integrationId — remove integration */
router.delete("/agencies/:agencyId/social-integrations/:integrationId", async (req, res) => {
  try {
    const { agencyId, integrationId } = req.params;

    const integration = await prisma.socialMediaIntegration.findUnique({
      where: { id: integrationId },
    });
    if (!integration || integration.agencyId !== agencyId) {
      return res.status(404).json({ error: "Integration not found" });
    }

    await prisma.$transaction([
      prisma.socialMediaIntegration.delete({ where: { id: integrationId } }),
      prisma.platformSettingAuditLog.create({
        data: {
          agencyId,
          settingKey: `integration_${integrationId}`,
          settingGroup: "social_integrations",
          changeType: "delete",
          changedBy: (req as any).user?.sub || "system",
          changedByName: (req as any).user?.name || "System",
          reason: req.body?.reason,
          ipAddress: req.ip,
          userAgent: req.get("user-agent"),
          oldValue: "***REDACTED***",
          newValue: null,
        },
      }),
    ]);

    res.json({ success: true });
  } catch (e) {
    svcLog.error("Failed to delete social integration", { error: String(e) });
    res.status(500).json({ error: "Failed to delete social integration" });
  }
});

/** GET /admin/agencies/:agencyId/webhooks — list webhooks */
router.get("/agencies/:agencyId/webhooks", async (req, res) => {
  try {
    const { agencyId } = req.params;

    const webhooks = await prisma.webhookConfig.findMany({
      where: { agencyId },
      select: {
        id: true, agencyId: true, name: true, url: true, eventTypes: true,
        platform: true, isActive: true, retryCount: true, retryDelay: true,
        createdBy: true, createdAt: true, updatedAt: true, headers: true,
        logs: { take: 10, orderBy: { createdAt: "desc" } },
      },
    });

    res.json(webhooks);
  } catch (e) {
    svcLog.error("Failed to fetch webhooks", { error: String(e) });
    res.status(500).json({ error: "Failed to fetch webhooks" });
  }
});

/** POST /admin/agencies/:agencyId/webhooks — create webhook */
router.post("/agencies/:agencyId/webhooks", async (req, res) => {
  try {
    const { agencyId } = req.params;
    const { name, url, eventTypes, platform, retryCount, headers } = req.body;

    if (!name || !url || !eventTypes || !platform) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const secret = crypto.randomBytes(32).toString("hex");

    const webhook = await prisma.webhookConfig.create({
      data: {
        agencyId,
        name,
        url,
        eventTypes: JSON.stringify(eventTypes),
        platform,
        retryCount: retryCount ?? 3,
        secret,
        headers: headers || null,
        createdBy: (req as any).user?.sub || "system",
      },
    });

    await prisma.platformSettingAuditLog.create({
      data: {
        agencyId,
        settingKey: `webhook_${webhook.id}`,
        settingGroup: "webhooks",
        changeType: "create",
        changedBy: (req as any).user?.sub || "system",
        changedByName: (req as any).user?.name || "System",
        reason: req.body.reason,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
        oldValue: null,
        newValue: JSON.stringify({ name, url, platform, eventTypes }),
      },
    });

    res.status(201).json({
      id: webhook.id,
      name,
      url,
      platform,
      isActive: webhook.isActive,
      createdAt: webhook.createdAt,
    });
  } catch (e) {
    svcLog.error("Failed to create webhook", { error: String(e) });
    res.status(500).json({ error: "Failed to create webhook" });
  }
});

/** PATCH /admin/agencies/:agencyId/webhooks/:webhookId — update webhook */
router.patch("/agencies/:agencyId/webhooks/:webhookId", async (req, res) => {
  try {
    const { agencyId, webhookId } = req.params;
    const { name, url, eventTypes, isActive, retryCount } = req.body;

    const oldWebhook = await prisma.webhookConfig.findUnique({ where: { id: webhookId } });
    if (!oldWebhook) return res.status(404).json({ error: "Webhook not found" });
    if (oldWebhook.agencyId !== agencyId) return res.status(403).json({ error: "Forbidden" });

    const updated = await prisma.webhookConfig.update({
      where: { id: webhookId },
      data: {
        ...(name && { name }),
        ...(url && { url }),
        ...(eventTypes && { eventTypes: JSON.stringify(eventTypes) }),
        ...(isActive !== undefined && { isActive }),
        ...(retryCount !== undefined && { retryCount }),
        updatedAt: new Date(),
      },
    });

    await prisma.platformSettingAuditLog.create({
      data: {
        agencyId,
        settingKey: `webhook_${webhookId}`,
        settingGroup: "webhooks",
        changeType: "update",
        changedBy: (req as any).user?.sub || "system",
        changedByName: (req as any).user?.name || "System",
        reason: req.body.reason,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
        oldValue: JSON.stringify({ name: oldWebhook.name, url: oldWebhook.url }),
        newValue: JSON.stringify({ name: updated.name, url: updated.url }),
      },
    });

    res.json(updated);
  } catch (e) {
    svcLog.error("Failed to update webhook", { error: String(e) });
    res.status(500).json({ error: "Failed to update webhook" });
  }
});

/** POST /admin/agencies/:agencyId/webhooks/:webhookId/test — test webhook */
router.post("/agencies/:agencyId/webhooks/:webhookId/test", async (req, res) => {
  try {
    const { agencyId, webhookId } = req.params;

    const webhook = await prisma.webhookConfig.findUnique({ where: { id: webhookId } });
    if (!webhook) return res.status(404).json({ error: "Webhook not found" });
    if (webhook.agencyId !== agencyId) return res.status(403).json({ error: "Forbidden" });

    const testPayload = {
      event: "test",
      timestamp: new Date().toISOString(),
      data: { message: "Test webhook payload" },
    };

    const signedBody = JSON.stringify(testPayload);

    const startTime = Date.now();
    try {
      const customHeaders: Record<string, string> = {};
      if (webhook.headers) {
        try {
          const headersObj = typeof webhook.headers === 'string' ? JSON.parse(webhook.headers) : webhook.headers;
          Object.entries(headersObj as any).forEach(([k, v]) => {
            if (typeof v === 'string') customHeaders[k] = v;
          });
        } catch {}
      }

      const response = await fetch(webhook.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...customHeaders,
        },
        body: signedBody,
        signal: AbortSignal.timeout(15_000),
      });

      const duration = Date.now() - startTime;

      await prisma.webhookLog.create({
        data: {
          webhookId,
          eventType: "test",
          triggerData: testPayload,
          statusCode: response.status,
          responseBody: await response.text(),
          duration,
        },
      });

      res.json({ success: true, statusCode: response.status, duration });
    } catch (e) {
      const duration = Date.now() - startTime;

      await prisma.webhookLog.create({
        data: {
          webhookId,
          eventType: "test",
          triggerData: testPayload,
          error: String(e),
          duration,
        },
      });

      res.status(400).json({ error: "Webhook test failed", details: String(e) });
    }
  } catch (e) {
    svcLog.error("Failed to test webhook", { error: String(e) });
    res.status(500).json({ error: "Failed to test webhook" });
  }
});

/** GET /admin/agencies/:agencyId/webhooks/:webhookId/logs — webhook execution logs */
router.get("/agencies/:agencyId/webhooks/:webhookId/logs", async (req, res) => {
  try {
    const { agencyId, webhookId } = req.params;
    const take = Math.min(Math.max(Number(req.query.limit) || 50, 1), 500);
    const skip = Math.max(Number(req.query.offset) || 0, 0);

    const webhook = await prisma.webhookConfig.findUnique({ where: { id: webhookId } });
    if (!webhook || webhook.agencyId !== agencyId) {
      return res.status(404).json({ error: "Webhook not found" });
    }

    const logs = await prisma.webhookLog.findMany({
      where: { webhookId },
      orderBy: { createdAt: "desc" },
      take,
      skip,
    });

    const total = await prisma.webhookLog.count({ where: { webhookId } });

    res.json({ logs, total, limit: take, offset: skip });
  } catch (e) {
    svcLog.error("Failed to fetch webhook logs", { error: String(e) });
    res.status(500).json({ error: "Failed to fetch webhook logs" });
  }
});

/** DELETE /admin/agencies/:agencyId/webhooks/:webhookId — delete webhook */
router.delete("/agencies/:agencyId/webhooks/:webhookId", async (req, res) => {
  try {
    const { agencyId, webhookId } = req.params;

    const webhook = await prisma.webhookConfig.findUnique({ where: { id: webhookId } });
    if (!webhook) return res.status(404).json({ error: "Webhook not found" });
    if (webhook.agencyId !== agencyId) return res.status(403).json({ error: "Forbidden" });

    await prisma.$transaction(async (tx) => {
      await tx.platformSettingAuditLog.create({
        data: {
          agencyId,
          settingKey: `webhook_${webhookId}`,
          settingGroup: "webhooks",
          changeType: "delete",
          changedBy: (req as any).user?.sub || "system",
          changedByName: (req as any).user?.name || "System",
          reason: req.body?.reason,
          ipAddress: req.ip,
          userAgent: req.get("user-agent"),
          oldValue: JSON.stringify({ name: webhook.name, url: webhook.url }),
          newValue: null,
        },
      });
      await tx.webhookConfig.delete({ where: { id: webhookId } });
    });

    res.json({ success: true });
  } catch (e) {
    svcLog.error("Failed to delete webhook", { error: String(e) });
    res.status(500).json({ error: "Failed to delete webhook" });
  }
});
/** GET /admin/validation-rules — get all validation rules */
router.get("/validation-rules", async (req, res) => {
  try {
    const rules = await prisma.settingValidationRule.findMany({
      where: { agencyId: null }, // Global rules
      orderBy: { createdAt: "desc" },
    });

    res.json(rules);
  } catch (e) {
    svcLog.error("Failed to fetch validation rules", { error: String(e) });
    res.status(500).json({ error: "Failed to fetch validation rules" });
  }
});

/** POST /admin/validation-rules — create validation rule */
router.post("/validation-rules", async (req, res) => {
  try {
    const { settingKey, validationType, validationValue, description, alertSeverity } = req.body;

    if (!settingKey || !validationType || !validationValue) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const rule = await prisma.settingValidationRule.create({
      data: {
        settingKey,
        validationType,
        validationValue,
        description,
        alertSeverity: alertSeverity || "warning",
        isAlert: true,
      },
    });

    res.status(201).json(rule);
  } catch (e) {
    svcLog.error("Failed to create validation rule", { error: String(e) });
    res.status(500).json({ error: "Failed to create validation rule" });
  }
});


export { router as adminRoutes };
