import { describe, expect, it, vi } from "vitest";
import { enqueueWithFallback, redisRetryDelayMs } from "./queue";

vi.mock("../workers/publishJobRunner", () => ({ runPublishJob: vi.fn(), notifyPublishJobFailure: vi.fn() }));
vi.mock("../workers/trendJobRunner", () => ({ runTrendJob: vi.fn() }));
vi.mock("../workers/insightsJobRunner", () => ({ runInsightsJob: vi.fn() }));
vi.mock("../workers/tokenRefreshJobRunner", () => ({ runTokenRefreshJob: vi.fn() }));
vi.mock("../workers/adSyncJobRunner", () => ({ runAdSyncJob: vi.fn() }));

const flush = () => new Promise((r) => setImmediate(r));

describe("enqueueWithFallback", () => {
  it("uses Redis when ready", async () => {
    const add = vi.fn().mockResolvedValue("job-1");
    const inline = vi.fn().mockResolvedValue(undefined);
    await expect(enqueueWithFallback("t", { ready: true, add, inline })).resolves.toBe("job-1");
    await flush();
    expect(inline).not.toHaveBeenCalled();
  });

  it("runs in-process when Redis is not ready, without touching the queue", async () => {
    const add = vi.fn();
    const inline = vi.fn().mockResolvedValue(undefined);
    await expect(enqueueWithFallback("t", { ready: false, add, inline })).resolves.toBeNull();
    await flush();
    expect(add).not.toHaveBeenCalled();
    expect(inline).toHaveBeenCalledOnce();
  });

  it("falls back in-process when the Redis enqueue fails", async () => {
    const add = vi.fn().mockRejectedValue(new Error("Stream isn't writeable"));
    const inline = vi.fn().mockResolvedValue(undefined);
    await expect(enqueueWithFallback("t", { ready: true, add, inline })).resolves.toBeNull();
    await flush();
    expect(inline).toHaveBeenCalledOnce();
  });

  it("runs in-process when Redis is not configured", async () => {
    const inline = vi.fn().mockResolvedValue(undefined);
    await enqueueWithFallback("t", { ready: false, add: null, inline });
    await flush();
    expect(inline).toHaveBeenCalledOnce();
  });
});

describe("redisRetryDelayMs", () => {
  it("backs off exponentially and caps at 10s", () => {
    expect(redisRetryDelayMs(1)).toBe(500);
    expect(redisRetryDelayMs(2)).toBe(1000);
    expect(redisRetryDelayMs(10)).toBe(10_000);
  });
});
