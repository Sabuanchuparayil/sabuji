import { Request, Response, NextFunction } from "express";

/**
 * Guards /internal routes with a shared service token.
 * In production, INTERNAL_SERVICE_TOKEN is required; loopback bypass is disabled.
 */
export function requireInternalToken(req: Request, res: Response, next: NextFunction): void {
  const expected = process.env.INTERNAL_SERVICE_TOKEN;
  const isProduction = process.env.NODE_ENV === "production";

  if (!expected) {
    if (isProduction) {
      res.status(503).json({ error: "Internal routes unavailable: INTERNAL_SERVICE_TOKEN not configured" });
      return;
    }
    // Dev only: allow loopback when token not configured
    const ip = req.ip ?? req.socket.remoteAddress ?? "";
    if (ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1") {
      return next();
    }
    res.status(403).json({ error: "Internal routes are not accessible" });
    return;
  }

  const provided = req.headers["x-internal-token"] as string | undefined;
  if (provided !== expected) {
    res.status(403).json({ error: "Invalid or missing service token" });
    return;
  }
  next();
}
