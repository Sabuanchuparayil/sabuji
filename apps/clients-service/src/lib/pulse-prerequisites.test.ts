import { describe, it, expect } from "vitest";
import { canRunPulseCheck, hasConfiguredWebsite, PULSE_PREREQUISITES_MESSAGE } from "./pulse-prerequisites";

describe("pulse-prerequisites", () => {
  it("rejects archived clients", () => {
    const r = canRunPulseCheck({
      websiteUrl: "https://example.com",
      lifecycleStatus: "archived",
      socialHandles: [],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/archived/i);
  });

  it("requires website or social when active", () => {
    expect(canRunPulseCheck({ websiteUrl: null, socialHandles: [] }).ok).toBe(false);
    const r = canRunPulseCheck({ websiteUrl: null, socialHandles: [] });
    if (!r.ok) expect(r.error).toBe(PULSE_PREREQUISITES_MESSAGE);
  });

  it("allows valid external website", () => {
    expect(hasConfiguredWebsite("https://example.com")).toBe(true);
    expect(hasConfiguredWebsite("")).toBe(false);
  });

  it("allows social handles without website", () => {
    expect(
      canRunPulseCheck({
        websiteUrl: null,
        socialHandles: [{ handle: "@acme", profileUrl: null }],
      }).ok
    ).toBe(true);
  });

  it("allows connected platform account handle", () => {
    expect(
      canRunPulseCheck({
        websiteUrl: null,
        socialHandles: [],
        connectedPlatforms: [{ accountHandle: "acme_shop" }],
      }).ok
    ).toBe(true);
  });
});
