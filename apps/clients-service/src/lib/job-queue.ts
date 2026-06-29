import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import { baseLogger } from "@sabuji/shared";

function resolveRedisUrl(): string | null {
  const url = process.env.REDIS_URL?.trim();
  if (!url) return null;
  if (process.env.NODE_ENV === "production" && url.includes("localhost")) {
    baseLogger.warn({ service: "clients-service" }, "REDIS_URL is localhost in production; using in-process jobs");
    return null;
  }
  return url;
}

const redisUrl = resolveRedisUrl();
export const jobQueueEnabled = Boolean(redisUrl);

const connection = redisUrl ? new IORedis(redisUrl, { maxRetriesPerRequest: null }) : null;
const queueOpts = connection ? { connection } : null;

export const videoQueue = connection ? new Queue<{ jobId: string }>("clients-video", queueOpts!) : null;
export const strategyQueue = connection ? new Queue<{ jobId: string }>("clients-strategy", queueOpts!) : null;
export const contentBatchQueue = connection ? new Queue<{ jobId: string }>("clients-content-batch", queueOpts!) : null;

let videoWorkerStarted = false;
let strategyWorkerStarted = false;
let contentBatchWorkerStarted = false;

export function startVideoJobWorker(runJob: (jobId: string) => Promise<void>): void {
  if (!connection || videoWorkerStarted) return;
  videoWorkerStarted = true;
  new Worker<{ jobId: string }>(
    "clients-video",
    async (job) => {
      await runJob(job.data.jobId);
    },
    { connection, concurrency: 2 }
  );
  baseLogger.info({ service: "clients-service" }, "BullMQ video worker started");
}

export async function enqueueVideoJob(jobId: string, runInline: () => Promise<void>): Promise<void> {
  if (videoQueue) {
    await videoQueue.add("video", { jobId }, { attempts: 2, backoff: { type: "exponential", delay: 5000 } });
    return;
  }
  void runInline().catch((e) =>
    baseLogger.error({ err: e instanceof Error ? e.message : e, jobId }, "inline_video_job_failed")
  );
}

export function startStrategyJobWorker(runJob: (jobId: string) => Promise<void>): void {
  if (!connection || strategyWorkerStarted) return;
  strategyWorkerStarted = true;
  new Worker<{ jobId: string }>(
    "clients-strategy",
    async (job) => {
      await runJob(job.data.jobId);
    },
    { connection, concurrency: 1 }
  );
  baseLogger.info({ service: "clients-service" }, "BullMQ strategy worker started");
}

/** Queue strategy generation; runs inline when Redis is unavailable. */
export async function enqueueStrategyJob(jobId: string, runInline: () => Promise<void>): Promise<void> {
  if (strategyQueue) {
    await strategyQueue.add("strategy", { jobId }, { attempts: 1, removeOnComplete: true, removeOnFail: false });
    return;
  }
  void runInline().catch((e) =>
    baseLogger.error({ err: e instanceof Error ? e.message : e, jobId }, "inline_strategy_job_failed")
  );
}

export function startContentBatchJobWorker(runJob: (jobId: string) => Promise<void>): void {
  if (!connection || contentBatchWorkerStarted) return;
  contentBatchWorkerStarted = true;
  new Worker<{ jobId: string }>(
    "clients-content-batch",
    async (job) => {
      await runJob(job.data.jobId);
    },
    { connection, concurrency: 1 }
  );
  baseLogger.info({ service: "clients-service" }, "BullMQ content-batch worker started");
}

/** Queue content batch generation; runs inline when Redis is unavailable. */
export async function enqueueContentBatchJob(jobId: string, runInline: () => Promise<void>): Promise<void> {
  if (contentBatchQueue) {
    await contentBatchQueue.add("content-batch", { jobId }, { attempts: 1, removeOnComplete: true, removeOnFail: false });
    return;
  }
  void runInline().catch((e) =>
    baseLogger.error({ err: e instanceof Error ? e.message : e, jobId }, "inline_content_batch_job_failed")
  );
}
