import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import type { JwtPayload } from "@sabuji/types";

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) throw new Error("JWT_SECRET not set");
  return secret;
}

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
  try {
    req.user = jwt.verify(token, getJwtSecret(), { algorithms: ["HS256"] }) as JwtPayload;
    next();
  } catch {
    res.status(401).json({ error: "Unauthorized" });
  }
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
