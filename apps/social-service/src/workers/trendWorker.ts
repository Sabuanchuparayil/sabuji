import { Worker } from "bullmq";
import { connectionOptions } from "../lib/queue";
import { runTrendJob, type TrendJobData } from "./trendJobRunner";

export function startTrendWorker() {
  if (!connectionOptions) {
    throw new Error("startTrendWorker requires REDIS_URL");
  }
  const worker = new Worker<TrendJobData>(
    "trends",
    async (job) => {
      await runTrendJob(job.data);
    },
    { connection: connectionOptions.connection, concurrency: 2 }
  );
  worker.on("failed", (j, err) => console.error("Trend job failed:", j?.id, err?.message));
  return worker;
}
