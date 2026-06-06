import { Router } from "express";
import crypto from "crypto";
import { requireAuth } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { encrypt, decrypt } from "../lib/encryption";
import { publicAppOrigin, svcLog} from "@sabuji/shared";
import { getServiceUrl } from "../lib/env";
import { internalFetch } from "../lib/internal-fetch";
import { getPlanLimitsForAgency } from "../lib/plan-limits";
import { hasClientPortalAccess } from "../lib/client-portal-access";
import { testProviderConnection } from "../lib/test-provider";
import { isFeatureEnabled, getAllFeaturesForAgency } from "../lib/feature-access";

const publicRouter = Router();

publicRouter.get("/invites/:token", async (req, res) => {
  const invite = await prisma.agencyInvite.findUnique({
    where: { token: req.params.token },
    include: { agency: { select: { name: true, slug: true } } },
  });
  if (!invite) return res.status(404).json({ error: "Invite not found" });
  if (invite.usedAt) return res.status(400).json({ error: "Invite already used" });
  if (invite.expiresAt < new Date()) return res.status(400).json({ error: "Invite expired" });
  return res.json(invite);
});

publicRouter.post("/invites/:token/accept", async (req, res) => {
  const { token } = req.params;
  const { name, password } = req.body ?? {};
  if (!name || !password) return res.status(400).json({ error: "name and password required" });
  const invite = await prisma.agencyInvite.findUnique({
    where: { token },
    include: { agency: true },
  });
  if (!invite) return res.status(404).json({ error: "Invite not found" });
  if (invite.usedAt) return res.status(400).json({ error: "Invite already used" });
  if (invite.expiresAt < new Date()) return res.status(400).json({ error: "Invite expired" });
  const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
  const createRes = await internalFetch(`${authUrl}/internal/create-user`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: invite.email,
      name: String(name).trim(),
      password: String(password),
      agencyId: invite.agencyId,
      agencyRole: invite.agencyRole,
      customRoleId: invite.customRoleId ?? undefined,
    }),
  });
  if (!createRes.ok) {
    const err = await createRes.json().catch(() => ({}));
    if (err.code === "USER_EXISTS") {
      const linkRes = await internalFetch(`${authUrl}/internal/link-user-to-agency`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: invite.email,
          password: String(password),
          agencyId: invite.agencyId,
          agencyRole: invite.agencyRole,
          customRoleId: invite.customRoleId ?? undefined,
        }),
      });
      if (!linkRes.ok) {
        const linkErr = await linkRes.json().catch(() => ({}));
        return res.status(linkRes.status).json(linkErr);
      }
    } else {
      return res.status(createRes.status).json(err);
    }
  }
  await prisma.agencyInvite.update({
    where: { id: invite.id },
    data: { usedAt: new Date() },
  });
  return res.json({ success: true, message: "Account created. You can sign in now." });
});

const router = Router();
router.use(publicRouter);
router.use(requireAuth);

function canManageAgencyUsers(role: string): boolean {
  return role === "AGENCY_SUPER_ADMIN" || role === "AGENCY_ADMIN";
}

function isViewer(user: { isPlatformAdmin?: boolean; agencyRole?: string }): boolean {
  return !user.isPlatformAdmin && user.agencyRole === "AGENCY_VIEWER";
}

const USAGE_TYPES = [
  { id: "clients", label: "Clients", description: "Number of active clients." },
  { id: "strategy", label: "AI strategy", description: "Marketing strategy generated." },
  { id: "content_items", label: "Content items", description: "Calendar posts." },
  { id: "campaigns", label: "Campaigns", description: "Paid campaigns." },
  { id: "creatives", label: "Creatives", description: "Uploaded creatives." },
  { id: "platform_connections", label: "Platform connections", description: "Connected accounts." },
  { id: "stakeholders", label: "Stakeholders", description: "Client portal users." },
  { id: "requirements", label: "Requirements", description: "Client briefs." },
  { id: "social_handles", label: "Social handles", description: "Handles per client." },
  { id: "brand_assets", label: "Brand assets", description: "Uploaded brand files." },
];

/** GET /agency/usage - agency credits + usage from Clients service */
router.get("/usage", async (req: any, res) => {
  const agencyId = req.user.agencyId;
  if (!agencyId) {
    return res.json({ agency: null, usageTypes: USAGE_TYPES, byClient: [], totals: {} });
  }
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { id: true, name: true, plan: true, credits: true, creditExempt: true, whiteLabelConfig: true, partnerType: true, partnerStatus: true },
  });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
  let byClient: any[] = [];
  let totals: Record<string, number> = {};
  try {
    const uRes = await internalFetch(`${clientsUrl}/internal/agency/${agencyId}/usage`);
    if (uRes.ok) {
      const data = await uRes.json();
      byClient = data.byClient ?? [];
      totals = data.totals ?? {};
    }
  } catch (err) {
    svcLog.warn("Failed to fetch agency usage:", err);
  }
  const planLimits = await getPlanLimitsForAgency(agency.id);
  return res.json({
    agency: { id: agency.id, name: agency.name, plan: agency.plan, credits: agency.credits, creditExempt: agency.creditExempt, planLimits, whiteLabelConfig: agency.whiteLabelConfig, partnerType: agency.partnerType, partnerStatus: agency.partnerStatus },
    usageTypes: USAGE_TYPES,
    byClient,
    totals,
  });
});

/** GET /agency/users - list users for current agency (forward to Auth service) */
router.get("/users", async (req: any, res) => {
  const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
  const token = req.headers.authorization;
  const uRes = await fetch(`${authUrl}/agency/users`, {
    headers: token ? { Authorization: token } : {},
  });
  const data = await uRes.text();
  return res.status(uRes.status).set("Content-Type", uRes.headers.get("content-type") ?? "application/json").send(data);
});

/** GET /agency/me - returns agency info only; BFF merges with user from JWT */
router.get("/me", async (req: any, res) => {
  const agencyId = req.user.agencyId;
  let agency: Record<string, unknown> | null = null;
  if (agencyId) {
    const row = await prisma.agency.findUnique({
      where: { id: agencyId },
      select: {
        id: true,
        name: true,
        slug: true,
        plan: true,
        credits: true,
        creditExempt: true,
        whiteLabelConfig: true,
        partnerType: true,
        partnerStatus: true,
        clientPortalAddOn: true,
        clientPortalGrandfathered: true,
        pulseBadgeEnabled: true,
      },
    });
    if (row) {
      const [clientPortalEnabled, planLimits] = await Promise.all([
        hasClientPortalAccess(agencyId),
        getPlanLimitsForAgency(agencyId),
      ]);
      agency = { ...row, clientPortalEnabled, planLimits };
    }
  }
  return res.json({
    email: req.user.email ?? null,
    name: req.user.name ?? null,
    agencyRole: req.user.agencyRole ?? null,
    isPlatformAdmin: req.user.isPlatformAdmin === true,
    permissions: Array.isArray(req.user.permissions) ? req.user.permissions : [],
    agency,
  });
});

/** GET /agency/features - list of features enabled for current agency */
router.get("/features", async (req: any, res) => {
  const agencyId = req.user.agencyId;
  if (!agencyId) {
    return res.json({
      own_api: false,
      trend_intelligence: false,
      ad_management: false,
      webhooks: false,
      social_listening: false,
    });
  }
  const result = await getAllFeaturesForAgency(agencyId);
  return res.json(result);
});

/** GET /agency/api-settings - list agency API configs (requires own_api) */
router.get("/api-settings", async (req: any, res) => {
  if (isViewer(req.user)) {
    return res.status(403).json({ error: "Viewers cannot view API key settings" });
  }
  const agencyId = req.user.agencyId;
  if (!agencyId) return res.status(400).json({ error: "Agency context required" });
  const allowed = await isFeatureEnabled(agencyId, "own_api");
  if (!allowed) return res.status(403).json({ error: "This feature is not enabled for your agency. Contact platform admin." });
  const configs = await prisma.agencyApiConfig.findMany({
    where: { agencyId },
    orderBy: { provider: "asc" },
  });
  const masked = configs.map((c) => {
    let keyPreview = "";
    try {
      const raw = decrypt(c.apiKey);
      keyPreview = raw.length > 12 ? `${raw.slice(0, 8)}...${raw.slice(-4)}` : "****";
    } catch {
      keyPreview = c.apiKey ? "****" : "";
    }
    return {
      id: c.id,
      provider: c.provider,
      displayName: c.displayName,
      model: c.model,
      isActive: c.isActive,
      maxTokens: c.maxTokens,
      apiKey: keyPreview,
    };
  });
  return res.json(masked);
});

/** POST /agency/api-settings - create or upsert agency API config (requires own_api, editors+) */
router.post("/api-settings", async (req: any, res) => {
  if (isViewer(req.user)) return res.status(403).json({ error: "Viewers cannot modify API settings" });
  const agencyId = req.user.agencyId;
  if (!agencyId) return res.status(400).json({ error: "Agency context required" });
  const allowed = await isFeatureEnabled(agencyId, "own_api");
  if (!allowed) return res.status(403).json({ error: "This feature is not enabled for your agency. Contact platform admin." });
  const { provider, displayName, apiKey, model, isActive = true, maxTokens = 4000 } = req.body ?? {};
  if (!provider || !displayName || !apiKey || !model) {
    return res.status(400).json({ error: "provider, displayName, apiKey, model required" });
  }
  const encryptedKey = encrypt(String(apiKey));
  const config = await prisma.agencyApiConfig.upsert({
    where: { agencyId_provider: { agencyId, provider: String(provider).trim().toLowerCase() } },
    create: {
      agencyId,
      provider: String(provider).trim().toLowerCase(),
      displayName: String(displayName).trim(),
      apiKey: encryptedKey,
      model: String(model),
      isActive: !!isActive,
      maxTokens: Number(maxTokens) || 4000,
    },
    update: {
      displayName: String(displayName).trim(),
      apiKey: encryptedKey,
      model: String(model),
      isActive: !!isActive,
      maxTokens: Number(maxTokens) || 4000,
    },
  });
  return res.status(201).json({
    id: config.id,
    provider: config.provider,
    displayName: config.displayName,
    model: config.model,
    isActive: config.isActive,
    maxTokens: config.maxTokens,
  });
});

/** PATCH /agency/api-settings/:id - update agency API config (requires own_api, editors+) */
router.patch("/api-settings/:id", async (req: any, res) => {
  if (isViewer(req.user)) return res.status(403).json({ error: "Viewers cannot modify API settings" });
  const agencyId = req.user.agencyId;
  if (!agencyId) return res.status(400).json({ error: "Agency context required" });
  const allowed = await isFeatureEnabled(agencyId, "own_api");
  if (!allowed) return res.status(403).json({ error: "This feature is not enabled for your agency. Contact platform admin." });
  const { id } = req.params;
  const config = await prisma.agencyApiConfig.findFirst({ where: { id, agencyId } });
  if (!config) return res.status(404).json({ error: "API config not found" });
  const body = req.body ?? {};
  const data: Record<string, unknown> = {};
  if (body.displayName !== undefined) data.displayName = String(body.displayName).trim();
  if (body.apiKey !== undefined && String(body.apiKey).length > 0) data.apiKey = encrypt(String(body.apiKey));
  if (body.model !== undefined) data.model = String(body.model);
  if (body.isActive !== undefined) data.isActive = !!body.isActive;
  if (body.maxTokens !== undefined) data.maxTokens = Number(body.maxTokens) || 4000;
  const updated = await prisma.agencyApiConfig.update({
    where: { id },
    data: data as any,
  });
  return res.json({
    id: updated.id,
    provider: updated.provider,
    displayName: updated.displayName,
    model: updated.model,
    isActive: updated.isActive,
    maxTokens: updated.maxTokens,
  });
});

/** DELETE /agency/api-settings/:id - delete agency API config (requires own_api, editors+) */
router.delete("/api-settings/:id", async (req: any, res) => {
  if (isViewer(req.user)) return res.status(403).json({ error: "Viewers cannot modify API settings" });
  const agencyId = req.user.agencyId;
  if (!agencyId) return res.status(400).json({ error: "Agency context required" });
  const allowed = await isFeatureEnabled(agencyId, "own_api");
  if (!allowed) return res.status(403).json({ error: "This feature is not enabled for your agency. Contact platform admin." });
  const { id } = req.params;
  const config = await prisma.agencyApiConfig.findFirst({ where: { id, agencyId } });
  if (!config) return res.status(404).json({ error: "API config not found" });
  await prisma.agencyApiConfig.delete({ where: { id } });
  return res.json({ ok: true });
});

/** POST /agency/api-settings/test - test agency API config connection. Body: { id?: string, provider?, apiKey?, model? } */
router.post("/api-settings/test", async (req: any, res) => {
  const agencyId = req.user.agencyId;
  if (!agencyId) return res.status(400).json({ error: "Agency context required" });
  const allowed = await isFeatureEnabled(agencyId, "own_api");
  if (!allowed) return res.status(403).json({ error: "This feature is not enabled for your agency." });

  const { id, provider, apiKey, model } = req.body ?? {};

  if (id) {
    const config = await prisma.agencyApiConfig.findFirst({ where: { id: String(id), agencyId } });
    if (!config) return res.status(404).json({ error: "API config not found" });
    let decryptedKey: string;
    try {
      decryptedKey = decrypt(config.apiKey);
    } catch {
      return res.json({ status: "error", message: "Could not decrypt API key" });
    }
    const result = await testProviderConnection(config.provider, decryptedKey, config.model);
    return res.json(result);
  }

  if (provider && apiKey) {
    const result = await testProviderConnection(String(provider), String(apiKey), String(model ?? ""));
    return res.json(result);
  }

  return res.status(400).json({ error: "Provide id (to test saved config) or provider + apiKey (to test before saving)" });
});

/** GET /agency/api-usage - returns AI API usage stats for current agency */
router.get("/api-usage", async (req: any, res) => {
  const agencyId = req.user.agencyId;
  if (!agencyId) return res.json({ byMonth: {}, total: 0, rows: [] });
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

/** GET /agency/invites — list pending invites (viewers may read; only admins create) */
router.get("/invites", async (req: any, res) => {
  const role = req.user.agencyRole;
  const perms = (req.user?.permissions ?? []) as string[];
  const canViewByRole = role === "AGENCY_SUPER_ADMIN" || role === "AGENCY_ADMIN" || role === "AGENCY_EDITOR" || role === "AGENCY_VIEWER";
  const canViewByPermission =
    perms.includes("team.invite") ||
    perms.includes("team.manage_roles") ||
    perms.includes("team.remove");
  const canView = canViewByRole || canViewByPermission || req.user?.isPlatformAdmin === true;
  if (!canView) {
    return res.status(403).json({ error: "Forbidden" });
  }
  const agencyId = req.user.agencyId ?? (req.user.isPlatformAdmin ? (req.query.agencyId as string | undefined) : null);
  // No agency workspace (e.g. solo flows): return empty list instead of 400 so dashboards don't spam console errors.
  if (!agencyId) return res.json([]);
  const invites = await prisma.agencyInvite.findMany({
    where: { agencyId, usedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return res.json(invites);
});

/** POST /agency/invites */
router.post("/invites", async (req: any, res) => {
  const perms = (req.user?.permissions ?? []) as string[];
  const canPost =
    canManageAgencyUsers(req.user.agencyRole) ||
    req.user?.isPlatformAdmin === true ||
    perms.includes("team.invite");
  if (!canPost) {
    return res.status(403).json({ error: "Forbidden" });
  }
  const { email, agencyRole, customRoleId, agencyId: bodyAgencyId } = req.body ?? {};
  const agencyId = req.user.agencyId ?? (req.user.isPlatformAdmin ? bodyAgencyId : null);
  if (!agencyId || typeof agencyId !== "string") {
    return res.status(400).json({ error: "Agency context or agencyId (for platform admin) is required" });
  }
  if (!email || typeof email !== "string") {
    return res.status(400).json({ error: "Email is required" });
  }
  const MAX_PENDING_INVITES = 50;
  const pendingCount = await prisma.agencyInvite.count({
    where: { agencyId, usedAt: null, expiresAt: { gt: new Date() } },
  });
  if (pendingCount >= MAX_PENDING_INVITES) {
    return res.status(400).json({ error: `Maximum ${MAX_PENDING_INVITES} pending invites. Some invites may have expired; remove old ones before adding more.` });
  }
  const planLimits = await getPlanLimitsForAgency(agencyId);
  const maxTeam = planLimits.maxTeamMembers;
  if (maxTeam != null && maxTeam > 0) {
    const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
    const countRes = await internalFetch(`${authUrl}/internal/agency/${agencyId}/user-count`);
    const userCount = countRes.ok ? ((await countRes.json()) as { count?: number }).count ?? 0 : 0;
    if (userCount + pendingCount + 1 > maxTeam) {
      return res.status(403).json({
        error: `Team member limit reached (${maxTeam} per plan). Upgrade your plan to invite more users.`,
      });
    }
  }
  if (
    typeof agencyRole === "string" &&
    (agencyRole.startsWith("CLIENT_") ||
      agencyRole === "CLIENT_VIEWER" ||
      agencyRole === "CLIENT_EDITOR" ||
      agencyRole === "CLIENT_ADMIN")
  ) {
    return res.status(400).json({
      error:
        "Stakeholder invites are created per brand: open a brand → Stakeholders. Team Hub invites are for agency teammates only.",
    });
  }
  const r =
    agencyRole === "AGENCY_SUPER_ADMIN" || agencyRole === "AGENCY_ADMIN" || agencyRole === "AGENCY_EDITOR"
      ? agencyRole
      : "AGENCY_VIEWER";
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);
  const agency = await prisma.agency.findUnique({ where: { id: agencyId }, select: { name: true } });
  const invite = await prisma.agencyInvite.create({
    data: {
      token,
      agencyId,
      email: email.trim().toLowerCase(),
      agencyRole: r,
      customRoleId: customRoleId && typeof customRoleId === "string" ? customRoleId : null,
      expiresAt,
      createdBy: req.user.sub,
    },
  });
  const baseUrl = publicAppOrigin();
  const inviteLink = `${baseUrl}/auth/accept-agency-invite?token=${token}`;
  void (async () => {
    const { sendActionEmail } = await import("../lib/send-action-email");
    const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
    let inviterName = "A team member";
    try {
      const uRes = await internalFetch(`${authUrl}/internal/users?ids=${encodeURIComponent(req.user.sub)}`);
      if (uRes.ok) {
        const users = (await uRes.json()) as { name?: string }[];
        if (users[0]?.name) inviterName = users[0].name;
      }
    } catch {
      /* ignore */
    }
    await sendActionEmail({
      slug: "team_member_invited",
      to: invite.email,
      variables: {
        inviteeName: invite.email.split("@")[0],
        inviterName,
        teamName: agency?.name ?? "Agency",
        role: invite.agencyRole.replace(/_/g, " "),
        acceptUrl: inviteLink,
      },
    });
  })().catch(() => {});
  return res.status(201).json({
    invite: { id: invite.id, email: invite.email, agencyRole: invite.agencyRole, expiresAt: invite.expiresAt },
    inviteLink,
  });
});

/** GET /agency/addons - available add-ons with current status for this agency */
router.get("/addons", async (req: any, res) => {
  const agencyId = req.user.agencyId;
  if (!agencyId) return res.json({ addons: [] });

  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: {
      plan: true,
      seoToolsAddOn: true,
      googleIntegrationAddOn: true,
      clientPortalAddOn: true,
      clientPortalGrandfathered: true,
      videoGenerationAddOn: true,
      creditExempt: true,
    },
  });
  if (!agency) return res.status(404).json({ error: "Agency not found" });

  const planRow = await prisma.planLimit.findUnique({
    where: { plan: agency.plan, isActive: true },
    select: { clientPortal: true, whiteLabel: true, prioritySupport: true, ownApiKeys: true, videoGenerationIncluded: true },
  });

  const ADDON_CATALOG = [
    { slug: "seo_tools", displayName: "SEO Tools", description: "Backlink analysis, keyword research, and site audits", priceMonthlyCents: 900, planFlag: "ownApiKeys", purchasedCol: "seoToolsAddOn" },
    { slug: "google_integration", displayName: "Google Integration", description: "Google Analytics, Search Console, and Ads integration", priceMonthlyCents: 900, planFlag: "ownApiKeys", purchasedCol: "googleIntegrationAddOn" },
    { slug: "client_portal", displayName: "Client Brand Portal", description: "Branded portal for stakeholder approvals and reporting", priceMonthlyCents: 1400, planFlag: "clientPortal", purchasedCol: "clientPortalAddOn" },
    {
      slug: "video_generation",
      displayName: "AI Video Generation",
      description: "Short-form AI video (Veo / Kling) for social — billed in credits per clip",
      priceMonthlyCents: 1900,
      planFlag: "videoGenerationIncluded",
      purchasedCol: "videoGenerationAddOn",
    },
    { slug: "white_label", displayName: "White-label Reports", description: "Custom-branded PDF reports with your logo and domain", priceMonthlyCents: 1900, planFlag: "whiteLabel", purchasedCol: null },
    { slug: "priority_support", displayName: "Priority Support", description: "Dedicated email support with 4-hour response SLA", priceMonthlyCents: 1400, planFlag: "prioritySupport", purchasedCol: null },
  ];

  const addons = ADDON_CATALOG.map((a) => {
    const includedInPlan = agency.creditExempt || (planRow && (planRow as Record<string, unknown>)[a.planFlag] === true);
    const purchased = a.purchasedCol ? !!(agency as Record<string, unknown>)[a.purchasedCol] : false;
    const grandfathered = a.slug === "client_portal" && agency.clientPortalGrandfathered;
    return {
      slug: a.slug,
      displayName: a.displayName,
      description: a.description,
      priceMonthlyCents: a.priceMonthlyCents,
      enabled: includedInPlan || purchased || grandfathered,
      source: includedInPlan ? "plan" : purchased ? "addon" : grandfathered ? "grandfathered" : null,
    };
  });

  return res.json({ addons });
});

export { router as agencyRoutes };
