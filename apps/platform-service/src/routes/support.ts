import { svcLog} from "@sabuji/shared";
import { Router, Request, Response } from "express";
import { requireAuth } from "../middleware/tenant";
import { prisma } from "../lib/db";
import type { JwtPayload } from "@sabuji/types";

const router = Router();
router.use(requireAuth);

type AuthReq = Request & { user?: JwtPayload };

/**
 * Visibility rules:
 * - Platform admin sees ALL tickets with targetType="platform_admin"
 * - Agency admin sees tickets in their agency (targetType="agency_admin")
 * - Regular user sees only their own tickets
 */
function ticketWhereClause(user: JwtPayload) {
  if (user.isPlatformAdmin) {
    return { targetType: "platform_admin" };
  }
  const isAgencyAdmin =
    user.agencyRole === "AGENCY_SUPER_ADMIN" || user.agencyRole === "AGENCY_ADMIN";
  if (isAgencyAdmin && user.agencyId) {
    return {
      OR: [
        { createdByUserId: user.sub },
        { agencyId: user.agencyId, targetType: "agency_admin" },
      ],
    };
  }
  return { createdByUserId: user.sub };
}

/** GET /support — list tickets visible to the current user */
router.get("/", async (req: AuthReq, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const where: Record<string, unknown> = ticketWhereClause(req.user);
    if (status) where.status = status;

    const tickets = await prisma.supportTicket.findMany({
      where: where as any,
      orderBy: { createdAt: "desc" },
      take: Math.min(Number(req.query.limit) || 50, 100),
      skip: Math.max(Number(req.query.offset) || 0, 0),
      include: {
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });
    const total = await prisma.supportTicket.count({ where: where as any });
    return res.json({ tickets, total });
  } catch (err) {
    svcLog.error("[support] GET / error:", err instanceof Error ? err.message : err);
    return res.status(500).json({ error: "Failed to load tickets" });
  }
});

/** GET /support/stats — ticket counts by status */
router.get("/stats", async (req: AuthReq, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    const base = ticketWhereClause(req.user);
    const [open, inProgress, resolved, closed] = await Promise.all([
      prisma.supportTicket.count({ where: { ...base, status: "open" } as any }),
      prisma.supportTicket.count({ where: { ...base, status: "in_progress" } as any }),
      prisma.supportTicket.count({ where: { ...base, status: "resolved" } as any }),
      prisma.supportTicket.count({ where: { ...base, status: "closed" } as any }),
    ]);
    return res.json({ open, inProgress, resolved, closed });
  } catch (err) {
    svcLog.error("[support] GET /stats error:", err instanceof Error ? err.message : err);
    return res.json({ open: 0, inProgress: 0, resolved: 0, closed: 0 });
  }
});

/** POST /support — create a new ticket */
router.post("/", async (req: AuthReq, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    const { subject, description, priority, category, targetType } = req.body ?? {};
    if (!subject?.trim() || !description?.trim()) {
      return res.status(400).json({ error: "Subject and description are required" });
    }

    const validTargets = ["platform_admin", "agency_admin"];
    const target = validTargets.includes(targetType) ? targetType : "platform_admin";

    if (target === "agency_admin" && !req.user.agencyId) {
      return res.status(400).json({ error: "Agency context required for team tickets" });
    }

    const ticket = await prisma.supportTicket.create({
      data: {
        subject: subject.trim().slice(0, 200),
        description: description.trim().slice(0, 5000),
        priority: ["low", "normal", "high", "urgent"].includes(priority) ? priority : "normal",
        category: category || "other",
        targetType: target,
        agencyId: req.user.agencyId ?? null,
        createdByUserId: req.user.sub,
        createdByEmail: req.user.email ?? "",
        createdByName: req.user.name ?? null,
      },
    });
    return res.status(201).json(ticket);
  } catch (err) {
    svcLog.error("[support] POST / error:", err instanceof Error ? err.message : err);
    return res.status(500).json({ error: "Failed to create ticket" });
  }
});

/** GET /support/:ticketId — get ticket details with messages */
router.get("/:ticketId", async (req: AuthReq, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    const ticket = await prisma.supportTicket.findUnique({
      where: { id: req.params.ticketId },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
      },
    });
    if (!ticket) return res.status(404).json({ error: "Ticket not found" });

    const canView =
      req.user.isPlatformAdmin ||
      ticket.createdByUserId === req.user.sub ||
      (ticket.agencyId === req.user.agencyId &&
        ticket.targetType === "agency_admin" &&
        (req.user.agencyRole === "AGENCY_SUPER_ADMIN" || req.user.agencyRole === "AGENCY_ADMIN"));

    if (!canView) return res.status(403).json({ error: "Access denied" });
    return res.json(ticket);
  } catch (err) {
    svcLog.error("[support] GET /:ticketId error:", err instanceof Error ? err.message : err);
    return res.status(500).json({ error: "Failed to load ticket" });
  }
});

/** POST /support/:ticketId/messages — add a reply */
router.post("/:ticketId/messages", async (req: AuthReq, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    const { message } = req.body ?? {};
    if (!message?.trim()) return res.status(400).json({ error: "Message is required" });

    const ticket = await prisma.supportTicket.findUnique({
      where: { id: req.params.ticketId },
    });
    if (!ticket) return res.status(404).json({ error: "Ticket not found" });

    const canView =
      req.user.isPlatformAdmin ||
      ticket.createdByUserId === req.user.sub ||
      (ticket.agencyId === req.user.agencyId &&
        ticket.targetType === "agency_admin" &&
        (req.user.agencyRole === "AGENCY_SUPER_ADMIN" || req.user.agencyRole === "AGENCY_ADMIN"));

    if (!canView) return res.status(403).json({ error: "Access denied" });

    const isStaff =
      req.user.isPlatformAdmin ||
      (ticket.targetType === "agency_admin" &&
        ticket.createdByUserId !== req.user.sub);

    const reply = await prisma.supportTicketMessage.create({
      data: {
        ticketId: ticket.id,
        userId: req.user.sub,
        userEmail: req.user.email ?? "",
        userName: req.user.name ?? null,
        message: message.trim().slice(0, 5000),
        isStaff,
      },
    });

    if (ticket.status === "resolved" || ticket.status === "closed") {
      await prisma.supportTicket.update({
        where: { id: ticket.id },
        data: { status: "open" },
      });
    }

    return res.status(201).json(reply);
  } catch (err) {
    svcLog.error("[support] POST /:ticketId/messages error:", err instanceof Error ? err.message : err);
    return res.status(500).json({ error: "Failed to send reply" });
  }
});

/** PATCH /support/:ticketId — update ticket status/priority (admin or creator) */
router.patch("/:ticketId", async (req: AuthReq, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    const ticket = await prisma.supportTicket.findUnique({
      where: { id: req.params.ticketId },
    });
    if (!ticket) return res.status(404).json({ error: "Ticket not found" });

    const isAdmin =
      req.user.isPlatformAdmin ||
      (ticket.targetType === "agency_admin" &&
        ticket.agencyId === req.user.agencyId &&
        (req.user.agencyRole === "AGENCY_SUPER_ADMIN" || req.user.agencyRole === "AGENCY_ADMIN"));

    const isCreator = ticket.createdByUserId === req.user.sub;
    if (!isAdmin && !isCreator) return res.status(403).json({ error: "Access denied" });

    const { status, priority } = req.body ?? {};
    const data: Record<string, unknown> = {};
    const validStatuses = ["open", "in_progress", "resolved", "closed"];
    const validPriorities = ["low", "normal", "high", "urgent"];

    if (status && validStatuses.includes(status)) {
      data.status = status;
      if (status === "resolved") {
        data.resolvedAt = new Date();
        data.resolvedByUserId = req.user.sub;
      }
    }
    if (priority && validPriorities.includes(priority) && isAdmin) {
      data.priority = priority;
    }
    if (Object.keys(data).length === 0) {
      return res.status(400).json({ error: "No valid fields to update" });
    }

    const updated = await prisma.supportTicket.update({
      where: { id: ticket.id },
      data: data as any,
    });
    return res.json(updated);
  } catch (err) {
    svcLog.error("[support] PATCH /:ticketId error:", err instanceof Error ? err.message : err);
    return res.status(500).json({ error: "Failed to update ticket" });
  }
});

export { router as supportRoutes };
