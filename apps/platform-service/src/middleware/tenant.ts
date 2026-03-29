import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { timingSafeEqual } from "crypto";
import type { JwtPayload } from "@sabuji/types";

function getJwtSecret(): string {
  const s = process.env.JWT_SECRET?.trim();
  if (!s) throw new Error("JWT_SECRET not set");
  return s;
}

/**
 * Auth: JWT from Authorization header, OR internal-token + user context from BFF.
 * The BFF verifies JWT and forwards with x-internal-token + x-admin-* when the
 * Authorization header may be stripped (e.g. Railway edge).
 */
export function requireAuth(req: Request & { user?: JwtPayload }, res: Response, next: NextFunction): void {
  const internalServiceToken = process.env.INTERNAL_SERVICE_TOKEN?.trim() || undefined;
  if (internalServiceToken) {
    const internalToken = (req.headers["x-internal-token"] as string | undefined)?.trim();
    const userId = (req.headers["x-user-id"] ?? req.headers["x-admin-user-id"]) as string | undefined;

    const tokenMatch = internalToken && internalToken.length === internalServiceToken.length &&
      timingSafeEqual(Buffer.from(internalToken, "utf8"), Buffer.from(internalServiceToken, "utf8"));
    if (tokenMatch && userId) {
      const isPlatformAdmin =
        (req.headers["x-is-platform-admin"] ?? req.headers["x-admin-is-platform-admin"]) === "true";

      if (isPlatformAdmin) {
        req.user = {
          sub: userId,
          email: ((req.headers["x-user-email"] ?? req.headers["x-admin-email"]) as string) || "",
          name: ((req.headers["x-user-name"] ?? req.headers["x-admin-name"]) as string) || undefined,
          agencyId: null,
          agencyRole: "PLATFORM_ADMIN",
          isPlatformAdmin: true,
        } as JwtPayload;
        return next();
      }

      const auth = req.headers.authorization;
      const token = auth?.replace(/^Bearer\s+/i, "");
      if (token) {
        try {
          req.user = jwt.verify(token, getJwtSecret(), { algorithms: ["HS256"] }) as JwtPayload;
          return next();
        } catch { /* fall through to standard path */ }
      }

      const headerAgencyId = (req.headers["x-agency-id"] as string) || null;
      let stakeholderClients: { clientId: string; role: string }[] = [];
      try {
        const raw = req.headers["x-stakeholder-clients"] as string | undefined;
        if (raw) { const parsed = JSON.parse(raw); if (Array.isArray(parsed)) stakeholderClients = parsed; }
      } catch { /* ignore */ }
      let permissions: string[] | undefined;
      try {
        const raw = req.headers["x-user-permissions"] as string | undefined;
        if (raw) { const parsed = JSON.parse(raw); if (Array.isArray(parsed)) permissions = parsed as string[]; }
      } catch { /* ignore */ }
      req.user = {
        sub: userId,
        email: ((req.headers["x-user-email"] ?? req.headers["x-admin-email"]) as string) || "",
        name: ((req.headers["x-user-name"] ?? req.headers["x-admin-name"]) as string) || undefined,
        agencyId: headerAgencyId || null,
        agencyRole: ((req.headers["x-agency-role"]) as string) || "AGENCY_VIEWER",
        isPlatformAdmin: false,
        stakeholderClients,
        permissions,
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
    req.user = jwt.verify(token, getJwtSecret(), { algorithms: ["HS256"] }) as JwtPayload;
    next();
  } catch {
    res.status(401).json({ error: "Unauthorized" });
  }
}

export function requirePlatformAdmin(req: Request & { user?: JwtPayload }, res: Response, next: NextFunction): void {
  if (!req.user?.isPlatformAdmin || req.user.agencyRole !== "PLATFORM_ADMIN") {
    res.status(403).json({ error: "Platform admin only" });
    return;
  }
  next();
}

/** Permission-based access control. Checks JWT permissions array. */
export function requirePermission(...perms: string[]) {
  return (req: Request & { user?: JwtPayload }, res: Response, next: NextFunction): void => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    if (req.user.agencyRole === "PLATFORM_ADMIN") return next();
    const userPerms = req.user.permissions ?? [];
    const hasAll = perms.every((p) => userPerms.includes(p));
    if (!hasAll) { res.status(403).json({ error: "Insufficient permissions" }); return; }
    next();
  };
}
