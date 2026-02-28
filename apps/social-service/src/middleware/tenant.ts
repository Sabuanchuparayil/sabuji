import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import type { JwtPayload } from "@sabuji/types";

function getJwtSecret(): string {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error("JWT_SECRET not set");
  return s;
}

export function requireAuth(req: Request & { user?: JwtPayload }, res: Response, next: NextFunction): void {
  const auth = req.headers.authorization;
  const token = auth?.replace(/^Bearer\s+/i, "") ?? (req.headers["x-access-token"] as string);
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

export function requireAgencyOrPortal(req: Request & { user?: JwtPayload }, res: Response, next: NextFunction): void {
  if (!req.user) return next();
  if (req.user.isPlatformAdmin || req.user.agencyId) return next();
  if (req.user.stakeholderClients && req.user.stakeholderClients.length > 0) return next();
  res.status(403).json({ error: "Forbidden" });
}

/** Blocks AGENCY_VIEWER from write operations. Use after requireAuth. */
export function requireWriteAccess(req: Request & { user?: JwtPayload }, res: Response, next: NextFunction): void {
  if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
  if (req.user.isPlatformAdmin) return next();
  if (req.user.agencyRole === "AGENCY_VIEWER") { res.status(403).json({ error: "Viewers cannot perform write operations" }); return; }
  next();
}

/** Permission-based access control. Checks JWT permissions array. */
export function requirePermission(...perms: string[]) {
  return (req: Request & { user?: JwtPayload }, res: Response, next: NextFunction): void => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    if (req.user.isPlatformAdmin) return next();
    const userPerms = req.user.permissions ?? [];
    const hasAll = perms.every((p) => userPerms.includes(p));
    if (!hasAll) { res.status(403).json({ error: "Insufficient permissions" }); return; }
    next();
  };
}
