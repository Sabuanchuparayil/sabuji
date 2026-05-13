import { Router } from "express";
import crypto from "crypto";
import { requireAuth } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { getStakeholderRole, canEditRequirements, canEditSocialHandles, canEditBrandAssets, canManageStakeholders } from "../lib/access";
import { internalFetch } from "../lib/internal-fetch";
import { publicAppOrigin, svcLog} from "@sabuji/shared";
import { getServiceUrl } from "../lib/env";
import { clientPortalEnabledForAgencyId } from "../lib/client-portal";
import { parseBrandAssetStatusFilter } from "./brand-assets";

const router = Router({ mergeParams: true });
function getAuthUrl(): string {
  return getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
}
function getBaseUrl(): string {
  return publicAppOrigin();
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CUID_RE = /^c[a-z0-9]{24,}$/i;
function isValidId(id: string): boolean {
  return UUID_RE.test(id) || CUID_RE.test(id);
}

function sanitizeStr(val: unknown, maxLen = 2000): string | null {
  if (val == null) return null;
  const s = String(val).trim();
  return s.length > 0 ? s.slice(0, maxLen) : null;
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
    svcLog.error("client portal gate:", e);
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
  const { clientId } = req.params;
  if (!isValidId(clientId)) return res.status(400).json({ error: "Invalid clientId" });
  const role = await portalRole(req);
  if (!role) return res.status(403).json({ error: "Forbidden" });
  const [client, requirements, socialHandles, brandAssets] = await Promise.all([
    prisma.client.findUnique({
      where: { id: clientId },
      select: { id: true, agencyId: true, businessName: true, lifecycleStatus: true, brandKit: true },
    }),
    prisma.clientRequirement.findUnique({ where: { clientId } }),
    prisma.clientSocialHandle.findMany({ where: { clientId }, orderBy: { createdAt: "asc" } }),
    prisma.clientBrandAsset.findMany({ where: { clientId, status: "approved" }, orderBy: { createdAt: "asc" } }),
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
  if (!isValidId(req.params.clientId)) return res.status(400).json({ error: "Invalid clientId" });
  if (!(await portalRole(req))) return res.status(403).json({ error: "Forbidden" });
  const reqDoc = await prisma.clientRequirement.findUnique({
    where: { clientId: req.params.clientId },
  });
  return res.json(reqDoc || null);
});

/** PUT /portal/clients/:clientId/requirements */
router.put("/clients/:clientId/requirements", async (req: any, res) => {
  if (!isValidId(req.params.clientId)) return res.status(400).json({ error: "Invalid clientId" });
  const role = await portalRole(req);
  if (!role || !canEditRequirements(role)) return res.status(403).json({ error: "Forbidden" });
  const body = req.body ?? {};
  const data: Record<string, unknown> = {};
  if (body.requirementsText !== undefined) data.requirementsText = sanitizeStr(body.requirementsText, 10000);
  if (body.preferredChannels !== undefined) data.preferredChannels = Array.isArray(body.preferredChannels) ? body.preferredChannels.map((c: unknown) => String(c).trim()).filter(Boolean).slice(0, 50) : [];
  if (body.timeline !== undefined) data.timeline = sanitizeStr(body.timeline, 500);
  if (body.additionalNotes !== undefined) data.additionalNotes = sanitizeStr(body.additionalNotes, 10000);
  const reqDoc = await prisma.clientRequirement.upsert({
    where: { clientId: req.params.clientId },
    create: { clientId: req.params.clientId, ...data },
    update: data,
  });
  return res.json(reqDoc);
});

/** GET /portal/clients/:clientId/social-handles */
router.get("/clients/:clientId/social-handles", async (req: any, res) => {
  if (!isValidId(req.params.clientId)) return res.status(400).json({ error: "Invalid clientId" });
  if (!(await portalRole(req))) return res.status(403).json({ error: "Forbidden" });
  const list = await prisma.clientSocialHandle.findMany({
    where: { clientId: req.params.clientId },
    orderBy: { createdAt: "asc" },
  });
  return res.json(list);
});

/** POST /portal/clients/:clientId/social-handles */
router.post("/clients/:clientId/social-handles", async (req: any, res) => {
  if (!isValidId(req.params.clientId)) return res.status(400).json({ error: "Invalid clientId" });
  const role = await portalRole(req);
  if (!role || !canEditSocialHandles(role)) return res.status(403).json({ error: "Forbidden" });
  const body = req.body ?? {};
  if (!body.platform || typeof body.platform !== "string") return res.status(400).json({ error: "Platform is required" });
  const platform = body.platform.trim();
  if (platform.length > 100) return res.status(400).json({ error: "Platform name too long" });
  const item = await prisma.clientSocialHandle.create({
    data: {
      clientId: req.params.clientId,
      platform,
      handle: sanitizeStr(body.handle, 500),
      profileUrl: sanitizeStr(body.profileUrl, 2000),
      notes: sanitizeStr(body.notes, 5000),
    },
  });
  return res.status(201).json(item);
});

/** PATCH /portal/clients/:clientId/social-handles/:id */
router.patch("/clients/:clientId/social-handles/:id", async (req: any, res) => {
  if (!isValidId(req.params.clientId) || !isValidId(req.params.id)) return res.status(400).json({ error: "Invalid id" });
  const role = await portalRole(req);
  if (!role || !canEditSocialHandles(role)) return res.status(403).json({ error: "Forbidden" });
  const update: Record<string, unknown> = {};
  if (req.body.platform !== undefined) {
    if (typeof req.body.platform !== "string" || !req.body.platform.trim()) return res.status(400).json({ error: "Platform is required" });
    const platform = req.body.platform.trim();
    if (platform.length > 100) return res.status(400).json({ error: "Platform name too long" });
    update.platform = platform;
  }
  if (req.body.handle !== undefined) update.handle = sanitizeStr(req.body.handle, 500);
  if (req.body.profileUrl !== undefined) update.profileUrl = sanitizeStr(req.body.profileUrl, 2000);
  if (req.body.notes !== undefined) update.notes = sanitizeStr(req.body.notes, 5000);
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
  if (!isValidId(req.params.clientId) || !isValidId(req.params.id)) return res.status(400).json({ error: "Invalid id" });
  const role = await portalRole(req);
  if (!role || !canEditSocialHandles(role)) return res.status(403).json({ error: "Forbidden" });
  await prisma.clientSocialHandle.deleteMany({
    where: { id: req.params.id, clientId: req.params.clientId },
  });
  return res.json({ ok: true });
});

/** GET /portal/clients/:clientId/brand-assets */
router.get("/clients/:clientId/brand-assets", async (req: any, res) => {
  if (!isValidId(req.params.clientId)) return res.status(400).json({ error: "Invalid clientId" });
  if (!(await portalRole(req))) return res.status(403).json({ error: "Forbidden" });
  const statusMode = parseBrandAssetStatusFilter(req.query.status);
  const where: { clientId: string; status?: string } = { clientId: req.params.clientId };
  if (statusMode !== "all") where.status = statusMode;
  const list = await prisma.clientBrandAsset.findMany({
    where,
    orderBy: { createdAt: "asc" },
  });
  return res.json(list);
});

/** POST /portal/clients/:clientId/brand-assets */
router.post("/clients/:clientId/brand-assets", async (req: any, res) => {
  if (!isValidId(req.params.clientId)) return res.status(400).json({ error: "Invalid clientId" });
  const role = await portalRole(req);
  if (!role || !canEditBrandAssets(role)) return res.status(403).json({ error: "Forbidden" });
  const body = req.body ?? {};
  if (!body.type || typeof body.type !== "string") return res.status(400).json({ error: "Type is required" });
  const assetType = body.type.trim();
  if (assetType.length > 100) return res.status(400).json({ error: "Type too long" });
  const item = await prisma.clientBrandAsset.create({
    data: {
      clientId: req.params.clientId,
      type: assetType,
      name: sanitizeStr(body.name, 500),
      url: sanitizeStr(body.url, 2000),
      fileKey: sanitizeStr(body.fileKey, 500),
      notes: sanitizeStr(body.notes, 5000),
      uploadedBy: req.user.sub,
      status: "approved",
      isDefaultCreative: Boolean(body.isDefaultCreative),
    },
  });
  return res.status(201).json(item);
});

/** PATCH /portal/clients/:clientId/brand-assets/:id */
router.patch("/clients/:clientId/brand-assets/:id", async (req: any, res) => {
  if (!isValidId(req.params.clientId) || !isValidId(req.params.id)) return res.status(400).json({ error: "Invalid id" });
  const role = await portalRole(req);
  if (!role || !canEditBrandAssets(role)) return res.status(403).json({ error: "Forbidden" });
  const update: Record<string, unknown> = {};
  if (req.body.type !== undefined) {
    if (typeof req.body.type !== "string" || !req.body.type.trim()) return res.status(400).json({ error: "Type is required" });
    const assetType = req.body.type.trim();
    if (assetType.length > 100) return res.status(400).json({ error: "Type too long" });
    update.type = assetType;
  }
  if (req.body.name !== undefined) update.name = sanitizeStr(req.body.name, 500);
  if (req.body.url !== undefined) update.url = sanitizeStr(req.body.url, 2000);
  if (req.body.fileKey !== undefined) update.fileKey = sanitizeStr(req.body.fileKey, 500);
  if (req.body.notes !== undefined) update.notes = sanitizeStr(req.body.notes, 5000);
  const STATUSES = ["approved", "pending_review", "rejected"] as const;
  if (req.body.status !== undefined) {
    const st = typeof req.body.status === "string" ? req.body.status.trim() : "";
    if (!(STATUSES as readonly string[]).includes(st)) return res.status(400).json({ error: "Invalid status" });
    update.status = st;
  }
  if (req.body.isDefaultCreative !== undefined) update.isDefaultCreative = Boolean(req.body.isDefaultCreative);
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
  if (!isValidId(req.params.clientId) || !isValidId(req.params.id)) return res.status(400).json({ error: "Invalid id" });
  const role = await portalRole(req);
  if (!role || !canEditBrandAssets(role)) return res.status(403).json({ error: "Forbidden" });
  await prisma.clientBrandAsset.deleteMany({
    where: { id: req.params.id, clientId: req.params.clientId },
  });
  return res.json({ ok: true });
});

/** GET /portal/clients/:clientId/stakeholders */
router.get("/clients/:clientId/stakeholders", async (req: any, res) => {
  if (!isValidId(req.params.clientId)) return res.status(400).json({ error: "Invalid clientId" });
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
      svcLog.warn("Failed to fetch user details for stakeholders:", err);
    }
  }
  const userMap = Object.fromEntries(users.map((u) => [u.id, u]));
  return res.json(list.map((s) => ({ id: s.id, userId: s.userId, email: userMap[s.userId]?.email, name: userMap[s.userId]?.name, role: s.role })));
});

/** POST /portal/clients/:clientId/stakeholders */
router.post("/clients/:clientId/stakeholders", async (req: any, res) => {
  if (!isValidId(req.params.clientId)) return res.status(400).json({ error: "Invalid clientId" });
  const role = await portalRole(req);
  if (!role || !canManageStakeholders(role)) return res.status(403).json({ error: "Forbidden" });
  const body = req.body ?? {};
  if (!body.email || typeof body.email !== "string") return res.status(400).json({ error: "Email is required" });
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(body.email.trim())) return res.status(400).json({ error: "Invalid email format" });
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
  if (!isValidId(req.params.clientId) || !isValidId(req.params.id)) return res.status(400).json({ error: "Invalid id" });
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
