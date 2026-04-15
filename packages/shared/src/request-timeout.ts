import type { Request, Response, NextFunction } from "express";

/**
 * Express middleware that aborts the request if it doesn't complete within `ms`.
 * Responds with 408 Request Timeout to prevent indefinite hangs.
 */
export function requestTimeout(ms = 30_000) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const timer = setTimeout(() => {
      if (!res.headersSent) {
        res.status(408).json({ error: "Request timeout" });
      }
    }, ms);

    const cleanup = () => clearTimeout(timer);
    res.on("finish", cleanup);
    res.on("close", cleanup);

    next();
  };
}
