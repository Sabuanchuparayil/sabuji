import { describe, expect, it } from "vitest";
import { isFreePlan, isSamePlan, normalizePlanDisplayName, planDisplayName } from "./plan-names";

describe("planDisplayName", () => {
  it("maps live slugs to the agency names", () => {
    expect(planDisplayName("free")).toBe("Launch");
    expect(planDisplayName("starter")).toBe("Solo");
    expect(planDisplayName("pro")).toBe("Team");
    expect(planDisplayName("enterprise")).toBe("Enterprise");
  });

  it("never shows a business plan name for an agency plan", () => {
    for (const slug of ["free", "starter", "pro", "enterprise", "launch", "scale"]) {
      expect(["Free", "Growth", "Scale", "Pro"]).not.toContain(planDisplayName(slug));
    }
  });

  it("handles missing and unknown slugs", () => {
    expect(planDisplayName(null)).toBe("Launch");
    expect(planDisplayName(" PRO ")).toBe("Team");
    expect(planDisplayName("custom")).toBe("Custom");
  });
});

describe("normalizePlanDisplayName", () => {
  it("replaces old default names but keeps admin edits", () => {
    expect(normalizePlanDisplayName("pro", "Pro")).toBe("Team");
    expect(normalizePlanDisplayName("starter", "Starter")).toBe("Solo");
    expect(normalizePlanDisplayName("pro", "Agency Pro Plus")).toBe("Agency Pro Plus");
    expect(normalizePlanDisplayName("enterprise", "")).toBe("Enterprise");
  });
});

describe("isSamePlan", () => {
  it("treats the stored launch slug and the free plan row as one plan", () => {
    expect(isSamePlan("launch", "free")).toBe(true);
    expect(isSamePlan("Free", "")).toBe(true);
    expect(isSamePlan("starter", "pro")).toBe(false);
    expect(isFreePlan("launch")).toBe(true);
    expect(isFreePlan("starter")).toBe(false);
  });
});
