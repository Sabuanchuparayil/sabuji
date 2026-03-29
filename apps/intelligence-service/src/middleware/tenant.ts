import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { timingSafeEqual } from "crypto";

interface AuthPayload {
  sub?: string;
  email?: string;
  name?: string;
  agencyId?: string | null;
  agencyRole?: string;
  isPlatformAdmin?: boolean;
}

function getJwtSecret(): string {
  const s = process.env.JWT_SECRET?.trim();
  if (!s) throw new Error("JWT_SECRET not set");
  return s;
}

export function requireAuth(req: Request & { user?: AuthPayload }, res: Response, next: NextFunction): void {
  const INTERNAL_TOKEN = process.env.INTERNAL_SERVICE_TOKEN?.trim() || undefined;
  if (INTERNAL_TOKEN) {
    const internalToken = (req.headers["x-internal-token"] as string | undefined)?.trim();
    const userId = req.headers["x-user-id"] as string | undefined;
    const tokenMatch = internalToken && internalToken.length === INTERNAL_TOKEN.length &&
      timingSafeEqual(Buffer.from(internalToken, "utf8"), Buffer.from(INTERNAL_TOKEN, "utf8"));
    if (tokenMatch && userId) {
      req.user = {
        sub: userId,
        email: (req.headers["x-user-email"] as string) || "",
        name: (req.headers["x-user-name"] as string) || undefined,
        agencyId: (req.headers["x-agency-id"] as string) || null,
        agencyRole: (req.headers["x-agency-role"] as string) || "AGENCY_VIEWER",
        isPlatformAdmin: req.headers["x-is-platform-admin"] === "true",
      };
      return next();
    }
    if (internalToken) {
      console.warn("[requireAuth] internal-token present but mismatch");
    }
  }

  const auth = req.headers.authorization;
  const token = auth?.replace(/^Bearer\s+/i, "") ?? (req.headers["x-access-token"] as string);
  if (!token) {
    console.warn("[requireAuth] no token at all. hasAuthHeader:", !!auth, "hasInternalToken:", !!req.headers["x-internal-token"]);
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    req.user = jwt.verify(token, getJwtSecret(), { algorithms: ["HS256"] }) as AuthPayload;
    next();
  } catch (err) {
    console.warn("[requireAuth] jwt.verify failed:", err instanceof Error ? err.message : err);
    res.status(401).json({ error: "Unauthorized" });
  }
}
