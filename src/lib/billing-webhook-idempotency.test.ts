import { describe, expect, it, vi } from "vitest";
import {
  checkStripeWebhookIdempotency,
  markStripeWebhookProcessed,
  parseIdempotencyCheckResponse,
} from "./billing-webhook-idempotency";

describe("parseIdempotencyCheckResponse", () => {
  it("returns duplicate when platform says duplicate", () => {
    expect(parseIdempotencyCheckResponse(200, { duplicate: true })).toBe("duplicate");
  });

  it("returns new for first-seen events", () => {
    expect(parseIdempotencyCheckResponse(200, { duplicate: false })).toBe("new");
  });

  it("returns error on non-200", () => {
    expect(parseIdempotencyCheckResponse(503, null)).toBe("error");
  });
});

describe("checkStripeWebhookIdempotency", () => {
  it("returns error when platform is unreachable", async () => {
    const fetchFn = vi.fn().mockRejectedValue(new Error("network"));
    const status = await checkStripeWebhookIdempotency("evt_1", {
      platformUrl: "https://platform.example",
      fetchFn,
    });
    expect(status).toBe("error");
  });

  it("returns duplicate when platform reports duplicate", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ duplicate: true }),
    });
    const status = await checkStripeWebhookIdempotency("evt_2", {
      platformUrl: "https://platform.example",
      fetchFn,
    });
    expect(status).toBe("duplicate");
  });
});

describe("markStripeWebhookProcessed", () => {
  it("returns false when mark call fails", async () => {
    const fetchFn = vi.fn().mockResolvedValue({ ok: false });
    const ok = await markStripeWebhookProcessed("evt_3", "checkout.session.completed", {
      platformUrl: "https://platform.example",
      fetchFn,
    });
    expect(ok).toBe(false);
  });
});
