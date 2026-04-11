/**
 * Get JWT token for BFF -> service calls.
 * In microservices mode: read from cookie "sabuji_token" (set on login).
 * In legacy mode: no token (NextAuth session); services not used.
 */
import { cookies } from "next/headers";

export const TOKEN_COOKIE = "sabuji_token";
export const REFRESH_TOKEN_COOKIE = "sabuji_refresh";

function parseDurationToSeconds(duration: string): number {
  const match = duration.match(/^(\d+)([smhd])$/);
  if (!match) return 60 * 60 * 24 * 7;
  const n = parseInt(match[1], 10);
  switch (match[2]) {
    case "s": return n;
    case "m": return n * 60;
    case "h": return n * 3600;
    case "d": return n * 86400;
    default: return 60 * 60 * 24 * 7;
  }
}

function getCookieMaxAge(): number {
  const jwtExpiry = process.env.JWT_EXPIRY ?? "7d";
  return parseDurationToSeconds(jwtExpiry);
}

export async function getToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(TOKEN_COOKIE)?.value ?? null;
}

export function getTokenCookieOptions(): {
  httpOnly: boolean;
  path: string;
  maxAge: number;
  secure: boolean;
  sameSite: "lax";
} {
  return {
    httpOnly: true,
    path: "/",
    maxAge: getCookieMaxAge(),
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  };
}

export function setTokenCookie(value: string): {
  name: string;
  value: string;
  httpOnly: true;
  path: string;
  maxAge: number;
  secure: boolean;
  sameSite: "lax";
} {
  return {
    name: TOKEN_COOKIE,
    value,
    httpOnly: true,
    path: "/",
    maxAge: getCookieMaxAge(),
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  };
}

export async function getRefreshToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(REFRESH_TOKEN_COOKIE)?.value ?? null;
}

export function getRefreshTokenCookieOptions(): {
  httpOnly: boolean;
  path: string;
  maxAge: number;
  secure: boolean;
  sameSite: "lax";
} {
  return {
    httpOnly: true,
    path: "/",
    maxAge: 30 * 24 * 60 * 60, // 30 days
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  };
}
