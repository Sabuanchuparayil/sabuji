import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import type { JwtPayload } from "@sabuji/types";

const JWT_SECRET = process.env.JWT_SECRET!;
const INTERNAL_TOKEN = process.env.INTERNAL_SERVICE_TOKEN;

/**
 * Auth: JWT from Authorization header, OR internal-token + user context from BFF.
 * The BFF verifies JWT and forwards with x-internal-token + x-admin-* when the
 * Authorization header may be stripped (e.g. Railway edge).
 */
export function requireAuth(req: Request & { user?: JwtPayload }, res: Response, next: NextFunction): void {
  // Path 1: BFF forwards with internal token + user context (bypasses JWT in transit)
  if (INTERNAL_TOKEN) {
    const internalToken = req.headers["x-internal-token"] as string | undefined;
    const adminUserId = req.headers["x-admin-user-id"] as string | undefined;
    const adminIsPlatformAdmin = req.headers["x-admin-is-platform-admin"];

    if (internalToken === INTERNAL_TOKEN && adminUserId && adminIsPlatformAdmin === "true") {
      req.user = {
        sub: adminUserId,
        email: (req.headers["x-admin-email"] as string) || "",
        name: (req.headers["x-admin-name"] as string) || undefined,
        agencyId: null,
        agencyRole: "PLATFORM_ADMIN",
        isPlatformAdmin: true,
      } as JwtPayload;
      return next();
    }
  }

  // Path 2: Standard JWT from Authorization header
  const auth = req.headers.authorization;
  const token = auth?.replace(/^Bearer\s+/i, "");
  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    req.user = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] }) as JwtPayload;
    next();
  } catch {
    res.status(401).json({ error: "Unauthorized" });
  }
}

export function requirePlatformAdmin(req: Request & { user?: JwtPayload }, res: Response, next: NextFunction): void {
  if (!req.user?.isPlatformAdmin) {
    res.status(403).json({ error: "Platform admin only" });
    return;
  }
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
