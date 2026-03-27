import { Router } from "express";
import crypto from "crypto";
import { requireAuth } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { getStakeholderRole, canEditRequirements, canEditSocialHandles, canEditBrandAssets, canManageStakeholders } from "../lib/access";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";
import { clientPortalEnabledForAgencyId } from "../lib/client-portal";

const router = Router({ mergeParams: true });
function getAuthUrl(): string {
  return getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
}
function getBaseUrl(): string {
  return getServiceUrl("BASE_URL", "http://localhost:3000");
}

router.use(requireAuth);

function portalSubPath(req: any): string {
  const raw = (req.originalUrl || req.url || "").split("?")[0];
  if (raw.startsWith("/portal")) return raw.slice("/portal".length) || "/";
  return raw || "/";
}

router.use(async (req: any, res, next) => {
  const path = portalSubPath(req);
  let clientId: string | null = null;
  const m = path.match(/^\/clients\/([^/]+)/);
  if (m) clientId = m[1];
  else if (path === "/clients" || path === "/clients/") {
    const sc = (req.user?.stakeholderClients ?? []) as { clientId: string }[];
    if (sc.length) clientId = sc[0].clientId;
  }
  if (!clientId) return next();
  try {
    const client = await prisma.client.findUnique({
      where: { id: clientId },
      select: { agencyId: true },
    });
    if (!client) return res.status(404).json({ error: "Client not found" });
    const enabled = await clientPortalEnabledForAgencyId(client.agencyId);
    if (!enabled) {
      return res.status(403).json({
        error:
          "Brand portal is not enabled for this partner. Ask your agency to upgrade or add the Client Portal add-on.",
        code: "CLIENT_PORTAL_DISABLED",
      });
    }
    return next();
  } catch (e) {
    console.error("client portal gate:", e);
    return res.status(500).json({ error: "Failed to verify portal access" });
  }
});

async function portalRole(req: any): Promise<string | null> {
  const role = getStakeholderRole(req.user, req.params.clientId);
  if (!role) return null;
  const membership = await prisma.clientStakeholder.findFirst({
    where: { clientId: req.params.clientId, userId: req.user?.sub },
  });
  return membership ? membership.role : null;
}

type WhiteLabelConfigShape = {
  brandName?: string;
  logoUrl?: string;
  primaryColor?: string;
  domain?: string;
  discoveryBotName?: string;
};

/** Partner + client context for branded stakeholder portal (agency white-label + brand kit accents). */
async function buildPortalBranding(
  agencyId: string,
  client: { businessName: string; brandKit: unknown },
): Promise<{
  partnerLabel: string;
  logoUrl: string | null;
  primaryColor: string | null;
  portalDomain: string | null;
  clientBusinessName: string;
  agencyId: string;
}> {
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002").replace(/\/$/, "");
  let agencyName: string | null = null;
  let wlRaw: unknown = null;
  try {
    const res = await internalFetch(`${platformUrl}/internal/agency/${agencyId}/portal-branding`);
    if (res.ok) {
      const j = (await res.json()) as { agencyName?: string; whiteLabelConfig?: unknown };
      agencyName = typeof j.agencyName === "string" ? j.agencyName : null;
      wlRaw = j.whiteLabelConfig ?? null;
    }
  } catch {
    /* partner unavailable — fall back to neutral copy */
  }
  const wl = wlRaw && typeof wlRaw === "object" ? (wlRaw as WhiteLabelConfigShape) : {};
  const kit =
    client.brandKit && typeof client.brandKit === "object" ? (client.brandKit as Record<string, unknown>) : {};
  const partnerLabel =
    (typeof wl.brandName === "string" && wl.brandName.trim()) || agencyName || "Your growth partner";
  const logoUrl = (typeof wl.logoUrl === "string" && wl.logoUrl.trim()) || null;
  const primaryColor =
    (typeof wl.primaryColor === "string" && wl.primaryColor.trim()) ||
    (typeof kit.primaryColor === "string" && kit.primaryColor.trim()) ||
    null;
  const portalDomain = typeof wl.domain === "string" && wl.domain.trim() ? wl.domain.trim() : null;

  return {
    partnerLabel,
    logoUrl,
    primaryColor,
    portalDomain,
    clientBusinessName: client.businessName,
    agencyId,
  };
}

/** GET /portal/clients — list clients for stakeholder (from JWT stakeholderClients) */
router.get("/clients", async (req: any, res) => {
  const sc = (req.user?.stakeholderClients ?? []) as { clientId: string; role: string }[];
  if (sc.length === 0) return res.json([]);
  const clientIds = sc.map((s) => s.clientId);
  const clients = await prisma.client.findMany({
    where: { id: { in: clientIds } },
    select: { id: true, businessName: true, lifecycleStatus: true },
  });
  return res.json(clients);
});

/** GET /portal/clients/:clientId/overview — client + requirements + socialHandles + brandAssets for dashboard */
router.get("/clients/:clientId/overview", async (req: any, res) => {
  const role = await portalRole(req);
  if (!role) return res.status(403).json({ error: "Forbidden" });
  const { clientId } = req.params;
  const [client, requirements, socialHandles, brandAssets] = await Promise.all([
    prisma.client.findUnique({
      where: { id: clientId },
      select: { id: true, agencyId: true, businessName: true, lifecycleStatus: true, brandKit: true },
    }),
    prisma.clientRequirement.findUnique({ where: { clientId } }),
    prisma.clientSocialHandle.findMany({ where: { clientId }, orderBy: { createdAt: "asc" } }),
    prisma.clientBrandAsset.findMany({ where: { clientId }, orderBy: { createdAt: "asc" } }),
  ]);
  if (!client) return res.status(404).json({ error: "Client not found" });
  const portalBranding = await buildPortalBranding(client.agencyId, {
    businessName: client.businessName,
    brandKit: client.brandKit,
  });
  const clientOut = {
    id: client.id,
    businessName: client.businessName,
    lifecycleStatus: client.lifecycleStatus,
  };
  return res.json({
    client: clientOut,
    requirements,
    socialHandles,
    brandAssets,
    role,
    portalBranding,
  });
});

/** GET /portal/clients/:clientId/requirements */
router.get("/clients/:clientId/requirements", async (req: any, res) => {
  if (!(await portalRole(req))) return res.status(403).json({ error: "Forbidden" });
  const reqDoc = await prisma.clientRequirement.findUnique({
    where: { clientId: req.params.clientId },
  });
  return res.json(reqDoc || null);
});

/** PUT /portal/clients/:clientId/requirements */
router.put("/clients/:clientId/requirements", async (req: any, res) => {
  const role = await portalRole(req);
  if (!role || !canEditRequirements(role)) return res.status(403).json({ error: "Forbidden" });
  const body = req.body ?? {};
  const data: Record<string, unknown> = {};
  if (body.requirementsText !== undefined) data.requirementsText = body.requirementsText ?? null;
  if (body.preferredChannels !== undefined) data.preferredChannels = Array.isArray(body.preferredChannels) ? body.preferredChannels : [];
  if (body.timeline !== undefined) data.timeline = body.timeline ?? null;
  if (body.additionalNotes !== undefined) data.additionalNotes = body.additionalNotes ?? null;
  const reqDoc = await prisma.clientRequirement.upsert({
    where: { clientId: req.params.clientId },
    create: { clientId: req.params.clientId, ...data },
    update: data,
  });
  return res.json(reqDoc);
});

/** GET /portal/clients/:clientId/social-handles */
router.get("/clients/:clientId/social-handles", async (req: any, res) => {
  if (!(await portalRole(req))) return res.status(403).json({ error: "Forbidden" });
  const list = await prisma.clientSocialHandle.findMany({
    where: { clientId: req.params.clientId },
    orderBy: { createdAt: "asc" },
  });
  return res.json(list);
});

/** POST /portal/clients/:clientId/social-handles */
router.post("/clients/:clientId/social-handles", async (req: any, res) => {
  const role = await portalRole(req);
  if (!role || !canEditSocialHandles(role)) return res.status(403).json({ error: "Forbidden" });
  const body = req.body ?? {};
  if (!body.platform || typeof body.platform !== "string") return res.status(400).json({ error: "Platform is required" });
  const item = await prisma.clientSocialHandle.create({
    data: {
      clientId: req.params.clientId,
      platform: body.platform.trim(),
      handle: body.handle?.trim() ?? null,
      profileUrl: body.profileUrl?.trim() ?? null,
      notes: body.notes?.trim() ?? null,
    },
  });
  return res.status(201).json(item);
});

/** PATCH /portal/clients/:clientId/social-handles/:id */
router.patch("/clients/:clientId/social-handles/:id", async (req: any, res) => {
  const role = await portalRole(req);
  if (!role || !canEditSocialHandles(role)) return res.status(403).json({ error: "Forbidden" });
  const update: Record<string, unknown> = {};
  if (req.body.platform !== undefined) update.platform = req.body.platform;
  if (req.body.handle !== undefined) update.handle = req.body.handle ?? null;
  if (req.body.profileUrl !== undefined) update.profileUrl = req.body.profileUrl ?? null;
  if (req.body.notes !== undefined) update.notes = req.body.notes ?? null;
  const r = await prisma.clientSocialHandle.updateMany({
    where: { id: req.params.id, clientId: req.params.clientId },
    data: update,
  });
  if (r.count === 0) return res.status(404).json({ error: "Not found" });
  const item = await prisma.clientSocialHandle.findUnique({ where: { id: req.params.id } });
  return res.json(item);
});

/** DELETE /portal/clients/:clientId/social-handles/:id */
router.delete("/clients/:clientId/social-handles/:id", async (req: any, res) => {
  const role = await portalRole(req);
  if (!role || !canEditSocialHandles(role)) return res.status(403).json({ error: "Forbidden" });
  await prisma.clientSocialHandle.deleteMany({
    where: { id: req.params.id, clientId: req.params.clientId },
  });
  return res.json({ ok: true });
});

/** GET /portal/clients/:clientId/brand-assets */
router.get("/clients/:clientId/brand-assets", async (req: any, res) => {
  if (!(await portalRole(req))) return res.status(403).json({ error: "Forbidden" });
  const list = await prisma.clientBrandAsset.findMany({
    where: { clientId: req.params.clientId },
    orderBy: { createdAt: "asc" },
  });
  return res.json(list);
});

/** POST /portal/clients/:clientId/brand-assets */
router.post("/clients/:clientId/brand-assets", async (req: any, res) => {
  const role = await portalRole(req);
  if (!role || !canEditBrandAssets(role)) return res.status(403).json({ error: "Forbidden" });
  const body = req.body ?? {};
  if (!body.type || typeof body.type !== "string") return res.status(400).json({ error: "Type is required" });
  const item = await prisma.clientBrandAsset.create({
    data: {
      clientId: req.params.clientId,
      type: body.type.trim(),
      name: body.name?.trim() ?? null,
      url: body.url?.trim() ?? null,
      fileKey: body.fileKey ?? null,
      notes: body.notes?.trim() ?? null,
      uploadedBy: req.user.sub,
    },
  });
  return res.status(201).json(item);
});

/** PATCH /portal/clients/:clientId/brand-assets/:id */
router.patch("/clients/:clientId/brand-assets/:id", async (req: any, res) => {
  const role = await portalRole(req);
  if (!role || !canEditBrandAssets(role)) return res.status(403).json({ error: "Forbidden" });
  const update: Record<string, unknown> = {};
  if (req.body.type !== undefined) update.type = req.body.type;
  if (req.body.name !== undefined) update.name = req.body.name ?? null;
  if (req.body.url !== undefined) update.url = req.body.url ?? null;
  if (req.body.fileKey !== undefined) update.fileKey = req.body.fileKey ?? null;
  if (req.body.notes !== undefined) update.notes = req.body.notes ?? null;
  const r = await prisma.clientBrandAsset.updateMany({
    where: { id: req.params.id, clientId: req.params.clientId },
    data: update,
  });
  if (r.count === 0) return res.status(404).json({ error: "Not found" });
  const item = await prisma.clientBrandAsset.findUnique({ where: { id: req.params.id } });
  return res.json(item);
});

/** DELETE /portal/clients/:clientId/brand-assets/:id */
router.delete("/clients/:clientId/brand-assets/:id", async (req: any, res) => {
  const role = await portalRole(req);
  if (!role || !canEditBrandAssets(role)) return res.status(403).json({ error: "Forbidden" });
  await prisma.clientBrandAsset.deleteMany({
    where: { id: req.params.id, clientId: req.params.clientId },
  });
  return res.json({ ok: true });
});

/** GET /portal/clients/:clientId/stakeholders */
router.get("/clients/:clientId/stakeholders", async (req: any, res) => {
  if (!(await portalRole(req))) return res.status(403).json({ error: "Forbidden" });
  const list = await prisma.clientStakeholder.findMany({
    where: { clientId: req.params.clientId },
    orderBy: { createdAt: "asc" },
  });
  const userIds = [...new Set(list.map((s) => s.userId))];
  let users: { id: string; email: string; name: string }[] = [];
  if (userIds.length > 0) {
    try {
      const uRes = await internalFetch(`${getAuthUrl()}/internal/users?ids=${userIds.join(",")}`);
      if (uRes.ok) users = await uRes.json();
    } catch (err) {
      console.warn("Failed to fetch user details for stakeholders:", err);
    }
  }
  const userMap = Object.fromEntries(users.map((u) => [u.id, u]));
  return res.json(list.map((s) => ({ id: s.id, userId: s.userId, email: userMap[s.userId]?.email, name: userMap[s.userId]?.name, role: s.role })));
});

/** POST /portal/clients/:clientId/stakeholders */
router.post("/clients/:clientId/stakeholders", async (req: any, res) => {
  const role = await portalRole(req);
  if (!role || !canManageStakeholders(role)) return res.status(403).json({ error: "Forbidden" });
  const body = req.body ?? {};
  if (!body.email || typeof body.email !== "string") return res.status(400).json({ error: "Email is required" });
  const r = body.role === "CLIENT_ADMIN" || body.role === "CLIENT_EDITOR" ? body.role : "CLIENT_VIEWER";
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);
  const invite = await prisma.clientInvite.create({
    data: {
      token,
      clientId: req.params.clientId,
      email: body.email.trim().toLowerCase(),
      role: r,
      expiresAt,
      createdBy: req.user.sub,
    },
  });
  const inviteLink = `${getBaseUrl()}/auth/accept-invite?token=${token}`;
  return res.status(201).json({
    invite: { id: invite.id, email: invite.email, role: invite.role, expiresAt: invite.expiresAt },
    inviteLink,
  });
});

/** DELETE /portal/clients/:clientId/stakeholders/:id */
router.delete("/clients/:clientId/stakeholders/:id", async (req: any, res) => {
  const role = await portalRole(req);
  if (!role || !canManageStakeholders(role)) return res.status(403).json({ error: "Forbidden" });
  const target = await prisma.clientStakeholder.findFirst({
    where: { id: req.params.id, clientId: req.params.clientId },
  });
  if (!target) return res.status(404).json({ error: "Not found" });
  if (target.userId === req.user.sub) return res.status(400).json({ error: "Cannot remove yourself" });
  await prisma.clientStakeholder.delete({ where: { id: req.params.id } });
  return res.json({ ok: true });
});

export { router as portalRoutes };
