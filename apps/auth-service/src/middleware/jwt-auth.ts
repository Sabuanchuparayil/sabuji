import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import type { JwtPayload } from "@sabuji/types";
import { isTokenDenied } from "../lib/token-denylist";

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) throw new Error("JWT_SECRET not set");
  return secret;
}

/**
 * Express 4 does not await async middleware — if we returned a Promise
 * directly, `next()` would be called before the denylist lookup finishes.
 * We call the async body ourselves and forward errors to `next`.
 */
export function requireAuth(
  req: Request & { user?: JwtPayload },
  res: Response,
  next: NextFunction
): void {
  const auth = req.headers.authorization;
  const token = auth?.replace(/^Bearer\s+/i, "");
  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  let decoded: JwtPayload & { jti?: string };
  try {
    decoded = jwt.verify(token, getJwtSecret(), { algorithms: ["HS256"] }) as JwtPayload & { jti?: string };
  } catch {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  if (!decoded.jti) {
    req.user = decoded;
    next();
    return;
  }

  isTokenDenied(decoded.jti)
    .then((denied) => {
      if (denied) {
        res.status(401).json({ error: "Unauthorized" });
      } else {
        req.user = decoded;
        next();
      }
    })
    .catch(() => {
      // Fail open: if the denylist is unreachable/missing, allow the request
      req.user = decoded;
      next();
    });
}

/** Only users with platform-level role PLATFORM_ADMIN (full admin). */
export function requireJwtPlatformAdmin(
  req: Request & { user?: JwtPayload },
  res: Response,
  next: NextFunction
): void {
  const u = req.user;
  if (!u || u.agencyId != null) {
    res.status(403).json({ error: "Platform administrator only" });
    return;
  }
  if (u.agencyRole !== "PLATFORM_ADMIN") {
    res.status(403).json({ error: "Platform administrator only" });
    return;
  }
  next();
}
