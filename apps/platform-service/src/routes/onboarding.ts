import { Router } from "express";
import crypto from "crypto";
import { requireAuth } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { internalFetch } from "../lib/internal-fetch";
import { publicAppOrigin, svcLog} from "@sabuji/shared";
import { getServiceUrl } from "../lib/env";

const router = Router();
const publicRouter = Router();

function canManage(user: { isPlatformAdmin?: boolean; agencyRole?: string }): boolean {
  if (user.isPlatformAdmin) return true;
  return ["AGENCY_SUPER_ADMIN", "AGENCY_ADMIN", "AGENCY_OWNER"].includes(user.agencyRole ?? "");
}

function getBaseUrl(): string {
  return publicAppOrigin();
}

// ─── Authenticated routes (link management) ─────────────────────────────

router.use(requireAuth);

/** POST /onboarding/links — create an onboarding link */
router.post("/links", async (req: any, res) => {
  if (!canManage(req.user)) return res.status(403).json({ error: "Insufficient permissions" });

  const body = req.body ?? {};
  const { label, maxUses, expiresInDays, metadata, agencyName, email, plan, partnerType } = body;

  // Platform admins have no agencyId — allow them to target any agency via body.agencyId
  let agencyId: string | null = req.user.agencyId ?? null;
  if (!agencyId && req.user.isPlatformAdmin && body.agencyId) {
    agencyId = String(body.agencyId).trim();
  }
  if (!agencyId) {
    return res.status(400).json({
      error: "Agency context required. Platform admins must include agencyId in the request body.",
    });
  }
  const token = crypto.randomBytes(24).toString("hex");

  let expiresAt: Date | null = null;
  if (expiresInDays && Number(expiresInDays) > 0) {
    expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + Number(expiresInDays));
  }

  const metaBase =
    metadata && typeof metadata === "object" && !Array.isArray(metadata)
      ? { ...(metadata as Record<string, unknown>) }
      : {};
  if (agencyName) metaBase.agencyName = String(agencyName).trim();
  if (email) metaBase.email = String(email).trim().toLowerCase();
  if (partnerType && String(partnerType).trim()) {
    metaBase.intendedPartnerType = String(partnerType).trim().toUpperCase();
  }
  const resolvedLabel =
    typeof label === "string" && label.trim()
      ? String(label).slice(0, 255)
      : agencyName
        ? String(agencyName).slice(0, 255)
        : null;

  const intendedPlan =
    plan && String(plan).trim() ? String(plan).trim().toLowerCase() : null;

  const link = await prisma.onboardingLink.create({
    data: {
      token,
      agencyId,
      createdBy: req.user.sub,
      label: resolvedLabel,
      defaultPlan: intendedPlan,
      maxUses: Math.max(0, Number(maxUses) || 0),
      expiresAt,
      metadata: Object.keys(metaBase).length ? (metaBase as object) : undefined,
    },
  });

  return res.status(201).json({ ...link, url: `${getBaseUrl()}/onboard/${link.token}` });
});

/** GET /onboarding/links — list links for agency (platform admins see all) */
router.get("/links", async (req: any, res) => {
  if (!canManage(req.user)) return res.status(403).json({ error: "Insufficient permissions" });
  const { agencyId, isPlatformAdmin } = req.user;

  const where = isPlatformAdmin ? {} : agencyId ? { agencyId } : undefined;
  if (!where) return res.status(403).json({ error: "Agency context required" });

  const links = await prisma.onboardingLink.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const baseUrl = getBaseUrl();
  return res.json(links.map((l) => ({ ...l, url: `${baseUrl}/onboard/${l.token}` })));
});

/** DELETE /onboarding/links/:linkId — deactivate a link */
router.delete("/links/:linkId", async (req: any, res) => {
  if (!canManage(req.user)) return res.status(403).json({ error: "Insufficient permissions" });

  const link = await prisma.onboardingLink.findUnique({ where: { id: req.params.linkId } });
  if (!link) return res.status(404).json({ error: "Link not found" });
  const isPlatformAdmin = !req.user.agencyId && req.user.agencyRole === "PLATFORM_ADMIN";
  if (!isPlatformAdmin && link.agencyId !== req.user.agencyId) {
    return res.status(404).json({ error: "Link not found" });
  }

  await prisma.onboardingLink.update({ where: { id: link.id }, data: { isActive: false } });
  return res.json({ success: true });
});

// ─── Public routes (no auth required) ───────────────────────────────────

/** GET /onboarding/verify/:token — validates an onboarding token */
publicRouter.get("/verify/:token", async (req, res) => {
  const link = await prisma.onboardingLink.findUnique({
    where: { token: req.params.token },
    include: { agency: { select: { id: true, name: true, slug: true, logoUrl: true, whiteLabelConfig: true } } },
  });

  if (!link || !link.isActive) {
    return res.status(404).json({ error: "Invalid onboarding link" });
  }
  if (link.expiresAt && link.expiresAt < new Date()) {
    return res.status(410).json({ error: "This onboarding link has expired" });
  }
  if (link.maxUses > 0 && link.useCount >= link.maxUses) {
    return res.status(410).json({ error: "This onboarding link has reached its usage limit" });
  }

  return res.json({
    valid: true,
    agencyId: link.agencyId,
    agencyName: link.agency.name,
    agencyLogo: link.agency.logoUrl,
    whiteLabel: link.agency.whiteLabelConfig,
    label: link.label,
  });
});

/** POST /onboarding/complete/:token — creates user + client from onboarding form */
publicRouter.post("/complete/:token", async (req, res) => {
  const link = await prisma.onboardingLink.findUnique({ where: { token: req.params.token } });
  if (!link || !link.isActive) {
    return res.status(404).json({ error: "Invalid onboarding link" });
  }
  if (link.expiresAt && link.expiresAt < new Date()) {
    return res.status(410).json({ error: "This onboarding link has expired" });
  }
  if (link.maxUses > 0 && link.useCount >= link.maxUses) {
    return res.status(410).json({ error: "This onboarding link has reached its usage limit" });
  }

  const { name, email, password, businessName, industry, websiteUrl, businessDescription } = req.body ?? {};
  if (!name || !email || !password || !businessName || !industry) {
    return res.status(400).json({ error: "name, email, password, businessName, and industry are required" });
  }

  const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
  const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");

  let userId: string;
  try {
    const userRes = await internalFetch(`${authUrl}/internal/ensure-user`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: String(email).trim().toLowerCase(),
        name: String(name).trim(),
        password: String(password),
        agencyId: link.agencyId,
        agencyRole: "AGENCY_VIEWER",
      }),
    });
    if (!userRes.ok) {
      const errBody = await userRes.json().catch(() => ({}));
      return res.status(userRes.status).json({ error: (errBody as any).error ?? "Failed to create user account" });
    }
    const userData = await userRes.json();
    userId = (userData as any).id ?? (userData as any).userId;
    if (!userId) return res.status(500).json({ error: "User creation returned no ID" });
  } catch (e) {
    svcLog.error("Onboarding user creation failed:", e);
    return res.status(503).json({ error: "Auth service unavailable" });
  }

  let clientId: string | null = null;
  try {
    const clientRes = await internalFetch(`${clientsUrl}/internal/create-onboarding-client`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        agencyId: link.agencyId,
        createdById: userId,
        businessName: String(businessName).trim(),
        industry: String(industry).trim(),
        businessDescription: businessDescription ? String(businessDescription).trim() : "",
        websiteUrl: websiteUrl ? String(websiteUrl).trim() : null,
        contactEmail: String(email).trim().toLowerCase(),
        contactName: String(name).trim(),
      }),
    });
    if (clientRes.ok) {
      const clientData = await clientRes.json();
      clientId = (clientData as any).id ?? null;
    } else {
      svcLog.warn("Onboarding client creation failed:", await clientRes.text().catch(() => ""));
    }
  } catch (e) {
    svcLog.warn("Clients service unavailable for onboarding:", e);
  }

  await prisma.onboardingLink.update({
    where: { id: link.id },
    data: { useCount: { increment: 1 } },
  });

  // Track referral if agency has a referrer
  const agency = await prisma.agency.findUnique({ where: { id: link.agencyId }, select: { referredBy: true } });
  if (agency?.referredBy) {
    await prisma.referral.create({
      data: {
        referrerAgencyId: agency.referredBy,
        referredClientId: clientId,
        referralCode: link.token,
        source: "onboarding_link",
        status: "converted",
        convertedAt: new Date(),
      },
    }).catch((e: unknown) => svcLog.warn("Referral tracking failed:", e));
  }

  return res.status(201).json({
    success: true,
    userId,
    clientId,
    agencyId: link.agencyId,
    message: clientId
      ? "Account and client profile created. Pulse scan will run automatically."
      : "Account created. Client profile creation requires manual setup.",
  });
});

export { router as onboardingRoutes, publicRouter as onboardingPublicRoutes };
