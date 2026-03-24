import { Queue } from "bullmq";
import IORedis from "ioredis";
import { notifyPublishJobFailure, runPublishJob } from "../workers/publishJobRunner";
import { runTrendJob } from "../workers/trendJobRunner";
import { runInsightsJob } from "../workers/insightsJobRunner";
import { runTokenRefreshJob } from "../workers/tokenRefreshJobRunner";
import { runAdSyncJob } from "../workers/adSyncJobRunner";

function resolveRedisUrl(): string | null {
  const url = process.env.REDIS_URL?.trim();
  if (!url) return null;
  if (process.env.NODE_ENV === "production" && url.includes("localhost")) {
    throw new Error("REDIS_URL must be set to a non-localhost URL in production");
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

function runInline(task: () => Promise<void>, delayMs = 0): void {
  const exec = () => {
    task().catch((e) => console.error("[queue:inline]", e));
  };
  if (delayMs > 0) setTimeout(exec, delayMs);
  else setImmediate(exec);
}

export async function addPublishJob(jobId: string, options?: { delay?: number }) {
  const delay = options?.delay ?? 0;
  if (publishQueue) {
    return publishQueue.add("publish", { jobId }, { ...defaultJobOptions, delay });
  }
  runInline(async () => {
    try {
      await runPublishJob(jobId);
    } catch (e) {
      console.error("Publish job failed (inline):", jobId, e);
      await notifyPublishJobFailure(jobId, e);
    }
  }, delay);
}

export async function addInsightsJob(connectionId: string, clientId: string) {
  if (insightsQueue) {
    return insightsQueue.add("insights", { connectionId, clientId }, defaultJobOptions);
  }
  runInline(() => runInsightsJob(connectionId, clientId));
}

export async function addTrendJob(agencyId: string, platform: string, clientId: string | null = null) {
  const data = { clientId, agencyId, platform };
  if (trendQueue) {
    return trendQueue.add("trends", data, defaultJobOptions);
  }
  runInline(() => runTrendJob(data));
}

export async function addTokenRefreshJob(connectionId: string) {
  if (tokenRefreshQueue) {
    return tokenRefreshQueue.add("token-refresh", { connectionId }, { ...defaultJobOptions, delay: 0 });
  }
  runInline(() => runTokenRefreshJob(connectionId));
}

export async function addAdSyncJob(campaignId: string) {
  if (adSyncQueue) {
    return adSyncQueue.add("ad-sync", { campaignId }, defaultJobOptions);
  }
  runInline(() => runAdSyncJob(campaignId));
}
