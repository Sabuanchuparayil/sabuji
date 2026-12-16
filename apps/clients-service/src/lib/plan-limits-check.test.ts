import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./internal-fetch", () => ({
  internalFetch: vi.fn(),
}));

vi.mock("./env", () => ({
  getServiceUrl: vi.fn((_k: string, fallback: string) => fallback),
}));

import { internalFetch } from "./internal-fetch";
import { checkCreditsAndDeduct, checkAddonEnabled, checkCampaignLimit, checkPlatformConnectionLimit } from "./plan-limits-check";

const mockFetch = vi.mocked(internalFetch);

describe("checkCreditsAndDeduct", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns allowed when atomic reserve succeeds", async () => {
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const r = await checkCreditsAndDeduct("a1", 5);
    expect(r).toEqual({ allowed: true });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch.mock.calls[0][0]).toContain("/internal/credits/reserve");
  });

  it("fails closed when reserve HTTP is not ok", async () => {
    mockFetch.mockResolvedValue(new Response("", { status: 503 }));
    const r = await checkCreditsAndDeduct("a1", 5);
    expect(r.allowed).toBe(false);
    expect(r.reason).toMatch(/verify credits/i);
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it("fails closed on network error", async () => {
    mockFetch.mockRejectedValue(new Error("ECONNREFUSED"));
    const r = await checkCreditsAndDeduct("a1", 5);
    expect(r.allowed).toBe(false);
    expect(r.reason).toMatch(/verify credits/i);
  });

  it("succeeds after a transient reserve failure", async () => {
    mockFetch
      .mockRejectedValueOnce(new Error("ECONNREFUSED"))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const r = await checkCreditsAndDeduct("a1", 5);
    expect(r).toEqual({ allowed: true });
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it("returns not allowed when reserve returns 402", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "Insufficient credits" }), { status: 402 })
    );
    const r = await checkCreditsAndDeduct("a1", 5);
    expect(r).toEqual({ allowed: false, reason: "Insufficient credits" });
  });
});

describe("checkAddonEnabled", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns true when platform returns enabled", async () => {
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({ enabled: true }), { status: 200 }));
    expect(await checkAddonEnabled("a1", "seo_tools")).toBe(true);
  });

  it("returns false when HTTP not ok", async () => {
    mockFetch.mockResolvedValueOnce(new Response("", { status: 404 }));
    expect(await checkAddonEnabled("a1", "seo_tools")).toBe(false);
  });

  it("returns false on fetch error", async () => {
    mockFetch.mockRejectedValueOnce(new Error("network"));
    expect(await checkAddonEnabled("a1", "google_integration")).toBe(false);
  });
});

describe("checkCampaignLimit", () => {
  beforeEach(() => vi.clearAllMocks());

  it("allows when maxCampaigns is unset", async () => {
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 200 }));
    const r = await checkCampaignLimit("a1", 5);
    expect(r.allowed).toBe(true);
  });

  it("blocks when projected count exceeds plan max", async () => {
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({ maxCampaigns: 2 }), { status: 200 }));
    const r = await checkCampaignLimit("a1", 3);
    expect(r.allowed).toBe(false);
    expect(r.reason).toMatch(/campaign limit/i);
  });

  it("blocks the first campaign when the plan allows 0", async () => {
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({ maxCampaigns: 0 }), { status: 200 }));
    const r = await checkCampaignLimit("a1", 1);
    expect(r.allowed).toBe(false);
  });
});

describe("checkPlatformConnectionLimit", () => {
  beforeEach(() => vi.clearAllMocks());

  it("blocks the first connection when the plan allows 0", async () => {
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({ maxPlatformConnections: 0 }), { status: 200 }));
    const r = await checkPlatformConnectionLimit("a1", 1);
    expect(r.allowed).toBe(false);
  });

  it("allows when the limit is unset", async () => {
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 200 }));
    const r = await checkPlatformConnectionLimit("a1", 40);
    expect(r.allowed).toBe(true);
  });
});
