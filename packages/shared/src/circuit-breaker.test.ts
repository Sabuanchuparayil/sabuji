import { describe, it, expect, vi, beforeEach } from "vitest";
import { CircuitBreaker } from "./circuit-breaker";

describe("CircuitBreaker", () => {
  let cb: CircuitBreaker;

  beforeEach(() => {
    cb = new CircuitBreaker("test", {
      failureThreshold: 3,
      resetTimeoutMs: 100,
    });
  });

  it("starts in closed state", () => {
    expect(cb.getState()).toBe("closed");
  });

  it("passes through successful calls", async () => {
    const result = await cb.exec(async () => 42);
    expect(result).toBe(42);
    expect(cb.getState()).toBe("closed");
  });

  it("opens after threshold failures", async () => {
    const fail = async () => {
      throw new Error("fail");
    };

    for (let i = 0; i < 3; i++) {
      await expect(cb.exec(fail)).rejects.toThrow("fail");
    }

    expect(cb.getState()).toBe("open");
    await expect(cb.exec(async () => 1)).rejects.toThrow("Circuit breaker");
  });

  it("transitions to half-open after reset timeout", async () => {
    const fail = async () => {
      throw new Error("fail");
    };

    for (let i = 0; i < 3; i++) {
      await expect(cb.exec(fail)).rejects.toThrow();
    }
    expect(cb.getState()).toBe("open");

    await new Promise((r) => setTimeout(r, 150));

    const result = await cb.exec(async () => "recovered");
    expect(result).toBe("recovered");
    expect(cb.getState()).toBe("closed");
  });

  it("re-opens if half-open attempt fails", async () => {
    const fail = async () => {
      throw new Error("fail");
    };

    for (let i = 0; i < 3; i++) {
      await expect(cb.exec(fail)).rejects.toThrow();
    }

    await new Promise((r) => setTimeout(r, 150));

    await expect(cb.exec(fail)).rejects.toThrow("fail");
    expect(cb.getState()).toBe("open");
  });

  it("resets failure count on success", async () => {
    const fail = async () => {
      throw new Error("fail");
    };

    await expect(cb.exec(fail)).rejects.toThrow();
    await expect(cb.exec(fail)).rejects.toThrow();
    await cb.exec(async () => "ok");
    expect(cb.getState()).toBe("closed");

    await expect(cb.exec(fail)).rejects.toThrow();
    await expect(cb.exec(fail)).rejects.toThrow();
    expect(cb.getState()).toBe("closed");
  });
});
