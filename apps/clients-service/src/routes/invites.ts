import { Router } from "express";
import { prisma } from "../lib/db";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";
import { clientPortalEnabledForAgencyId } from "../lib/client-portal";

const router = Router();
function getAuthUrl(): string {
  return getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
}

/** GET /invites/:token - public, returns invite details */
router.get("/:token", async (req, res) => {
  const invite = await prisma.clientInvite.findUnique({
    where: { token: req.params.token },
    include: { client: { select: { businessName: true } } },
  });
  if (!invite || invite.usedAt || invite.expiresAt < new Date()) {
    return res.status(404).json({ error: "Invalid or expired invite" });
  }
  return res.json({
    email: invite.email,
    role: invite.role,
    clientName: invite.client.businessName,
    clientId: invite.clientId,
  });
});

/** POST /invites/:token/accept - body: { name, email, password }; creates/verifies user via Auth, then stakeholder + mark invite used */
router.post("/:token/accept", async (req, res) => {
  const { token } = req.params;
  const invite = await prisma.clientInvite.findUnique({
    where: { token },
    include: { client: true },
  });
  if (!invite || invite.usedAt || invite.expiresAt < new Date()) {
    return res.status(400).json({ error: "Invalid or expired invite" });
  }
  const { name, email, password } = req.body ?? {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: "Name, email, and password are required" });
  }
  if (email.toLowerCase() !== invite.email.toLowerCase()) {
    return res.status(400).json({ error: "Email must match the invited email" });
  }

  if (!(await clientPortalEnabledForAgencyId(invite.client.agencyId))) {
    return res.status(403).json({
      error:
        "Brand portal is not available for this partner. Contact your growth partner about plan options.",
      code: "CLIENT_PORTAL_DISABLED",
    });
  }

  const ensureRes = await internalFetch(`${getAuthUrl()}/internal/ensure-user`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim().toLowerCase(), name: String(name).trim(), password: String(password) }),
  });
  if (!ensureRes.ok) {
    const err = await ensureRes.json().catch(() => ({}));
    return res.status(ensureRes.status).json(err);
  }
  const { userId } = await ensureRes.json();

  const updated = await prisma.clientInvite.updateMany({
    where: { id: invite.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (updated.count === 0) {
    return res.status(400).json({ error: "Invite already used or expired" });
  }

  await prisma.clientStakeholder.upsert({
    where: { clientId_userId: { clientId: invite.clientId, userId } },
    create: {
      clientId: invite.clientId,
      userId,
      role: invite.role,
      inviteAcceptedAt: new Date(),
    },
    update: { role: invite.role, inviteAcceptedAt: new Date() },
  });

  return res.json({ success: true, redirectUrl: `/portal/${invite.clientId}` });
});

export { router as invitesRoutes };
