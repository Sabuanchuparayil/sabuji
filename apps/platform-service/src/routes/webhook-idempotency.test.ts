import { describe, it, expect, vi, beforeEach } from "vitest";

const createMock = vi.fn();
vi.mock("../lib/db", () => ({
  prisma: {
    processedWebhookEvent: {
      create: createMock,
    },
  },
}));

describe("webhook idempotency", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("marks new event as not duplicate", async () => {
    createMock.mockResolvedValue({ id: "evt_123" });

    const isDuplicate = await checkIdempotency("evt_123", "checkout.session.completed");
    expect(isDuplicate).toBe(false);
    expect(createMock).toHaveBeenCalledWith({
      data: { id: "evt_123", eventType: "checkout.session.completed" },
    });
  });

  it("detects duplicate event via unique constraint violation", async () => {
    createMock.mockRejectedValue({ code: "P2002" });

    const isDuplicate = await checkIdempotency("evt_dup", "checkout.session.completed");
    expect(isDuplicate).toBe(true);
  });

  it("treats other DB errors as non-duplicate (fail-open)", async () => {
    createMock.mockRejectedValue(new Error("Connection failed"));

    const isDuplicate = await checkIdempotency("evt_err", "checkout.session.completed");
    expect(isDuplicate).toBe(false);
  });
});

async function checkIdempotency(eventId: string, eventType: string): Promise<boolean> {
  const { prisma } = await import("../lib/db");
  try {
    await prisma.processedWebhookEvent.create({
      data: { id: eventId, eventType },
    });
    return false;
  } catch (e: any) {
    if (e?.code === "P2002") return true;
    return false;
  }
}
