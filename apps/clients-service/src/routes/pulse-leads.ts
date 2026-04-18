import { svcLog} from "@sabuji/shared";
import { Router, type Request, type Response } from "express";
import crypto from "crypto";
import { prisma } from "../lib/db";
import { tryDeliverPulseLeadRegistrationEmail } from "../lib/pulse-lead-messaging";
import { requireAuth } from "../middleware/tenant";
import type { JwtPayload } from "@sabuji/types";

const router = Router();
router.use(requireAuth);

function isPlatformStaff(user: JwtPayload | undefined): boolean {
  return user?.isPlatformAdmin === true && (user.agencyId == null || user.agencyId === "");
}

function canViewLeads(user: JwtPayload | undefined): boolean {
  if (!user || !isPlatformStaff(user)) return false;
  if (user.agencyRole === "PLATFORM_ADMIN") return true;
  const p = user.permissions ?? [];
  return p.includes("leads.view") || p.includes("leads.manage");
}

function canManageLeads(user: JwtPayload | undefined): boolean {
  if (!user || !isPlatformStaff(user)) return false;
  if (user.agencyRole === "PLATFORM_ADMIN") return true;
  return (user.permissions ?? []).includes("leads.manage");
}

/** GET /pulse-leads */
router.get("/", async (req: Request & { user?: JwtPayload }, res: Response) => {
  if (!canViewLeads(req.user)) return res.status(403).json({ error: "Forbidden" });
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
  const skip = (page - 1) * limit;
  const status = typeof req.query.status === "string" ? req.query.status.trim() : "";
  const where = status ? { status } : {};

  try {
    const [items, total] = await Promise.all([
      prisma.pulseLead.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: limit,
        skip,
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          phoneConfirmed: true,
          businessName: true,
          websiteUrl: true,
          socialUrl: true,
          industry: true,
          country: true,
          businessType: true,
          status: true,
          agentName: true,
          sessionId: true,
          magicToken: true,
          magicLinkSentAt: true,
          emailVerifiedAt: true,
          registeredAt: true,
          adminNotes: true,
          reviewedBy: true,
          reviewedAt: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      prisma.pulseLead.count({ where }),
    ]);
    return res.json({ items, total, page, limit });
  } catch (err: unknown) {
    svcLog.error("pulse-leads GET error:", err instanceof Error ? err.message : err);
    return res.status(500).json({ error: "Failed to fetch leads" });
  }
});

/** PATCH /pulse-leads/:id */
router.patch("/:id", async (req: Request & { user?: JwtPayload }, res: Response) => {
  if (!canManageLeads(req.user)) return res.status(403).json({ error: "Forbidden" });
  const { id } = req.params;
  const body = req.body ?? {};
  const status = typeof body.status === "string" ? body.status.trim() : undefined;
  const adminNotes = typeof body.adminNotes === "string" ? body.adminNotes : undefined;
  const resendEmail = body.resendEmail === true;

  try {
    const row = await prisma.pulseLead.findUnique({ where: { id } });
    if (!row) return res.status(404).json({ error: "Not found" });

    if (resendEmail && row.status === "approved" && row.magicToken) {
      if (!row.emailVerifiedAt) {
        return res.status(422).json({ error: "Cannot resend: lead has not verified their email yet." });
      }
      const sent = await tryDeliverPulseLeadRegistrationEmail(row.id, true).catch((err: unknown) => {
        svcLog.error("[pulse-leads] resend email failed:", err instanceof Error ? err.message : err);
        return false;
      });
      if (!sent) {
        return res.status(502).json({ error: "Email delivery failed. Check Plunk API key and settings." });
      }
      const fresh = await prisma.pulseLead.findUnique({ where: { id } });
      return res.json({ ...fresh, emailResent: true });
    }

    const data: {
      status?: string;
      adminNotes?: string | null;
      reviewedBy?: string;
      reviewedAt?: Date;
      magicToken?: string | null;
      magicLinkSentAt?: Date | null;
    } = {};

    if (status) data.status = status;
    if (adminNotes !== undefined) data.adminNotes = adminNotes || null;

    if (status === "approved" || body.generateToken === true) {
      data.magicToken = crypto.randomBytes(32).toString("hex");
      data.reviewedBy = req.user?.sub ?? "system";
      data.reviewedAt = new Date();
    }
    if (status === "link_sent") {
      data.magicLinkSentAt = new Date();
    }

    const updated = await prisma.pulseLead.update({
      where: { id },
      data,
    });
    if (
      (status === "approved" || body.generateToken === true) &&
      updated.emailVerifiedAt &&
      updated.magicToken &&
      updated.status === "approved"
    ) {
      void tryDeliverPulseLeadRegistrationEmail(updated.id).catch((err: unknown) => {
        svcLog.error("[pulse-leads] registration email delivery failed:", err instanceof Error ? err.message : err);
      });
    } else if (status === "approved" && !updated.emailVerifiedAt) {
      svcLog.info(
        "[pulse-leads] lead %s approved but email not verified yet — registration email deferred",
        updated.id
      );
    }
    return res.json(updated);
  } catch (err: unknown) {
    svcLog.error("pulse-leads PATCH error:", err instanceof Error ? err.message : err);
    return res.status(500).json({ error: "Failed to update lead" });
  }
});

export { router as pulseLeadsRoutes };
