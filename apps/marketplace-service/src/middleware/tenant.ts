import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { timingSafeEqual } from "crypto";
import type { JwtPayload } from "@sabuji/types";

function getJwtSecret(): string {
  const s = process.env.JWT_SECRET?.trim();
  if (!s) throw new Error("JWT_SECRET not set");
  return s;
}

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
        if (raw) { const parsed = JSON.parse(raw); if (Array.isArray(parsed)) stakeholderClients = parsed; }
      } catch { /* ignore */ }
      let permissions: string[] | undefined;
      try {
        const raw = req.headers["x-user-permissions"] as string | undefined;
        if (raw) { const parsed = JSON.parse(raw); if (Array.isArray(parsed)) permissions = parsed as string[]; }
      } catch { /* ignore */ }
      req.user = {
        sub: userId,
        email: (req.headers["x-user-email"] as string) || "",
        name: (req.headers["x-user-name"] as string) || undefined,
        agencyId: (req.headers["x-agency-id"] as string) || null,
        agencyRole: (req.headers["x-agency-role"] as string) || "AGENCY_VIEWER",
        isPlatformAdmin: req.headers["x-is-platform-admin"] === "true",
        stakeholderClients,
        permissions,
      } as JwtPayload;
      return next();
    }
  }

  const auth = req.headers.authorization;
  const token = auth?.replace(/^Bearer\s+/i, "") ?? (req.headers["x-access-token"] as string);
  if (!token) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    req.user = jwt.verify(token, getJwtSecret(), { algorithms: ["HS256"] }) as JwtPayload;
    next();
  } catch {
    res.status(401).json({ error: "Unauthorized" });
  }
}

export function canEditAsAgency(user: JwtPayload | undefined): boolean {
  if (!user) return false;
  if (user.isPlatformAdmin) return true;
  if (!user.agencyId) return false;
  return ["AGENCY_OWNER", "AGENCY_ADMIN", "AGENCY_EDITOR"].includes(user.agencyRole as string);
}
