import { Queue } from "bullmq";
import IORedis from "ioredis";
import { PUBLISH_QUEUE_INITIAL_BACKOFF_MS, PUBLISH_QUEUE_MAX_ATTEMPTS } from "./publish-queue-settings";
import { notifyPublishJobFailure, runPublishJob } from "../workers/publishJobRunner";
import { runTrendJob } from "../workers/trendJobRunner";
import { runInsightsJob } from "../workers/insightsJobRunner";
import { runTokenRefreshJob } from "../workers/tokenRefreshJobRunner";
import { runAdSyncJob } from "../workers/adSyncJobRunner";

function resolveRedisUrl(): string | null {
  const url = process.env.REDIS_URL?.trim();
  if (!url) return null;
  if (process.env.NODE_ENV === "production" && url.includes("localhost")) {
    console.warn(
      "[queue] REDIS_URL points at localhost in production; ignoring so the service can start (jobs run in-process). Use a non-local Redis URL for production queues."
    );
    return null;
  }
  return url;
}

const redisUrl = resolveRedisUrl();
export const redisEnabled = Boolean(redisUrl);

const redisConnection = redisUrl
  ? new IORedis(redisUrl, { maxRetriesPerRequest: null })
  : null;

export const connectionOptions = redisConnection
  ? ({ connection: redisConnection } as import("bullmq").QueueOptions)
  : null;

export const publishQueue = redisConnection
  ? new Queue<{ jobId: string }>("publish", connectionOptions!)
  : null;
export const insightsQueue = redisConnection
  ? new Queue<{ connectionId: string; clientId: string }>("insights", connectionOptions!)
  : null;
export const trendQueue = redisConnection
  ? new Queue<{ clientId: string | null; agencyId: string; platform: string }>("trends", connectionOptions!)
  : null;
export const tokenRefreshQueue = redisConnection
  ? new Queue<{ connectionId: string }>("token-refresh", connectionOptions!)
  : null;
export const adSyncQueue = redisConnection
  ? new Queue<{ campaignId: string }>("ad-sync", connectionOptions!)
  : null;

export const defaultJobOptions = {
  attempts: 3,
  backoff: { type: "exponential" as const, delay: 60000 },
  removeOnComplete: { count: 1000 },
  removeOnFail: { count: 5000 },
};

/** More attempts + slower backoff for autos / platform quota blips */
export const publishQueueJobOptions = {
  attempts: PUBLISH_QUEUE_MAX_ATTEMPTS,
  backoff: { type: "exponential" as const, delay: PUBLISH_QUEUE_INITIAL_BACKOFF_MS },
  removeOnComplete: { count: 1000 },
  removeOnFail: { count: 5000 },
};

function runInline(name: string, task: () => Promise<void>, delayMs = 0): void {
  const exec = () => {
    task().catch((e) => console.error(`[queue:inline:${name}]`, e));
  };
  if (delayMs > 0) setTimeout(exec, delayMs);
  else setImmediate(exec);
}

export async function addPublishJob(jobId: string, options?: { delay?: number }) {
  const delay = options?.delay ?? 0;
  if (publishQueue) {
    return publishQueue.add("publish", { jobId }, { ...publishQueueJobOptions, delay });
  }
  runInline("publish", async () => {
    try {
      await runPublishJob(jobId);
    } catch (e) {
      console.error("Publish job failed (inline):", jobId, e);
      await notifyPublishJobFailure(jobId, e);
    }
  }, delay);
  return null;
}

export async function addInsightsJob(connectionId: string, clientId: string) {
  if (insightsQueue) {
    return insightsQueue.add("insights", { connectionId, clientId }, defaultJobOptions);
  }
  runInline("insights", () => runInsightsJob(connectionId, clientId));
  return null;
}

export async function addTrendJob(
  agencyId: string,
  platform: string,
  clientId: string | null = null,
  options?: { jobId?: string }
) {
  const data = { clientId, agencyId, platform };
  if (trendQueue) {
    const jobOpts = options?.jobId ? { ...defaultJobOptions, jobId: options.jobId } : defaultJobOptions;
    return trendQueue.add("trends", data, jobOpts);
  }
  runInline("trends", () => runTrendJob(data));
  return null;
}

export async function addTokenRefreshJob(connectionId: string) {
  if (tokenRefreshQueue) {
    return tokenRefreshQueue.add("token-refresh", { connectionId }, { ...defaultJobOptions, delay: 0 });
  }
  runInline("token-refresh", () => runTokenRefreshJob(connectionId));
  return null;
}

export async function addAdSyncJob(campaignId: string) {
  if (adSyncQueue) {
    return adSyncQueue.add("ad-sync", { campaignId }, defaultJobOptions);
  }
  runInline("ad-sync", () => runAdSyncJob(campaignId));
  return null;
}
