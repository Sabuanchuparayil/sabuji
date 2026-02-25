/**
 * Schedules daily insights jobs for all active platform connections.
 * Runs every 24 hours when REDIS_URL is set.
 */
import { prisma } from "../lib/db";
import { addInsightsJob } from "./queue";

const INTERVAL_MS = 24 * 60 * 60 * 1000; // 24 hours

export function startInsightsScheduler() {
  const run = async () => {
    try {
      const connections = await prisma.platformConnection.findMany({
        where: { isActive: true },
        select: { id: true, clientId: true, platform: true },
      });
      for (const c of connections) {
        if (c.platform === "facebook" || c.platform === "instagram" || c.platform === "meta") {
          await addInsightsJob(c.id, c.clientId);
        }
      }
      if (connections.length > 0) {
        console.log(`[insights-scheduler] Queued ${connections.filter((x) => ["facebook", "instagram", "meta"].includes(x.platform)).length} insights jobs`);
      }
    } catch (e) {
      console.error("[insights-scheduler] Error:", (e as Error)?.message);
    }
  };

  run(); // Run once on startup (after a short delay to let DB connect)
  const t = setTimeout(run, INTERVAL_MS);
  t.unref?.();
  setInterval(run, INTERVAL_MS);
}
