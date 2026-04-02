import { prisma } from "./db";
import { runFollowerSnapshotJob } from "../workers/followerSnapshotJobRunner";

const INTERVAL_MS = 24 * 60 * 60 * 1000; // once per day

export function startFollowerSnapshotScheduler() {
  const run = async () => {
    try {
      const connections = await prisma.platformConnection.findMany({
        where: { isActive: true },
        select: { id: true, clientId: true, platform: true },
      });

      let queued = 0;
      for (const c of connections) {
        try {
          await runFollowerSnapshotJob(c.id, c.clientId);
          queued++;
        } catch (e) {
          console.error(`[follower-scheduler] Error snapshotting ${c.id}:`, e instanceof Error ? e.message : e);
        }
      }
      if (queued > 0) {
        console.log(`[follower-scheduler] Completed ${queued} follower snapshots`);
      }
    } catch (e) {
      console.error("[follower-scheduler] Error:", (e as Error)?.message);
    }
  };

  setTimeout(run, 60_000);
  const interval = setInterval(run, INTERVAL_MS);
  interval.unref?.();
}
