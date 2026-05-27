import { Router } from "express";
import crypto from "crypto";
import { prisma } from "../lib/db";
import { canAccessClient, canManageStakeholders } from "../lib/access";
import { internalFetch } from "../lib/internal-fetch";
import { publicAppOrigin, svcLog} from "@sabuji/shared";
import { getServiceUrl } from "../lib/env";
import { clientPortalEnabledForAgencyId } from "../lib/client-portal";

const router = Router({ mergeParams: true });
function getAuthUrl(): string {
  return getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
}
function getBaseUrl(): string {
  return publicAppOrigin();
}

/** GET /clients/:clientId/stakeholders - returns stakeholders (with user details from Auth) + pending invites */
router.get("/", async (req: any, res) => {
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  const { clientId } = req.params;
  const list = await prisma.clientStakeholder.findMany({
    where: { clientId },
    orderBy: { createdAt: "asc" },
    take: 100,
  });
  const invites = await prisma.clientInvite.findMany({
    where: { clientId, usedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    take: 100,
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
  const agencyRole = req.user.agencyRole;
  const hasAgencyManageRole =
    agencyRole != null
      ? ["AGENCY_SUPER_ADMIN", "AGENCY_ADMIN", "AGENCY_EDITOR"].includes(agencyRole)
      : (req.user.agencyId != null && req.user.agencyId !== "");
  if (!req.user.isPlatformAdmin && !canManageStakeholders(stakeholderRole) && !hasAgencyManageRole) {
    return res.status(403).json({ error: "Forbidden" });
  }
  const { clientId } = req.params;
  const clientRow = await prisma.client.findUnique({
    where: { id: clientId },
    select: { agencyId: true },
  });
  if (!clientRow) return res.status(404).json({ error: "Client not found" });
  if (!(await clientPortalEnabledForAgencyId(clientRow.agencyId))) {
    return res.status(403).json({
      error:
        "Client Portal is not enabled for your plan. Upgrade to Enterprise or add the Client Portal add-on to invite brand stakeholders.",
      code: "CLIENT_PORTAL_DISABLED",
    });
  }
  const body = req.body ?? {};
  const email = body.email;
  if (!email || typeof email !== "string") return res.status(400).json({ error: "Email is required" });
  const MAX_INVITES_PER_CLIENT = 50;
  const inviteCount = await prisma.clientInvite.count({ where: { clientId, usedAt: null, expiresAt: { gt: new Date() } } });
  const stakeholderCount = await prisma.clientStakeholder.count({ where: { clientId } });
  if (inviteCount + stakeholderCount >= MAX_INVITES_PER_CLIENT) {
    return res.status(400).json({ error: `Maximum ${MAX_INVITES_PER_CLIENT} stakeholders per client. Remove some before adding more.` });
  }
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
  const client = await prisma.client.findUnique({ where: { id: clientId }, select: { businessName: true } });
  void (async () => {
    const { sendActionEmail, fetchUserById } = await import("../lib/send-action-email");
    const inviter = await fetchUserById(req.user.sub);
    await sendActionEmail({
      slug: "team_member_invited",
      to: invite.email,
      variables: {
        inviteeName: invite.email.split("@")[0],
        inviterName: inviter?.name || "A team member",
        teamName: client?.businessName ?? "Brand portal",
        role: invite.role.replace(/_/g, " "),
        acceptUrl: inviteLink,
      },
    });
  })().catch(() => {});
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
  const agencyRole = req.user.agencyRole;
  const hasAgencyManageRole =
    agencyRole != null
      ? ["AGENCY_SUPER_ADMIN", "AGENCY_ADMIN", "AGENCY_EDITOR"].includes(agencyRole)
      : (req.user.agencyId != null && req.user.agencyId !== "");
  if (!req.user.isPlatformAdmin && !canManageStakeholders(role) && !hasAgencyManageRole) {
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
