import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, canApproveContent, getStakeholderRole, canEditAsAgency } from "../lib/access";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";

const router = Router({ mergeParams: true });

async function ensureAccess(req: any, res: any, next: () => void) {
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

/** GET /clients/:clientId/approvals - list approval requests for client */
router.get("/", ensureAccess, async (req: any, res) => {
  const { clientId } = req.params;
  const list = await prisma.approvalRequest.findMany({
    where: { clientId },
    orderBy: { createdAt: "desc" },
  });
  return res.json(list);
});

/** POST /clients/:clientId/approvals - create approval request (agency only) */
router.post("/", ensureAccess, async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can create approval requests" });
  const { clientId } = req.params;
  const { contentId, campaignId, type, expiresAt } = req.body ?? {};
  const typeVal = type ?? "content_publish";
  if (!contentId && !campaignId) return res.status(400).json({ error: "contentId or campaignId required" });
  const userId = req.user?.sub ?? req.user?.user?.id ?? "";
  const created = await prisma.approvalRequest.create({
    data: {
      clientId,
      contentId: contentId ?? null,
      campaignId: campaignId ?? null,
      type: typeVal,
      status: "pending",
      requestedBy: userId,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
    },
  });
  return res.status(201).json(created);
});

/** PATCH /clients/:clientId/approvals/:id - approve or reject */
router.patch("/:id", ensureAccess, async (req: any, res) => {
  const { clientId, id } = req.params;
  const { status, comments } = req.body ?? {};
  if (!["approved", "rejected"].includes(status)) return res.status(400).json({ error: "status must be approved or rejected" });
  const role = getStakeholderRole(req.user, clientId);
  if (!canApproveContent(role) && !req.user?.isPlatformAdmin) return res.status(403).json({ error: "Only CLIENT_ADMIN can approve" });
  const existing = await prisma.approvalRequest.findFirst({
    where: { id, clientId },
  });
  if (!existing) return res.status(404).json({ error: "Approval request not found" });
  if (existing.status !== "pending") return res.status(400).json({ error: "Request already reviewed" });
  const reviewerId = req.user?.sub ?? req.user?.user?.id ?? "";
  const updated = await prisma.approvalRequest.update({
    where: { id },
    data: {
      status,
      reviewedBy: reviewerId,
      reviewedAt: new Date(),
      comments: comments ?? null,
    },
  });
  if (status === "approved" && existing.contentId && existing.type === "content_publish") {
    const socialUrl = getServiceUrl("SOCIAL_SERVICE_URL", "http://localhost:4004");
    internalFetch(`${socialUrl}/internal/release-publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentId: existing.contentId }),
    }).catch((e) => console.error("Release publish failed:", e?.message));
  }
  return res.json(updated);
});

export { router as approvalsRoutes };
