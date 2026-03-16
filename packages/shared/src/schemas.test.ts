import { describe, it, expect, vi } from "vitest";
import { validateRequired, validateEmail, validateLength, validatePagination, validateEnum, sanitize, checkTenantIsolation } from "./schemas";

describe("schemas", () => {
  describe("validateRequired", () => {
    it("passes when all fields present", () => {
      const result = validateRequired({ name: "Alice", email: "a@b.com" }, ["name", "email"]);
      expect(result.valid).toBe(true);
      if (result.valid) {
        expect(result.data.name).toBe("Alice");
        expect(result.data.email).toBe("a@b.com");
      }
    });

    it("trims whitespace", () => {
      const result = validateRequired({ name: "  Bob  " }, ["name"]);
      expect(result.valid).toBe(true);
      if (result.valid) expect(result.data.name).toBe("Bob");
    });

    it("fails for missing fields", () => {
      const result = validateRequired({ name: "Alice" }, ["name", "email"]);
      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.errors).toHaveLength(1);
        expect(result.errors[0].field).toBe("email");
      }
    });

    it("fails for empty string", () => {
      const result = validateRequired({ name: "" }, ["name"]);
      expect(result.valid).toBe(false);
    });

    it("fails for null/undefined", () => {
      const result = validateRequired({ name: null, email: undefined }, ["name", "email"]);
      expect(result.valid).toBe(false);
      if (!result.valid) expect(result.errors).toHaveLength(2);
    });
  });

  describe("validateEmail", () => {
    it("accepts valid emails", () => {
      expect(validateEmail("test@example.com")).toBe(true);
      expect(validateEmail("user+tag@domain.co.uk")).toBe(true);
    });

    it("rejects invalid emails", () => {
      expect(validateEmail("")).toBe(false);
      expect(validateEmail("notanemail")).toBe(false);
      expect(validateEmail("@missing.com")).toBe(false);
      expect(validateEmail("a@" + "x".repeat(320) + ".com")).toBe(false);
    });
  });

  describe("validateLength", () => {
    it("accepts within range", () => {
      expect(validateLength("hello", 1, 10)).toBe(true);
    });

    it("rejects too short", () => {
      expect(validateLength("", 1, 10)).toBe(false);
    });

    it("rejects too long", () => {
      expect(validateLength("hello world", 1, 5)).toBe(false);
    });
  });

  describe("validatePagination", () => {
    it("defaults to page 1, limit 50", () => {
      const result = validatePagination({});
      expect(result).toEqual({ page: 1, limit: 50, skip: 0 });
    });

    it("parses valid values", () => {
      const result = validatePagination({ page: "3", limit: "20" });
      expect(result).toEqual({ page: 3, limit: 20, skip: 40 });
    });

    it("clamps negative page to 1", () => {
      expect(validatePagination({ page: "-5" }).page).toBe(1);
    });

    it("clamps limit to maxLimit", () => {
      expect(validatePagination({ limit: "9999" }, 50).limit).toBe(50);
    });
  });

  describe("validateEnum", () => {
    it("accepts valid enum value", () => {
      expect(validateEnum("active", ["active", "inactive"] as const)).toBe(true);
    });

    it("rejects invalid enum value", () => {
      expect(validateEnum("deleted", ["active", "inactive"] as const)).toBe(false);
    });
  });

  describe("sanitize", () => {
    it("trims and truncates", () => {
      expect(sanitize("  hello world  ", 5)).toBe("hello");
    });

    it("removes control characters", () => {
      expect(sanitize("hello\x00world\x1F!", 20)).toBe("helloworld!");
    });
  });

  describe("checkTenantIsolation", () => {
    const middleware = checkTenantIsolation(
      (req: any) => req.resourceAgencyId,
      (req: any) => req.user?.agencyId,
      (req: any) => req.user?.isPlatformAdmin === true
    );

    it("allows platform admin regardless of agency mismatch", () => {
      const next = vi.fn();
      const req = { resourceAgencyId: "a1", user: { agencyId: "a2", isPlatformAdmin: true } };
      const res = { status: vi.fn(() => ({ json: vi.fn() })) };
      middleware(req, res, next);
      expect(next).toHaveBeenCalled();
    });

    it("allows matching agency", () => {
      const next = vi.fn();
      const req = { resourceAgencyId: "a1", user: { agencyId: "a1", isPlatformAdmin: false } };
      const res = { status: vi.fn(() => ({ json: vi.fn() })) };
      middleware(req, res, next);
      expect(next).toHaveBeenCalled();
    });

    it("blocks mismatched agency", () => {
      const next = vi.fn();
      const jsonFn = vi.fn();
      const req = { resourceAgencyId: "a1", user: { agencyId: "a2", isPlatformAdmin: false } };
      const res = { status: vi.fn(() => ({ json: jsonFn })) };
      middleware(req, res, next);
      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(403);
    });

    it("blocks when no agency on user", () => {
      const next = vi.fn();
      const jsonFn = vi.fn();
      const req = { resourceAgencyId: "a1", user: { agencyId: null, isPlatformAdmin: false } };
      const res = { status: vi.fn(() => ({ json: jsonFn })) };
      middleware(req, res, next);
      expect(next).not.toHaveBeenCalled();
    });
  });
});
