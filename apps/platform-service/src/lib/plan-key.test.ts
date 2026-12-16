import { describe, expect, it } from "vitest";
import { isFreePlanKey, normalizePlanKey, planLookupKeys } from "./plan-key";

describe("plan keys", () => {
  it("defaults blank plans to launch and lowercases", () => {
    expect(normalizePlanKey(undefined)).toBe("launch");
    expect(normalizePlanKey("  Starter ")).toBe("starter");
  });

  it("looks up the free PlanLimit row for agencies stored as launch", () => {
    expect(planLookupKeys("launch")).toEqual(["launch", "free"]);
    expect(planLookupKeys("free")).toEqual(["launch", "free"]);
    expect(planLookupKeys(null)).toEqual(["launch", "free"]);
  });

  it("looks up paid plans by their own slug only", () => {
    expect(planLookupKeys("pro")).toEqual(["pro"]);
    expect(isFreePlanKey("pro")).toBe(false);
    expect(isFreePlanKey("FREE")).toBe(true);
  });
});
