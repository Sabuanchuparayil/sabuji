import { Worker } from "bullmq";
import { connectionOptions } from "../lib/queue";
import { runAdSyncJob } from "./adSyncJobRunner";

export function startAdSyncWorker() {
  if (!connectionOptions) {
    throw new Error("startAdSyncWorker requires REDIS_URL");
  }
  const worker = new Worker<{ campaignId: string }>(
    "ad-sync",
    async (job) => {
      await runAdSyncJob(job.data.campaignId);
    },
    { connection: connectionOptions.connection, concurrency: 2 }
  );
  worker.on("failed", (j, err) => console.error("Ad sync job failed:", j?.id, err?.message));
  return worker;
}
