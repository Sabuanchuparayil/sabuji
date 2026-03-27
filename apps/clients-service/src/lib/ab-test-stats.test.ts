import { describe, it, expect } from "vitest";
import { metricTrials, twoProportionZScore } from "./ab-test-stats";

describe("ab-test-stats", () => {
  it("metricTrials prefers reach", () => {
    expect(metricTrials(500, 1000)).toBe(500);
    expect(metricTrials(0, 800)).toBe(800);
  });

  it("twoProportionZScore returns null for empty trials", () => {
    expect(twoProportionZScore(10, 0, 5, 100)).toBeNull();
  });

  it("detects large difference in proportions", () => {
    const z = twoProportionZScore(80, 200, 40, 200);
    expect(z).not.toBeNull();
    expect(z!).toBeGreaterThan(1.645);
  });

  it("returns null for degenerate pooled p", () => {
    expect(twoProportionZScore(0, 100, 0, 100)).toBeNull();
  });
});
