import type { Request, Response, NextFunction } from "express";

/**
 * Express middleware that aborts the request if it doesn't complete within `ms`.
 * Responds with 408 Request Timeout and destroys the socket to prevent
 * downstream handlers from writing to a closed response.
 *
 * Routes can override by calling `extendRequestTimeout(req, newMs)` before the
 * timer fires — the original timer is cleared and replaced.
 */
export function requestTimeout(ms = 30_000) {
  return (req: Request, res: Response, next: NextFunction): void => {
    let timer: ReturnType<typeof setTimeout> | null = setTimeout(() => {
      if (!res.headersSent) {
        res.status(408).json({ error: "Request timeout" });
      }
      req.destroy();
    }, ms);

    const cleanup = () => {
      if (timer) { clearTimeout(timer); timer = null; }
    };
    res.on("finish", cleanup);
    res.on("close", cleanup);

    (req as any).__requestTimeoutCleanup = cleanup;
    (req as any).__requestTimeoutReplace = (newMs: number) => {
      cleanup();
      timer = setTimeout(() => {
        if (!res.headersSent) {
          res.status(408).json({ error: "Request timeout" });
        }
        req.destroy();
      }, newMs);
      const newCleanup = () => { if (timer) { clearTimeout(timer); timer = null; } };
      res.on("finish", newCleanup);
      res.on("close", newCleanup);
    };

    next();
  };
}

/**
 * Call inside a route handler to extend (replace) the request timeout.
 * Must be called before the original timer fires.
 */
export function extendRequestTimeout(req: Request, ms: number): void {
  const replaceFn = (req as any).__requestTimeoutReplace;
  if (typeof replaceFn === "function") replaceFn(ms);
}
