/**
 * Server-side session for layouts.
 * When AUTH_SERVICE_URL is set, session comes from the JWT cookie (sabuji_token).
 * Otherwise uses NextAuth auth().
 * This ensures dashboard/admin work after login via auth service.
 */
import { auth as nextAuth } from "@/lib/auth";
import { getToken } from "@/lib/bff-token";
import jwt from "jsonwebtoken";

interface JwtPayload {
  sub: string;
  email: string;
  name?: string;
  agencyId: string | null;
  agencyRole: string;
  isPlatformAdmin: boolean;
  stakeholderClients?: { clientId: string; role: string }[];
}

export type Session = Awaited<ReturnType<typeof nextAuth>>;

export async function getSession(): Promise<Session | null> {
  const authServiceUrl = process.env.AUTH_SERVICE_URL;
  if (authServiceUrl) {
    const token = await getToken();
    if (!token) return null;
    const secret = process.env.JWT_SECRET;
    if (!secret) return null;
    try {
      const payload = jwt.verify(token, secret) as JwtPayload;
      return {
        user: {
          id: payload.sub,
          email: payload.email,
          name: payload.name ?? null,
          image: null,
        },
        agencyId: payload.agencyId,
        agencyRole: payload.agencyRole,
        isPlatformAdmin: payload.isPlatformAdmin,
        stakeholderClients: payload.stakeholderClients,
      } as Session;
    } catch {
      return null;
    }
  }
  return nextAuth();
}
