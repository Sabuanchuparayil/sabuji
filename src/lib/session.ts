/**
 * Server-side session for layouts.
 * When AUTH_SERVICE_URL is set, session comes from the JWT cookie (sabuji_token).
 * Otherwise uses NextAuth auth().
 * This ensures dashboard/admin work after login via auth service.
 */
import type { Session } from "next-auth";
import { auth as nextAuth } from "@/lib/auth";
import { getToken } from "@/lib/bff-token";
import { bffJwtSecret } from "@/lib/bff-service-secrets";
import jwt from "jsonwebtoken";
import { isAccessTokenRevoked } from "@/lib/token-revocation";

interface JwtPayload {
  sub: string;
  email: string;
  name?: string;
  agencyId: string | null;
  agencyRole: string;
  isPlatformAdmin: boolean;
  permissions?: string[];
  stakeholderClients?: { clientId: string; role: string }[];
  jti?: string;
}

export type { Session };

export async function getSession(): Promise<Session | null> {
  const authServiceUrl = process.env.AUTH_SERVICE_URL;
  if (authServiceUrl) {
    const token = await getToken();
    if (!token) return null;
    const secret = bffJwtSecret();
    if (!secret) {
      if (process.env.NODE_ENV === "production") {
        console.error("JWT_SECRET is not set; session will not work");
      }
      return null;
    }
    try {
      const decoded = jwt.verify(token, secret, { algorithms: ["HS256"] }) as JwtPayload & { exp?: number };
      if (decoded.jti && (await isAccessTokenRevoked(decoded.jti))) {
        return null;
      }
      const payload = decoded as JwtPayload;
      const expires = decoded.exp ? new Date(decoded.exp * 1000).toISOString() : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      return {
        user: {
          id: payload.sub,
          email: payload.email,
          name: payload.name ?? null,
          image: null,
        },
        expires,
        agencyId: payload.agencyId,
        agencyRole: payload.agencyRole,
        isPlatformAdmin: payload.isPlatformAdmin,
        permissions: payload.permissions,
        stakeholderClients: payload.stakeholderClients,
      } as Session;
    } catch {
      return null;
    }
  }
  return nextAuth();
}
