import { Queue, Worker, type Job } from "bullmq";
import IORedis from "ioredis";

function getRedisUrl(): string {
  const url = process.env.REDIS_URL?.trim();
  if (process.env.NODE_ENV === "production") {
    if (!url || url.includes("localhost")) {
      throw new Error("REDIS_URL must be set to a non-localhost URL in production");
    }
    return url;
  }
  return url || "redis://localhost:6379";
}

const connection = new IORedis(getRedisUrl(), { maxRetriesPerRequest: null });

// BullMQ bundles its own ioredis; use type assertion to avoid version mismatch
export const connectionOptions = { connection } as import("bullmq").QueueOptions;

export const publishQueue = new Queue<{ jobId: string }>("publish", connectionOptions);
export const insightsQueue = new Queue<{ connectionId: string; clientId: string }>("insights", connectionOptions);
export const trendQueue = new Queue<{ clientId: string | null; agencyId: string; platform: string }>("trends", connectionOptions);
export const tokenRefreshQueue = new Queue<{ connectionId: string }>("token-refresh", connectionOptions);
export const adSyncQueue = new Queue<{ campaignId: string }>("ad-sync", connectionOptions);

export const defaultJobOptions = {
  attempts: 3,
  backoff: { type: "exponential" as const, delay: 60000 },
  removeOnComplete: { count: 1000 },
  removeOnFail: { count: 5000 },
};

export async function addPublishJob(jobId: string, options?: { delay?: number }) {
  return publishQueue.add("publish", { jobId }, { ...defaultJobOptions, delay: options?.delay });
}

export async function addInsightsJob(connectionId: string, clientId: string) {
  return insightsQueue.add("insights", { connectionId, clientId }, defaultJobOptions);
}

export async function addTrendJob(agencyId: string, platform: string, clientId: string | null = null) {
  return trendQueue.add("trends", { clientId, agencyId, platform }, defaultJobOptions);
}

export async function addTokenRefreshJob(connectionId: string) {
  return tokenRefreshQueue.add("token-refresh", { connectionId }, { ...defaultJobOptions, delay: 0 });
}

export async function addAdSyncJob(campaignId: string) {
  return adSyncQueue.add("ad-sync", { campaignId }, defaultJobOptions);
}
