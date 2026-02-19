/**
 * Get JWT token for BFF -> service calls.
 * In microservices mode: read from cookie "sabuji_token" (set on login).
 * In legacy mode: no token (NextAuth session); services not used.
 */
import { cookies } from "next/headers";

export const TOKEN_COOKIE = "sabuji_token";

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
    maxAge: 60 * 60 * 24 * 7, // 7 days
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
    maxAge: 60 * 60 * 24 * 7, // 7 days
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  };
}
