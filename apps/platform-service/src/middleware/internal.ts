import { Request, Response, NextFunction } from "express";

/**
 * Guards /internal routes with a shared service token.
 * All inter-service calls must include: x-internal-token header.
 * Set INTERNAL_SERVICE_TOKEN env var on all services to the same secret.
 *
 * In production, combine this with network-level isolation (private VPC / Docker network).
 */
export function requireInternalToken(req: Request, res: Response, next: NextFunction): void {
  const expected = process.env.INTERNAL_SERVICE_TOKEN;
  if (!expected) {
    // If token is not configured, allow requests only from loopback (dev mode)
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
