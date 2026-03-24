/**
 * Schedules daily insights jobs for all active platform connections.
 * Runs every 24 hours (insights jobs use Redis when configured, else in-process).
 */
import { prisma } from "../lib/db";
import { addInsightsJob } from "./queue";

const INTERVAL_MS = 24 * 60 * 60 * 1000; // 24 hours

const SUPPORTED_PLATFORMS = [
  "facebook",
  "instagram",
  "meta",
  "twitter",
  "linkedin",
  "tiktok",
  "youtube",
];

export function startInsightsScheduler() {
  const run = async () => {
    try {
      const connections = await prisma.platformConnection.findMany({
        where: {
          isActive: true,
          platform: { in: SUPPORTED_PLATFORMS },
        },
        select: { id: true, clientId: true, platform: true },
      });
      let queued = 0;
      for (const c of connections) {
        await addInsightsJob(c.id, c.clientId);
        queued++;
      }
      if (queued > 0) {
        console.log(`[insights-scheduler] Queued ${queued} insights jobs across ${new Set(connections.map((c) => c.platform)).size} platforms`);
      }
    } catch (e) {
      console.error("[insights-scheduler] Error:", (e as Error)?.message);
    }
  };

  run();
  const interval = setInterval(run, INTERVAL_MS);
  interval.unref?.();
}
