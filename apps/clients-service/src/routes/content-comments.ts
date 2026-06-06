import { Router } from "express";
import { parsePaginationParams } from "@sabuji/shared";
import { prisma } from "../lib/db";
import { canAccessClient, isAgencyUser, canEditAsAgency } from "../lib/access";

const router = Router({ mergeParams: true });

/** GET /clients/:clientId/content/:contentId/comments — list comments for a content item */
router.get("/:contentId/comments", async (req: any, res) => {
  const { clientId, contentId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const { skip, limit } = parsePaginationParams(req.query as { page?: string; limit?: string }, {
    limit: 100,
    maxLimit: 500,
  });
  const comments = await prisma.contentComment.findMany({
    where: { contentItemId: contentId, clientId },
    orderBy: { createdAt: "asc" },
    skip,
    take: limit,
  });
  return res.json(comments);
});

/** POST /clients/:clientId/content/:contentId/comments — create comment */
router.post("/:contentId/comments", async (req: any, res) => {
  const { clientId, contentId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const { body: commentBody, parentId } = req.body ?? {};
  if (!commentBody || typeof commentBody !== "string" || !commentBody.trim()) {
    return res.status(400).json({ error: "Comment body is required" });
  }

  const contentItem = await prisma.contentItem.findFirst({
    where: { id: contentId, clientId },
    select: { id: true },
  });
  if (!contentItem) return res.status(404).json({ error: "Content item not found" });

  if (parentId) {
    const parent = await prisma.contentComment.findFirst({
      where: { id: parentId, contentItemId: contentId, clientId },
      select: { id: true },
    });
    if (!parent) return res.status(400).json({ error: "Parent comment not found or does not belong to this content" });
  }

  const comment = await prisma.contentComment.create({
    data: {
      contentItemId: contentId,
      clientId,
      userId: req.user.sub,
      body: commentBody.trim().slice(0, 5000),
      parentId: parentId || null,
    },
  });
  return res.status(201).json(comment);
});

/** PATCH /clients/:clientId/content/:contentId/comments/:commentId — edit comment (author only) */
router.patch("/:contentId/comments/:commentId", async (req: any, res) => {
  const { clientId, contentId, commentId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const comment = await prisma.contentComment.findFirst({
    where: { id: commentId, contentItemId: contentId, clientId },
  });
  if (!comment) return res.status(404).json({ error: "Comment not found" });
  if (comment.userId !== req.user.sub) return res.status(403).json({ error: "Only the author can edit this comment" });

  const { body: commentBody } = req.body ?? {};
  if (!commentBody || typeof commentBody !== "string" || !commentBody.trim()) {
    return res.status(400).json({ error: "Comment body is required" });
  }

  const updated = await prisma.contentComment.update({
    where: { id: commentId },
    data: { body: commentBody.trim().slice(0, 5000) },
  });
  return res.json(updated);
});

/** DELETE /clients/:clientId/content/:contentId/comments/:commentId — delete comment (author or agency admin) */
router.delete("/:contentId/comments/:commentId", async (req: any, res) => {
  const { clientId, contentId, commentId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const comment = await prisma.contentComment.findFirst({
    where: { id: commentId, contentItemId: contentId, clientId },
  });
  if (!comment) return res.status(404).json({ error: "Comment not found" });

  const isAuthor = comment.userId === req.user.sub;
  const isAdmin = isAgencyUser(req.user) && req.user.agencyRole !== "AGENCY_VIEWER";
  if (!isAuthor && !isAdmin) return res.status(403).json({ error: "Only the author or an agency admin can delete this comment" });

  await prisma.contentComment.delete({ where: { id: commentId } });
  return res.json({ success: true });
});

/** POST /clients/:clientId/content/:contentId/comments/:commentId/resolve — mark comment as resolved */
router.post("/:contentId/comments/:commentId/resolve", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can resolve comments" });
  const { clientId, contentId, commentId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const updated = await prisma.contentComment.updateMany({
    where: { id: commentId, contentItemId: contentId, clientId },
    data: { resolvedAt: new Date() },
  });
  if (updated.count === 0) return res.status(404).json({ error: "Comment not found" });

  const comment = await prisma.contentComment.findUnique({ where: { id: commentId } });
  return res.json(comment);
});

export { router as contentCommentRoutes };
