import { describe, expect, it } from "vitest";
import { includedCreditsForPlan, startingCreditsForPlan } from "./plan-credits";

describe("includedCreditsForPlan", () => {
  it("grants Launch the advertised 25 credits", () => {
    expect(includedCreditsForPlan("launch")).toBe(25);
  });

  it("defaults missing/blank plan to Launch", () => {
    expect(includedCreditsForPlan(undefined)).toBe(25);
    expect(includedCreditsForPlan("")).toBe(25);
  });

  it("covers every live plan slug, including the free row and Solo", () => {
    expect(includedCreditsForPlan("free")).toBe(25);
    expect(includedCreditsForPlan("starter")).toBe(100);
    expect(includedCreditsForPlan("pro")).toBe(200);
  });

  it("is case-insensitive", () => {
    expect(includedCreditsForPlan("Pro")).toBe(200);
  });

  it("does not invent a wallet for enterprise (unlimited via creditExempt)", () => {
    expect(includedCreditsForPlan("enterprise")).toBe(0);
  });
});

describe("startingCreditsForPlan", () => {
  it("adds coupon bonus on top of plan inclusion", () => {
    expect(startingCreditsForPlan("launch", 50)).toBe(75);
  });

  it("ignores negative bonus", () => {
    expect(startingCreditsForPlan("launch", -10)).toBe(25);
  });
});
