import { Worker } from "bullmq";
import { connectionOptions } from "../lib/queue";
import { runTokenRefreshJob } from "./tokenRefreshJobRunner";

export function startTokenRefreshWorker() {
  if (!connectionOptions) {
    throw new Error("startTokenRefreshWorker requires REDIS_URL");
  }
  const worker = new Worker<{ connectionId: string }>(
    "token-refresh",
    async (job) => {
      await runTokenRefreshJob(job.data.connectionId);
    },
    { connection: connectionOptions.connection, concurrency: 2 }
  );
  worker.on("failed", (j, err) => console.error("Token refresh job failed:", j?.id, err?.message));
  return worker;
}
