import { describe, expect, it } from "vitest";
import { agencySignupUrl } from "./signup-url";

describe("agencySignupUrl", () => {
  it("returns the bare signup path without attribution", () => {
    expect(agencySignupUrl()).toBe("/auth/signup");
    expect(agencySignupUrl({ ref: "  ", scanId: "" })).toBe("/auth/signup");
  });

  it("keeps referral, email and scan attribution but never adds an offer coupon", () => {
    const url = agencySignupUrl({ ref: "acme", email: "a@b.co", scanId: "scan_1" });
    expect(url).toBe("/auth/signup?ref=acme&email=a%40b.co&scanId=scan_1");
    expect(url).not.toContain("coupon");
    expect(url).not.toContain("plan=");
  });
});
