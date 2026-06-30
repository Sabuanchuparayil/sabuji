import { describe, expect, it } from "vitest";
import { resolveEncryptedTokenForRefresh } from "./connection-token-refresh";

describe("resolveEncryptedTokenForRefresh", () => {
  it("prefers refreshToken when present", () => {
    expect(
      resolveEncryptedTokenForRefresh({
        platform: "linkedin",
        accessToken: "access-enc",
        refreshToken: "refresh-enc",
      }),
    ).toBe("refresh-enc");
  });

  it("falls back to accessToken for Facebook/Meta platforms", () => {
    expect(
      resolveEncryptedTokenForRefresh({
        platform: "facebook",
        accessToken: "page-token-enc",
        refreshToken: null,
      }),
    ).toBe("page-token-enc");
  });

  it("returns null when no refresh token and not a Meta exchange platform", () => {
    expect(
      resolveEncryptedTokenForRefresh({
        platform: "linkedin",
        accessToken: "access-enc",
        refreshToken: null,
      }),
    ).toBeNull();
  });
});
