import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import type { JwtPayload } from "../types/shared";

const JWT_SECRET = process.env.JWT_SECRET!;

export function requireAuth(req: Request & { user?: JwtPayload }, res: Response, next: NextFunction): void {
  const auth = req.headers.authorization;
  const token = auth?.replace(/^Bearer\s+/i, "");
  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    req.user = jwt.verify(token, JWT_SECRET) as JwtPayload;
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
