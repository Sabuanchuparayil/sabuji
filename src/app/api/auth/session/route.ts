import { NextRequest, NextResponse } from "next/server";
import { extractToken } from "@/lib/extract-token";
import { bffJwtSecret } from "@/lib/bff-service-secrets";
import jwt from "jsonwebtoken";

interface JwtPayload {
  sub: string;
  email: string;
  name?: string;
  agencyId: string | null;
  agencyRole: string;
  isPlatformAdmin: boolean;
  permissions?: string[];
  stakeholderClients?: { clientId: string; role: string }[];
  emailVerified?: boolean;
}

/**
 * Returns session shape compatible with NextAuth for microservices mode.
 * When AUTH_SERVICE_URL is set, front-end can use this for getSession().
 */
export async function GET(request: NextRequest) {
  const token = extractToken(request);
  if (!token) {
    return NextResponse.json({ user: null });
  }
  const secret = bffJwtSecret();
  if (!secret) {
    return NextResponse.json({ user: null });
  }
  try {
    const payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as JwtPayload;
    return NextResponse.json({
      user: {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
        emailVerified: payload.emailVerified !== false,
      },
      agencyId: payload.agencyId,
      agencyRole: payload.agencyRole,
      isPlatformAdmin: payload.isPlatformAdmin,
      permissions: Array.isArray(payload.permissions) ? payload.permissions : [],
      stakeholderClients: payload.stakeholderClients,
    });
  } catch {
    return NextResponse.json({ user: null });
  }
}
