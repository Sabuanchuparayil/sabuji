import { Router } from "express";
import { parsePaginationParams } from "@sabuji/shared";
import { requireAuth, requireAgencyOrPortal } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { verifyClientAccess } from "../lib/verify-client-access";

const router = Router();
router.use(requireAuth);
router.use(requireAgencyOrPortal);

router.get("/:clientId/snapshots", async (req: any, res) => {
  const clientId = req.params.clientId;
  const allowed = await verifyClientAccess(req.user!, clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  const platform = req.query.platform as string | undefined;
  const days = Math.min(365, Math.max(7, parseInt(req.query.days as string) || 90));
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const where: Record<string, unknown> = { clientId, snapshotAt: { gte: since } };
  if (platform) where.platform = platform;

  const snapshots = await prisma.followerSnapshot.findMany({
    where,
    orderBy: { snapshotAt: "asc" },
    select: { platform: true, handle: true, followers: true, following: true, posts: true, engagement: true, snapshotAt: true },
  });

  const grouped: Record<string, typeof snapshots> = {};
  for (const s of snapshots) {
    const key = `${s.platform}:${s.handle}`;
    (grouped[key] ??= []).push(s);
  }

  const timeSeries = Object.entries(grouped).map(([key, series]) => {
    const [platform, handle] = key.split(":");
    const first = series[0];
    const last = series[series.length - 1];
    const growth = first && last ? last.followers - first.followers : 0;
    const growthPercent = first && first.followers > 0 ? ((growth / first.followers) * 100).toFixed(1) : "0";
    return { platform, handle, growth, growthPercent: parseFloat(growthPercent), dataPoints: series };
  });

  return res.json({ timeSeries, period: { days, since: since.toISOString() } });
});

router.post("/:clientId/snapshot", async (req: any, res) => {
  const clientId = req.params.clientId;
  const allowed = await verifyClientAccess(req.user!, clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  const b = req.body ?? {};
  const platform = typeof b.platform === "string" ? b.platform : "";
  const handle = typeof b.handle === "string" ? b.handle : "";
  const followers = typeof b.followers === "number" ? b.followers : 0;
  if (!platform || !handle) return res.status(400).json({ error: "platform and handle required" });

  const snapshot = await prisma.followerSnapshot.create({
    data: {
      clientId,
      agencyId: req.user.agencyId ?? "system",
      platform,
      handle,
      followers,
      following: typeof b.following === "number" ? b.following : null,
      posts: typeof b.posts === "number" ? b.posts : null,
      engagement: typeof b.engagement === "number" ? b.engagement : null,
      metadata: b.metadata ?? null,
    },
  });

  return res.status(201).json(snapshot);
});

router.get("/workspace/summary", async (req: any, res) => {
  const agencyId = req.user.agencyId;
  if (!agencyId && !req.user.isPlatformAdmin) return res.status(403).json({ error: "Agency required" });

  const days = Math.min(90, Math.max(7, parseInt(req.query.days as string) || 30));
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const { skip, limit } = parsePaginationParams(req.query as { page?: string; limit?: string }, {
    limit: 100,
    maxLimit: 1000,
  });

  const where = req.user.isPlatformAdmin ? { snapshotAt: { gte: since } } : { agencyId, snapshotAt: { gte: since } };

  const snapshots = await prisma.followerSnapshot.findMany({
    where,
    orderBy: { snapshotAt: "desc" },
    select: { clientId: true, platform: true, handle: true, followers: true, snapshotAt: true },
    skip,
    take: limit,
  });

  const latestPerAccount: Record<string, { clientId: string; platform: string; handle: string; followers: number; snapshotAt: Date }> = {};
  for (const s of snapshots) {
    const key = `${s.clientId}:${s.platform}:${s.handle}`;
    if (!latestPerAccount[key]) latestPerAccount[key] = s;
  }

  return res.json({ accounts: Object.values(latestPerAccount), period: { days } });
});

export { router as growthRoutes };
