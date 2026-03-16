import { describe, it, expect, vi } from "vitest";
import { createAppError, sendError, ErrorCodes } from "./errors";

describe("errors", () => {
  describe("createAppError", () => {
    it("creates error with default message", () => {
      const err = createAppError("UNAUTHORIZED");
      expect(err).toEqual({ code: "UNAUTHORIZED", status: 401, message: "Authentication required", details: undefined });
    });

    it("allows overriding message", () => {
      const err = createAppError("VALIDATION_ERROR", { message: "Email is invalid" });
      expect(err.message).toBe("Email is invalid");
      expect(err.status).toBe(400);
      expect(err.code).toBe("VALIDATION_ERROR");
    });

    it("includes details when provided", () => {
      const err = createAppError("MISSING_FIELD", { details: { field: "email" } });
      expect(err.details).toEqual({ field: "email" });
    });
  });

  describe("sendError", () => {
    it("sends correct status and JSON body", () => {
      const jsonFn = vi.fn();
      const res = { status: vi.fn(() => ({ json: jsonFn })) };
      sendError(res, "FORBIDDEN");
      expect(res.status).toHaveBeenCalledWith(403);
      expect(jsonFn).toHaveBeenCalledWith({
        error: "Insufficient permissions",
        code: "FORBIDDEN",
        details: undefined,
      });
    });

    it("includes custom message and details", () => {
      const jsonFn = vi.fn();
      const res = { status: vi.fn(() => ({ json: jsonFn })) };
      sendError(res, "RATE_LIMITED", { message: "Slow down", details: { retryAfter: 60 } });
      expect(res.status).toHaveBeenCalledWith(429);
      expect(jsonFn).toHaveBeenCalledWith({
        error: "Slow down",
        code: "RATE_LIMITED",
        details: { retryAfter: 60 },
      });
    });
  });

  describe("ErrorCodes", () => {
    it("has unique codes", () => {
      const codes = Object.values(ErrorCodes).map((e) => e.code);
      expect(new Set(codes).size).toBe(codes.length);
    });

    it("has valid HTTP status codes", () => {
      for (const err of Object.values(ErrorCodes)) {
        expect(err.status).toBeGreaterThanOrEqual(400);
        expect(err.status).toBeLessThanOrEqual(599);
      }
    });
  });
});
