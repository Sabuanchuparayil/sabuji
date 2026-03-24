import { Worker } from "bullmq";
import { connectionOptions } from "../lib/queue";
import { notifyPublishJobFailure, runPublishJob } from "./publishJobRunner";

export function startPublishWorker() {
  if (!connectionOptions) {
    throw new Error("startPublishWorker requires REDIS_URL");
  }
  const worker = new Worker<{ jobId: string }>(
    "publish",
    async (job) => {
      await runPublishJob(job.data.jobId);
    },
    {
      connection: connectionOptions.connection,
      concurrency: 5,
    }
  );
  worker.on("failed", async (job, err) => {
    console.error("Publish job failed:", job?.id, err?.message);
    if (job?.data?.jobId) {
      await notifyPublishJobFailure(job.data.jobId, err);
    }
  });
  return worker;
}
