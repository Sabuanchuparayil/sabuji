import { describe, expect, it } from "vitest";
import { messageFromApi } from "./errors";
import { purchaseIntentFromCallback, purchaseLoginMessage } from "./billing-checkout-links";

describe("messageFromApi", () => {
  it("does not surface raw Unauthorized for 401 billing failures", () => {
    expect(messageFromApi(401, "Unauthorized")).toBe("Please sign in to continue.");
    expect(messageFromApi(401, "Invalid session")).toBe("Please sign in to continue.");
    expect(messageFromApi(401, null)).toBe("Session expired. Please sign in again.");
  });
});

describe("purchase login copy", () => {
  it("explains add-on checkout instead of an auth error", () => {
    expect(purchaseIntentFromCallback("/?buyAddon=seo_tools")).toBe("addon");
    expect(purchaseLoginMessage("addon")).toMatch(/add this feature/i);
    expect(purchaseLoginMessage("addon")).not.toMatch(/unauthorized/i);
  });
});
