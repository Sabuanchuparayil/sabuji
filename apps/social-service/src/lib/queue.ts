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

/** Capped exponential backoff so a Redis outage never ends the reconnect loop. */
export function redisRetryDelayMs(attempt: number): number {
  return Math.min(500 * 2 ** Math.max(attempt - 1, 0), 10_000);
}

const ENQUEUE_TIMEOUT_MS = 5_000;
const ERROR_LOG_INTERVAL_MS = 30_000;

function watchConnection(conn: IORedis, role: string): IORedis {
  let lastErrorLog = 0;
  conn.on("error", (err: Error) => {
    const now = Date.now();
    if (now - lastErrorLog < ERROR_LOG_INTERVAL_MS) return;
    lastErrorLog = now;
    console.error(`[queue:${role}] Redis error (reconnecting; jobs fall back to in-process):`, err.message);
  });
  conn.on("ready", () => console.info(`[queue:${role}] Redis ready`));
  return conn;
}

// Workers need maxRetriesPerRequest=null (blocking commands survive reconnects).
const workerConnection = redisUrl
  ? watchConnection(
      new IORedis(redisUrl, { maxRetriesPerRequest: null, retryStrategy: redisRetryDelayMs }),
      "worker"
    )
  : null;

// Producers fail fast instead of buffering while disconnected, so a late flush
// can never duplicate a job that already ran via the in-process fallback.
const producerConnection = redisUrl
  ? watchConnection(
      new IORedis(redisUrl, {
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        retryStrategy: redisRetryDelayMs,
      }),
      "producer"
    )
  : null;

export function redisReady(): boolean {
  return producerConnection?.status === "ready";
}

export const connectionOptions = workerConnection
  ? ({ connection: workerConnection } as import("bullmq").QueueOptions)
  : null;

const producerOptions = producerConnection
  ? ({ connection: producerConnection } as import("bullmq").QueueOptions)
  : null;

export const publishQueue = producerOptions
  ? new Queue<{ jobId: string }>("publish", producerOptions)
  : null;
export const insightsQueue = producerOptions
  ? new Queue<{ connectionId: string; clientId: string }>("insights", producerOptions)
  : null;
export const trendQueue = producerOptions
  ? new Queue<{ clientId: string | null; agencyId: string; platform: string }>("trends", producerOptions)
  : null;
export const tokenRefreshQueue = producerOptions
  ? new Queue<{ connectionId: string }>("token-refresh", producerOptions)
  : null;
export const adSyncQueue = producerOptions
  ? new Queue<{ campaignId: string }>("ad-sync", producerOptions)
  : null;

for (const q of [publishQueue, insightsQueue, trendQueue, tokenRefreshQueue, adSyncQueue]) {
  q?.on("error", () => {
    // Connection errors are already logged (throttled) by watchConnection.
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`enqueue timed out after ${ms}ms`)), ms);
    promise.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e: unknown) => { clearTimeout(timer); reject(e); }
    );
  });
}

/**
 * Enqueue on Redis when it is reachable; otherwise run the job in-process so
 * publishing, inbox sync and token refresh keep working through an outage.
 */
export async function enqueueWithFallback<T>(
  name: string,
  opts: {
    ready: boolean;
    add: (() => Promise<T>) | null;
    inline: () => Promise<void>;
    delayMs?: number;
  }
): Promise<T | null> {
  if (opts.add && opts.ready) {
    try {
      return await withTimeout(opts.add(), ENQUEUE_TIMEOUT_MS);
    } catch (e) {
      console.error(`[queue:${name}] Redis enqueue failed; running in-process`, e instanceof Error ? e.message : e);
    }
  } else if (opts.add) {
    console.warn(`[queue:${name}] Redis not ready; running in-process`);
  }
  runInline(name, opts.inline, opts.delayMs ?? 0);
  return null;
}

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
  return enqueueWithFallback("publish", {
    ready: redisReady(),
    add: publishQueue
      ? () => publishQueue.add("publish", { jobId }, { ...publishQueueJobOptions, delay })
      : null,
    inline: async () => {
      try {
        await runPublishJob(jobId);
      } catch (e) {
        console.error("Publish job failed (inline):", jobId, e);
        await notifyPublishJobFailure(jobId, e);
      }
    },
    delayMs: delay,
  });
}

export async function addInsightsJob(connectionId: string, clientId: string) {
  return enqueueWithFallback("insights", {
    ready: redisReady(),
    add: insightsQueue
      ? () => insightsQueue.add("insights", { connectionId, clientId }, defaultJobOptions)
      : null,
    inline: () => runInsightsJob(connectionId, clientId),
  });
}

export async function addTrendJob(
  agencyId: string,
  platform: string,
  clientId: string | null = null,
  options?: { jobId?: string }
) {
  const data = { clientId, agencyId, platform };
  const jobOpts = options?.jobId ? { ...defaultJobOptions, jobId: options.jobId } : defaultJobOptions;
  return enqueueWithFallback("trends", {
    ready: redisReady(),
    add: trendQueue ? () => trendQueue.add("trends", data, jobOpts) : null,
    inline: () => runTrendJob(data),
  });
}

export async function addTokenRefreshJob(connectionId: string) {
  return enqueueWithFallback("token-refresh", {
    ready: redisReady(),
    add: tokenRefreshQueue
      ? () => tokenRefreshQueue.add("token-refresh", { connectionId }, { ...defaultJobOptions, delay: 0 })
      : null,
    inline: () => runTokenRefreshJob(connectionId),
  });
}

export async function addAdSyncJob(campaignId: string) {
  return enqueueWithFallback("ad-sync", {
    ready: redisReady(),
    add: adSyncQueue ? () => adSyncQueue.add("ad-sync", { campaignId }, defaultJobOptions) : null,
    inline: () => runAdSyncJob(campaignId),
  });
}
