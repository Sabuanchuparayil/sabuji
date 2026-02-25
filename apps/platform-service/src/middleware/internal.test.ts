import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { requireInternalToken } from "./internal";

describe("requireInternalToken", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.stubEnv("NODE_ENV", "development");
  });

  function mockReq(
    headers: Record<string, string> = {},
    ip = "192.168.1.1"
  ): Request {
    return {
      headers,
      ip,
      socket: { remoteAddress: ip },
    } as unknown as Request;
  }

  function mockRes(): Response {
    const res: any = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };
    return res as Response;
  }

  it("allows requests in dev mode when no token configured (with console warning)", () => {
    vi.stubEnv("INTERNAL_SERVICE_TOKEN", "");
    const next = vi.fn();
    const res = mockRes();
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    requireInternalToken(mockReq({}, "127.0.0.1"), res, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it("allows any IP in dev mode when no token configured (with console warning)", () => {
    vi.stubEnv("INTERNAL_SERVICE_TOKEN", "");
    const next = vi.fn();
    const res = mockRes();
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    requireInternalToken(mockReq({}, "10.0.0.1"), res, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it("returns 503 in production when no token configured", () => {
    vi.stubEnv("INTERNAL_SERVICE_TOKEN", "");
    vi.stubEnv("NODE_ENV", "production");
    const next = vi.fn();
    const res = mockRes();
    requireInternalToken(mockReq(), res, next);
    expect(res.status).toHaveBeenCalledWith(503);
    expect(next).not.toHaveBeenCalled();
  });

  it("returns 403 when token does not match", () => {
    vi.stubEnv("INTERNAL_SERVICE_TOKEN", "correct-token");
    const next = vi.fn();
    const res = mockRes();
    requireInternalToken(
      mockReq({ "x-internal-token": "wrong-token" }),
      res,
      next
    );
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("returns 403 when token header is missing", () => {
    vi.stubEnv("INTERNAL_SERVICE_TOKEN", "correct-token");
    const next = vi.fn();
    const res = mockRes();
    requireInternalToken(mockReq(), res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("calls next when token matches", () => {
    vi.stubEnv("INTERNAL_SERVICE_TOKEN", "correct-token");
    const next: NextFunction = vi.fn();
    const res = mockRes();
    requireInternalToken(
      mockReq({ "x-internal-token": "correct-token" }),
      res,
      next
    );
    expect(next).toHaveBeenCalledTimes(1);
  });
});
