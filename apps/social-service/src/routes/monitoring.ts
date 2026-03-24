import type { Queue } from "bullmq";
import { Router } from "express";
import {
  redisEnabled,
  publishQueue,
  insightsQueue,
  trendQueue,
  tokenRefreshQueue,
  adSyncQueue,
} from "../lib/queue";

const router = Router();

/** GET /queue-status — BullMQ job counts per queue (internal) */
router.get("/queue-status", async (_req, res) => {
  if (!redisEnabled) {
    return res.json({
      mode: "inline",
      redis: false,
      queues: [
        { name: "publish", mode: "inline" },
        { name: "insights", mode: "inline" },
        { name: "trends", mode: "inline" },
        { name: "token-refresh", mode: "inline" },
        { name: "ad-sync", mode: "inline" },
      ],
      message: "Jobs run in-process; no Redis queue metrics",
    });
  }

  const pairs: { name: string; queue: Queue }[] = [
    { name: "publish", queue: publishQueue as Queue },
    { name: "insights", queue: insightsQueue as Queue },
    { name: "trends", queue: trendQueue as Queue },
    { name: "token-refresh", queue: tokenRefreshQueue as Queue },
    { name: "ad-sync", queue: adSyncQueue as Queue },
  ];

  const queues = await Promise.all(
    pairs.map(async ({ name, queue }) => {
      const c = await queue.getJobCounts("wait", "active", "completed", "failed", "delayed", "paused");
      return {
        name,
        mode: "redis" as const,
        waiting: c.wait,
        active: c.active,
        completed: c.completed,
        failed: c.failed,
        delayed: c.delayed,
        paused: c.paused,
      };
    })
  );

  res.json({
    mode: "redis",
    redis: true,
    queues,
  });
});

/** GET /worker-health — process + queue mode summary */
router.get("/worker-health", (_req, res) => {
  res.json({
    service: "social",
    uptimeSeconds: Math.floor(process.uptime()),
    redisEnabled,
    workersRunning: redisEnabled,
    workerTypes: redisEnabled
      ? ["publish", "trends", "insights", "token-refresh", "ad-sync"]
      : [],
    note: redisEnabled
      ? "BullMQ workers consume Redis queues in this process"
      : "No Redis: schedulers enqueue jobs in-process only",
  });
});

export { router as monitoringRoutes };
