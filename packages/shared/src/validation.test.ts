import { describe, it, expect } from "vitest";
import { isValidEmail, isValidUrl, isValidTimezone, isValidCurrency, sanitizeString, parsePaginationParams } from "./validation";

describe("validation", () => {
  describe("isValidEmail", () => {
    it("accepts standard emails", () => {
      expect(isValidEmail("user@example.com")).toBe(true);
      expect(isValidEmail("first.last@domain.co")).toBe(true);
    });

    it("rejects invalid emails", () => {
      expect(isValidEmail("")).toBe(false);
      expect(isValidEmail("not-an-email")).toBe(false);
      expect(isValidEmail("@domain.com")).toBe(false);
      expect(isValidEmail("user@")).toBe(false);
    });

    it("rejects emails exceeding 320 chars", () => {
      expect(isValidEmail("a".repeat(310) + "@example.com")).toBe(false);
    });
  });

  describe("isValidUrl", () => {
    it("accepts http/https URLs", () => {
      expect(isValidUrl("https://example.com")).toBe(true);
      expect(isValidUrl("http://localhost:3000")).toBe(true);
    });

    it("rejects non-http URLs", () => {
      expect(isValidUrl("ftp://example.com")).toBe(false);
      expect(isValidUrl("not-a-url")).toBe(false);
      expect(isValidUrl("")).toBe(false);
    });

    it("rejects URLs exceeding 2048 chars", () => {
      expect(isValidUrl("https://example.com/" + "a".repeat(2048))).toBe(false);
    });
  });

  describe("isValidTimezone", () => {
    it("accepts valid timezones", () => {
      expect(isValidTimezone("UTC")).toBe(true);
      expect(isValidTimezone("America/New_York")).toBe(true);
      expect(isValidTimezone("Asia/Dubai")).toBe(true);
    });

    it("rejects invalid timezones", () => {
      expect(isValidTimezone("InvalidTZ")).toBe(false);
      expect(isValidTimezone("")).toBe(false);
    });
  });

  describe("isValidCurrency", () => {
    it("accepts supported currencies", () => {
      expect(isValidCurrency("USD")).toBe(true);
      expect(isValidCurrency("inr")).toBe(true);
      expect(isValidCurrency("AED")).toBe(true);
    });

    it("rejects unsupported currencies", () => {
      expect(isValidCurrency("XYZ")).toBe(false);
      expect(isValidCurrency("")).toBe(false);
    });
  });

  describe("sanitizeString", () => {
    it("trims and truncates", () => {
      expect(sanitizeString("  hello  ", 10)).toBe("hello");
      expect(sanitizeString("long string here", 4)).toBe("long");
    });
  });

  describe("parsePaginationParams", () => {
    it("returns defaults for empty query", () => {
      expect(parsePaginationParams({})).toEqual({ page: 1, limit: 50, skip: 0 });
    });

    it("parses and clamps values", () => {
      expect(parsePaginationParams({ page: "2", limit: "10" })).toEqual({ page: 2, limit: 10, skip: 10 });
      expect(parsePaginationParams({ page: "-1", limit: "9999" })).toEqual({ page: 1, limit: 100, skip: 0 });
    });

    it("respects custom defaults", () => {
      expect(parsePaginationParams({}, { limit: 20, maxLimit: 30 })).toEqual({ page: 1, limit: 20, skip: 0 });
      expect(parsePaginationParams({ limit: "50" }, { maxLimit: 30 })).toEqual({ page: 1, limit: 30, skip: 0 });
    });
  });
});
