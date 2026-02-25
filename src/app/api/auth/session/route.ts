import { NextRequest, NextResponse } from "next/server";
import { TOKEN_COOKIE } from "@/lib/bff-token";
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

/**
 * Returns session shape compatible with NextAuth for microservices mode.
 * When AUTH_SERVICE_URL is set, front-end can use this for getSession().
 */
export async function GET(request: NextRequest) {
  const token = request.cookies.get(TOKEN_COOKIE)?.value ?? null;
  if (!token) {
    return NextResponse.json({ user: null });
  }
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return NextResponse.json({ user: null });
  }
  try {
    const payload = jwt.verify(token, secret) as JwtPayload;
    return NextResponse.json({
      user: {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
      },
      agencyId: payload.agencyId,
      agencyRole: payload.agencyRole,
      isPlatformAdmin: payload.isPlatformAdmin,
      stakeholderClients: payload.stakeholderClients,
    });
  } catch {
    return NextResponse.json({ user: null });
  }
}
