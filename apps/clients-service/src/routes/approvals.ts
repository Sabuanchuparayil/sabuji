import { svcLog} from "@sabuji/shared";
import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, canApproveContent, getStakeholderRole, canEditAsAgency } from "../lib/access";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";
import { dispatchWebhook } from "../lib/webhook-dispatcher";
import { sendApprovalRequestEmail, sendApprovalDecisionEmail } from "../lib/email";

const router = Router({ mergeParams: true });

async function ensureAccess(req: any, res: any, next: () => void) {
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

/** GET /clients/:clientId/approvals - list approval requests for client */
router.get("/", ensureAccess, async (req: any, res) => {
  const { clientId } = req.params;
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 50));
  const skip = (page - 1) * limit;
  const [list, total] = await Promise.all([
    prisma.approvalRequest.findMany({
      where: { clientId },
      orderBy: { createdAt: "desc" },
      take: limit,
      skip,
    }),
    prisma.approvalRequest.count({ where: { clientId } }),
  ]);
  return res.json({ items: list, total, page, limit });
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

  // Fire-and-forget: email stakeholders who can approve
  (async () => {
    try {
      const client = await prisma.client.findUnique({ where: { id: clientId }, select: { businessName: true } });
      if (!client) return;
      const approvers = await prisma.clientStakeholder.findMany({
        where: { clientId, role: { in: ["CLIENT_ADMIN", "CLIENT_EDITOR"] } },
        select: { userId: true },
        take: 100,
      });
      if (approvers.length === 0) return;
      const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
      const ids = approvers.map((a) => a.userId).join(",");
      const r = await internalFetch(`${authUrl}/internal/users?ids=${encodeURIComponent(ids)}`);
      const emails: string[] = [];
      if (r.ok) {
        const users: { email?: string }[] = await r.json();
        for (const u of users) {
          if (u.email) emails.push(u.email);
        }
      }
      if (emails.length > 0) {
        await sendApprovalRequestEmail(emails, client.businessName, typeVal);
      }
    } catch { /* email best-effort */ }
  })();

  return res.status(201).json(created);
});

/** PATCH /clients/:clientId/approvals/:id - approve or reject */
router.patch("/:id", ensureAccess, async (req: any, res) => {
  const { clientId, id } = req.params;
  const { status, comments } = req.body ?? {};
  if (!["approved", "rejected"].includes(status)) return res.status(400).json({ error: "status must be approved or rejected" });
  const role = getStakeholderRole(req.user, clientId);
  const stakeholderOk = canApproveContent(role);
  let agencyOk = false;
  if (!stakeholderOk && req.user?.agencyId && canEditAsAgency(req.user)) {
    const owns = await prisma.client.findFirst({
      where: { id: clientId, agencyId: req.user.agencyId },
      select: { id: true },
    });
    agencyOk = !!owns;
  }
  if (!stakeholderOk && !agencyOk && !req.user?.isPlatformAdmin) {
    return res.status(403).json({
      error: "Only a brand admin or an agency editor for this brand can approve or reject.",
    });
  }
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
  const socialUrl = getServiceUrl("SOCIAL_SERVICE_URL", "http://localhost:4004");

  const recordFollowUpError = async (msg: string) => {
    try {
      const current = await prisma.approvalRequest.findUnique({
        where: { id },
        select: { comments: true },
      });
      const existingComments = current?.comments ?? comments ?? null;
      await prisma.approvalRequest.update({
        where: { id },
        data: { comments: [existingComments, msg].filter(Boolean).join(" | ") },
      });
    } catch (dbErr) {
      svcLog.error("Failed to record follow-up error on approval:", dbErr);
    }
  };

  // Fire-and-forget: email the requester about the decision
  (async () => {
    try {
      const cl = await prisma.client.findUnique({ where: { id: clientId }, select: { businessName: true } });
      if (!cl) return;
      const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
      const r = await internalFetch(`${authUrl}/internal/users?ids=${encodeURIComponent(existing.requestedBy)}`);
      if (!r.ok) return;
      const users: { email?: string }[] = await r.json();
      const requesterEmail = users[0]?.email;
      if (requesterEmail) {
        await sendApprovalDecisionEmail([requesterEmail], cl.businessName, status, existing.type);
      }
    } catch { /* email best-effort */ }
  })();

  dispatchWebhook(clientId, "approval.status_changed", {
    approvalId: id, status, contentId: existing.contentId, campaignId: existing.campaignId, reviewedBy: reviewerId,
  }).catch(() => {});

  if (status === "approved") {
    if (existing.contentId && existing.type === "content_publish") {
      try {
        const publishRes = await internalFetch(`${socialUrl}/internal/release-publish`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contentId: existing.contentId }),
        });
        if (!publishRes.ok) {
          const errBody = await publishRes.json().catch(() => ({}));
          svcLog.error("Release publish failed", { status: publishRes.status, errBody });
          await recordFollowUpError(`Approved but publish queue failed (${publishRes.status}): ${(errBody as { error?: string }).error ?? "Unknown error"}`);
        }
      } catch (e) {
        svcLog.error("Release publish call failed:", e instanceof Error ? e.message : e);
        await recordFollowUpError(`Approved but publish call failed: ${e instanceof Error ? e.message : "Network error"}`);
      }
    } else if (existing.campaignId && existing.type === "campaign_launch") {
      try {
        const launchRes = await internalFetch(`${socialUrl}/internal/ads/campaigns/${existing.campaignId}/launch`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-idempotency-key": `campaign-launch:${id}`,
          },
        });
        if (!launchRes.ok) {
          const errBody = await launchRes.json().catch(() => ({}));
          svcLog.error("Campaign launch failed", { status: launchRes.status, errBody });
          await recordFollowUpError(`Approved but launch failed (${launchRes.status}): ${(errBody as { error?: string }).error ?? "Unknown error"}`);
        }
      } catch (e) {
        svcLog.error("Campaign launch call failed:", e instanceof Error ? e.message : e);
        await recordFollowUpError(`Approved but launch call failed: ${e instanceof Error ? e.message : "Network error"}`);
      }
    }
  } else if (status === "rejected") {
    if (existing.campaignId && existing.type === "campaign_launch") {
      try {
        const revertRes = await internalFetch(`${socialUrl}/internal/ads/campaigns/${existing.campaignId}/revert-review`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ comments }),
        });
        if (!revertRes.ok) {
          const errBody = await revertRes.json().catch(() => ({}));
          svcLog.error("Campaign revert failed", { status: revertRes.status, errBody });
          await recordFollowUpError(`Rejected but revert failed (${revertRes.status}): ${(errBody as { error?: string }).error ?? "Unknown error"}`);
        }
      } catch (e) {
        svcLog.error("Campaign revert call failed:", e instanceof Error ? e.message : e);
        await recordFollowUpError(`Rejected but revert failed: ${e instanceof Error ? e.message : "Network error"}`);
      }
    }
  }
  return res.json(updated);
});

export { router as approvalsRoutes };
