import { Router } from "express";
import crypto from "crypto";
import { prisma } from "../lib/db";
import { canAccessClient, canManageStakeholders } from "../lib/access";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";

const router = Router({ mergeParams: true });
function getAuthUrl(): string {
  return getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
}
function getBaseUrl(): string {
  return getServiceUrl("BASE_URL", "http://localhost:3000");
}

/** GET /clients/:clientId/stakeholders - returns stakeholders (with user details from Auth) + pending invites */
router.get("/", async (req: any, res) => {
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  const { clientId } = req.params;
  const list = await prisma.clientStakeholder.findMany({
    where: { clientId },
    orderBy: { createdAt: "asc" },
  });
  const invites = await prisma.clientInvite.findMany({
    where: { clientId, usedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  const userIds = [...new Set(list.map((s) => s.userId))];
  let users: { id: string; email: string; name: string }[] = [];
  if (userIds.length > 0) {
    try {
      const uRes = await internalFetch(`${getAuthUrl()}/internal/users?ids=${userIds.join(",")}`);
      if (uRes.ok) users = await uRes.json();
    } catch (_) {}
  }
  const userMap = Object.fromEntries(users.map((u) => [u.id, u]));
  const stakeholders = list.map((s) => ({
    id: s.id,
    userId: s.userId,
    email: userMap[s.userId]?.email ?? null,
    name: userMap[s.userId]?.name ?? null,
    role: s.role,
  }));
  return res.json({
    stakeholders,
    invites: invites.map((i) => ({ id: i.id, email: i.email, role: i.role, expiresAt: i.expiresAt })),
  });
});

/** POST /clients/:clientId/stakeholders - create client invite */
router.post("/", async (req: any, res) => {
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  const stakeholderRole = req.user.stakeholderClients?.find((s: any) => s.clientId === req.params.clientId)?.role;
  if (!canManageStakeholders(stakeholderRole) && !["AGENCY_SUPER_ADMIN", "AGENCY_ADMIN", "AGENCY_EDITOR"].includes(req.user.agencyRole)) {
    return res.status(403).json({ error: "Forbidden" });
  }
  const { clientId } = req.params;
  const body = req.body ?? {};
  const email = body.email;
  if (!email || typeof email !== "string") return res.status(400).json({ error: "Email is required" });
  const r = body.role === "CLIENT_ADMIN" || body.role === "CLIENT_EDITOR" ? body.role : "CLIENT_VIEWER";
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);
  const invite = await prisma.clientInvite.create({
    data: {
      token,
      clientId,
      email: email.trim().toLowerCase(),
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

/** DELETE /clients/:clientId/stakeholders/:id */
router.delete("/:id", async (req: any, res) => {
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  const role = req.user.stakeholderClients?.find((s: any) => s.clientId === req.params.clientId)?.role;
  if (!canManageStakeholders(role) && !["AGENCY_SUPER_ADMIN", "AGENCY_ADMIN", "AGENCY_EDITOR"].includes(req.user.agencyRole)) {
    return res.status(403).json({ error: "Forbidden" });
  }
  const target = await prisma.clientStakeholder.findFirst({
    where: { id: req.params.id, clientId: req.params.clientId },
  });
  if (!target) return res.status(404).json({ error: "Not found" });
  if (target.userId === req.user.sub) return res.status(400).json({ error: "Cannot remove yourself" });
  await prisma.clientStakeholder.delete({ where: { id: req.params.id } });
  return res.json({ ok: true });
});

export { router as stakeholdersRoutes };
