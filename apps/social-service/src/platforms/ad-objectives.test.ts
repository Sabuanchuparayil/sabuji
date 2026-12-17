import { describe, expect, it } from "vitest";
import { mapAdObjective } from "./ad-objectives";

describe("mapAdObjective", () => {
  it("maps dashboard objectives to Meta outcome types", () => {
    expect(mapAdObjective("facebook", "awareness")).toBe("OUTCOME_AWARENESS");
    expect(mapAdObjective("instagram", "sales")).toBe("OUTCOME_SALES");
  });

  it("maps Google objectives to Search campaigns", () => {
    expect(mapAdObjective("google_ads", "conversions")).toBe("SEARCH");
  });

  it("maps TikTok objectives to Marketing API objective types", () => {
    expect(mapAdObjective("tiktok_ads", "leads")).toBe("LEAD_GENERATION");
  });

  it("leaves native values unchanged", () => {
    expect(mapAdObjective("facebook", "OUTCOME_TRAFFIC")).toBe("OUTCOME_TRAFFIC");
  });
});
