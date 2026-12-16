import { describe, expect, it } from "vitest";
import { safeDashboardReturn, withReturnQuery } from "./safe-dashboard-return";

describe("safeDashboardReturn", () => {
  it("keeps dashboard paths and their query", () => {
    expect(safeDashboardReturn("/dashboard")).toBe("/dashboard");
    expect(safeDashboardReturn("/dashboard/abc/studio?tab=swipe")).toBe("/dashboard/abc/studio?tab=swipe");
  });

  it("drops fragments", () => {
    expect(safeDashboardReturn("/dashboard/studio#../admin")).toBe("/dashboard/studio");
  });

  it.each([
    "/dashboard/../admin",
    "/dashboard/%2e%2e/admin",
    "/dashboardevil",
    "//evil.com/dashboard",
    "https://evil.com/dashboard",
    "/\\evil.com",
    "dashboard/usage",
    "",
    42,
    null,
  ])("falls back for %s", (raw) => {
    expect(safeDashboardReturn(raw)).toBe("/dashboard/usage");
  });
});

describe("withReturnQuery", () => {
  it("adds or replaces the parameter", () => {
    expect(withReturnQuery("/dashboard/usage", "topup", "success")).toBe("/dashboard/usage?topup=success");
    expect(withReturnQuery("/dashboard/x?topup=cancelled&a=1", "topup", "success")).toBe(
      "/dashboard/x?topup=success&a=1",
    );
  });
});
