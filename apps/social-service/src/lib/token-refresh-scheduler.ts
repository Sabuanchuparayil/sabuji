/**
 * Schedules token refresh jobs for connections expiring within 24 hours.
 * Runs every 6 hours (token refresh uses Redis when configured, else in-process).
 */
import { prisma } from "../lib/db";
import { addTokenRefreshJob } from "./queue";

const INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours
const EXPIRY_BUFFER_MS = 24 * 60 * 60 * 1000; // 24 hours

export function startTokenRefreshScheduler() {
  const run = async () => {
    try {
      const threshold = new Date(Date.now() + EXPIRY_BUFFER_MS);
      const connections = await prisma.platformConnection.findMany({
        where: {
          isActive: true,
          tokenExpiresAt: { lte: threshold, not: null },
        },
        select: { id: true },
      });
      for (const c of connections) {
        await addTokenRefreshJob(c.id);
      }
      if (connections.length > 0) {
        console.log(`[token-refresh-scheduler] Queued ${connections.length} token refresh jobs`);
      }
    } catch (e) {
      console.error("[token-refresh-scheduler] Error:", (e as Error)?.message);
    }
  };

  run();
  const interval = setInterval(run, INTERVAL_MS);
  interval.unref?.();
}
