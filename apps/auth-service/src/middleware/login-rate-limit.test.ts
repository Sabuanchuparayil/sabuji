import { describe, it, expect, beforeEach, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { loginRateLimit, resetLoginRateLimitStore } from "./login-rate-limit";

describe("loginRateLimit", () => {
  beforeEach(() => {
    resetLoginRateLimitStore();
  });

  function mockReq(ip = "192.168.1.1"): Request {
    return {
      headers: {},
      socket: { remoteAddress: ip } as any,
    } as Request;
  }

  function mockRes(): Response {
    const res: any = {
      statusCode: 200,
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
      setHeader: vi.fn(),
    };
    return res as Response;
  }

  it("allows first request", () => {
    const next = vi.fn();
    loginRateLimit(mockReq(), mockRes(), next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("returns 429 after 10 attempts from same IP", () => {
    const req = mockReq();
    const next = vi.fn();
    for (let i = 0; i < 10; i++) {
      const res = mockRes();
      loginRateLimit(req, res, next);
    }
    const res429 = mockRes();
    loginRateLimit(req, res429, next);
    expect(res429.status).toHaveBeenCalledWith(429);
    expect(res429.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: "RATE_LIMIT_EXCEEDED" })
    );
    expect(next).toHaveBeenCalledTimes(10);
  });

  it("allows requests from different IPs independently", () => {
    const next = vi.fn();
    for (let i = 0; i < 10; i++) {
      loginRateLimit(mockReq(`1.2.3.${i}`), mockRes(), next);
    }
    expect(next).toHaveBeenCalledTimes(10);
    for (let i = 0; i < 10; i++) {
      loginRateLimit(mockReq("1.2.3.0"), mockRes(), next);
    }
    const res429 = mockRes();
    loginRateLimit(mockReq("1.2.3.0"), res429, next);
    expect(res429.status).toHaveBeenCalledWith(429);
  });
});
