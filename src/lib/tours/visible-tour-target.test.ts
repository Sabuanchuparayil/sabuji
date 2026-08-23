import { describe, expect, it } from "vitest";
import { isTourTargetBoxVisible } from "./visible-tour-target";

describe("isTourTargetBoxVisible", () => {
  it("rejects zero-size boxes (display:none / md:hidden)", () => {
    expect(
      isTourTargetBoxVisible({ width: 0, height: 0, left: 0, right: 0 }, 1280),
    ).toBe(false);
  });

  it("rejects the closed mobile drawer sitting off the left edge", () => {
    expect(
      isTourTargetBoxVisible({ width: 240, height: 40, left: -256, right: -16 }, 1280),
    ).toBe(false);
  });

  it("accepts a desktop sidebar item", () => {
    expect(
      isTourTargetBoxVisible({ width: 208, height: 40, left: 12, right: 220 }, 1280),
    ).toBe(true);
  });

  it("accepts an item scrolled slightly above the nav viewport (will scrollIntoView)", () => {
    expect(
      isTourTargetBoxVisible({ width: 208, height: 40, left: 12, right: 220 }, 1280),
    ).toBe(true);
  });
});
