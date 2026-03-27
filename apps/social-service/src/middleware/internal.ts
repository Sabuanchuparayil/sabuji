import { Request, Response, NextFunction } from "express";
import { timingSafeEqual } from "crypto";

/**
 * Guards /internal routes with a shared service token.
 * Uses constant-time comparison to prevent timing attacks.
 * Without INTERNAL_SERVICE_TOKEN, returns 503 unless dev-only ALLOW_INSECURE_INTERNAL=1.
 */
export function requireInternalToken(req: Request, res: Response, next: NextFunction): void {
  const expected = process.env.INTERNAL_SERVICE_TOKEN?.trim();

  if (!expected) {
    if (process.env.ALLOW_INSECURE_INTERNAL === "1" && process.env.NODE_ENV !== "production") {
      console.warn(
        "INTERNAL_SERVICE_TOKEN is not set; allowing internal routes because ALLOW_INSECURE_INTERNAL=1 (dev only)."
      );
      return next();
    }
    res.status(503).json({ error: "Internal routes unavailable: INTERNAL_SERVICE_TOKEN not configured" });
    return;
  }

  const provided = (req.headers["x-internal-token"] as string | undefined)?.trim();
  if (!provided || provided.length !== expected.length) {
    res.status(403).json({ error: "Invalid or missing service token" });
    return;
  }

  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (!timingSafeEqual(a, b)) {
    res.status(403).json({ error: "Invalid or missing service token" });
    return;
  }
  next();
}
