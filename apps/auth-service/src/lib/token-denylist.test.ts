import { describe, expect, it, vi, beforeEach } from "vitest";

const { findUnique } = vi.hoisted(() => ({
  findUnique: vi.fn(),
}));

vi.mock("./db", () => ({
  prisma: {
    tokenDenylist: { findUnique },
  },
}));

import { isTokenDenied } from "./token-denylist";

describe("isTokenDenied", () => {
  beforeEach(() => {
    findUnique.mockReset();
  });

  it("returns true when jti is in denylist", async () => {
    findUnique.mockResolvedValue({ jti: "abc", userId: "u1" });
    await expect(isTokenDenied("abc")).resolves.toBe(true);
  });

  it("returns false when jti is not denied", async () => {
    findUnique.mockResolvedValue(null);
    await expect(isTokenDenied("missing")).resolves.toBe(false);
  });
});
