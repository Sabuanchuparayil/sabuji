import { describe, expect, it } from "vitest";
import { getSafeCallbackUrl, resolveLoginCallbackParam } from "./safe-callback-url";

describe("resolveLoginCallbackParam", () => {
  it("prefers callbackUrl and accepts next as a fallback", () => {
    expect(
      resolveLoginCallbackParam((key) => (key === "callbackUrl" ? "/pricing?buyPack=starter_pack" : null)),
    ).toBe("/pricing?buyPack=starter_pack");
    expect(
      resolveLoginCallbackParam((key) => (key === "next" ? "/?buyPack=growth_pack" : null)),
    ).toBe("/?buyPack=growth_pack");
  });

  it("rejects API checkout URLs so login cannot open-redirect into /api", () => {
    expect(
      getSafeCallbackUrl("/api/billing/checkout-session?packId=starter_pack"),
    ).toBe("/dashboard");
  });
});
