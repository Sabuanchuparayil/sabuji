import { Worker } from "bullmq";
import { connectionOptions } from "../lib/queue";
import { runInsightsJob } from "./insightsJobRunner";

export function startInsightsWorker() {
  if (!connectionOptions) {
    throw new Error("startInsightsWorker requires REDIS_URL");
  }
  const worker = new Worker<{ connectionId: string; clientId: string }>(
    "insights",
    async (job) => {
      await runInsightsJob(job.data.connectionId, job.data.clientId);
    },
    { connection: connectionOptions.connection, concurrency: 3 }
  );
  worker.on("failed", (j, err) => console.error("Insights job failed:", j?.id, err?.message));
  return worker;
}
