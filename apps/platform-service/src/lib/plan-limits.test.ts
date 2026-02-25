import { describe, it, expect } from "vitest";
import { checkClientLimit, checkContentLimit } from "./plan-limits";

describe("checkClientLimit", () => {
  it("allows when limit is undefined", () => {
    expect(checkClientLimit(5, undefined)).toEqual({ allowed: true });
  });

  it("allows when limit is 0 (unlimited)", () => {
    expect(checkClientLimit(100, 0)).toEqual({ allowed: true });
  });

  it("allows when current is below limit", () => {
    expect(checkClientLimit(2, 10)).toEqual({ allowed: true });
  });

  it("blocks when current equals limit", () => {
    const result = checkClientLimit(10, 10);
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("Client limit reached");
  });

  it("blocks when current exceeds limit", () => {
    const result = checkClientLimit(15, 10);
    expect(result.allowed).toBe(false);
  });
});

describe("checkContentLimit", () => {
  it("allows when limit is undefined", () => {
    expect(checkContentLimit(50, undefined)).toEqual({ allowed: true });
  });

  it("allows when limit is 0 (unlimited)", () => {
    expect(checkContentLimit(999, 0)).toEqual({ allowed: true });
  });

  it("allows when current is below limit", () => {
    expect(checkContentLimit(5, 50)).toEqual({ allowed: true });
  });

  it("blocks when current equals limit", () => {
    const result = checkContentLimit(50, 50);
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("Content limit reached");
  });

  it("blocks when current exceeds limit", () => {
    const result = checkContentLimit(55, 50);
    expect(result.allowed).toBe(false);
  });
});
