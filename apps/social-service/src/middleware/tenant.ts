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
 * JWT from Authorization, or BFF-verified context via x-internal-token + x-user-* headers
 * (Railway/proxies sometimes strip Authorization between BFF and upstream).
 */
export function requireAuth(req: Request & { user?: JwtPayload }, res: Response, next: NextFunction): void {
  const INTERNAL_TOKEN = process.env.INTERNAL_SERVICE_TOKEN?.trim() || undefined;
  if (INTERNAL_TOKEN) {
    const internalToken = (req.headers["x-internal-token"] as string | undefined)?.trim();
    const userId = req.headers["x-user-id"] as string | undefined;
    const tokenMatch = internalToken && internalToken.length === INTERNAL_TOKEN.length &&
      timingSafeEqual(Buffer.from(internalToken, "utf8"), Buffer.from(INTERNAL_TOKEN, "utf8"));
    if (tokenMatch && userId) {
      let stakeholderClients: { clientId: string; role: string }[] = [];
      try {
        const raw = req.headers["x-stakeholder-clients"] as string | undefined;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) stakeholderClients = parsed;
        }
      } catch {
        /* ignore */
      }
      let permissions: string[] | undefined;
      try {
        const raw = req.headers["x-user-permissions"] as string | undefined;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) permissions = parsed as string[];
        }
      } catch {
        /* ignore */
      }
      const roleHeader = (req.headers["x-agency-role"] as string) || "AGENCY_VIEWER";
      req.user = {
        sub: userId,
        email: (req.headers["x-user-email"] as string) || "",
        name: (req.headers["x-user-name"] as string) || undefined,
        agencyId: (req.headers["x-agency-id"] as string) || null,
        agencyRole: roleHeader as JwtPayload["agencyRole"],
        isPlatformAdmin: req.headers["x-is-platform-admin"] === "true",
        stakeholderClients,
        permissions,
      } as JwtPayload;
      return next();
    }
  }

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
    if (req.user.agencyRole === "PLATFORM_ADMIN") return next();
    const userPerms = req.user.permissions ?? [];
    const hasAll = perms.every((p) => userPerms.includes(p));
    if (!hasAll) { res.status(403).json({ error: "Insufficient permissions" }); return; }
    next();
  };
}
