import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getBaseUrl } from "@/lib/env";

const TOKEN_COOKIE = "sabuji_token";

/**
 * Clear JWT cookie and redirect to home. Use when AUTH_SERVICE_URL is set (microservices mode).
 */
export async function GET() {
  const cookieStore = await cookies();
  cookieStore.set(TOKEN_COOKIE, "", {
    path: "/",
    maxAge: 0,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  return NextResponse.redirect(new URL("/", getBaseUrl()));
}
