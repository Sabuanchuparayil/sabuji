import { Worker } from "bullmq";
import { connectionOptions } from "../lib/queue";
import { classifyPublishError } from "../lib/publish-error-classifier";
import { notifyPublishJobFailure, runPublishJob } from "./publishJobRunner";

export function startPublishWorker() {
  if (!connectionOptions) {
    throw new Error("startPublishWorker requires REDIS_URL");
  }
  const parsed = Number.parseInt(process.env.PUBLISH_WORKER_CONCURRENCY ?? "5", 10);
  const concurrency = Number.isFinite(parsed) ? Math.min(Math.max(parsed, 1), 20) : 5;

  const worker = new Worker<{ jobId: string }>(
    "publish",
    async (job) => {
      await runPublishJob(job.data.jobId, {
        attemptsStarted: job.attemptsStarted,
        maxAttempts: job.opts?.attempts ?? undefined,
      });
    },
    {
      connection: connectionOptions.connection,
      concurrency,
    }
  );
  worker.on("failed", async (job, err) => {
    if (!job?.data?.jobId) return;
    const maxAttempts = job.opts?.attempts ?? 5;
    const hasRetriesLeft = job.attemptsStarted < maxAttempts;
    const errMsg = err?.message ?? "";
    const code = classifyPublishError(errMsg);
    if (hasRetriesLeft && (code === "RATE_LIMIT" || code === "TRANSIENT")) {
      console.warn(`Publish job ${job.id} failed (${code}), attempt ${job.attemptsStarted}/${maxAttempts} — will retry`);
      return;
    }
    console.error("Publish job failed:", job.id, err?.message);
    await notifyPublishJobFailure(job.data.jobId, err);
  });
  return worker;
}
