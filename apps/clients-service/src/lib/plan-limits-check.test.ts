import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./internal-fetch", () => ({
  internalFetch: vi.fn(),
}));

vi.mock("./env", () => ({
  getServiceUrl: vi.fn((_k: string, fallback: string) => fallback),
}));

import { internalFetch } from "./internal-fetch";
import { checkCreditsAndDeduct, checkAddonEnabled } from "./plan-limits-check";

const mockFetch = vi.mocked(internalFetch);

describe("checkCreditsAndDeduct", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns allowed when check and deduct succeed", async () => {
    mockFetch
      .mockResolvedValueOnce(new Response(JSON.stringify({ allowed: true }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const r = await checkCreditsAndDeduct("a1", 5);
    expect(r).toEqual({ allowed: true });
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it("fails closed when credits check HTTP is not ok", async () => {
    mockFetch.mockResolvedValueOnce(new Response("", { status: 503 }));
    const r = await checkCreditsAndDeduct("a1", 5);
    expect(r.allowed).toBe(false);
    expect(r.reason).toMatch(/verify credits/i);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("fails closed on network error", async () => {
    mockFetch.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    const r = await checkCreditsAndDeduct("a1", 5);
    expect(r.allowed).toBe(false);
    expect(r.reason).toMatch(/verify credits/i);
  });

  it("returns not allowed when check says insufficient", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ allowed: false, reason: "Insufficient credits. Upgrade." }), { status: 200 })
    );
    const r = await checkCreditsAndDeduct("a1", 5);
    expect(r).toEqual({ allowed: false, reason: "Insufficient credits. Upgrade." });
  });

  it("fails when deduct returns 402", async () => {
    mockFetch
      .mockResolvedValueOnce(new Response(JSON.stringify({ allowed: true }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: "Insufficient credits" }), { status: 402 }));
    const r = await checkCreditsAndDeduct("a1", 5);
    expect(r.allowed).toBe(false);
    expect(r.reason).toBe("Insufficient credits");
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
