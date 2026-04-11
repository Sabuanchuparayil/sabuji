import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getBaseUrl } from "@/lib/env";

const TOKEN_COOKIE = "sabuji_token";
const REFRESH_TOKEN_COOKIE = "sabuji_refresh";

async function clearSessionAndRedirect() {
  const cookieStore = await cookies();
  const clearOpts = {
    path: "/",
    maxAge: 0,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
  };
  cookieStore.set(TOKEN_COOKIE, "", clearOpts);
  cookieStore.set(REFRESH_TOKEN_COOKIE, "", clearOpts);
  return NextResponse.redirect(new URL("/", getBaseUrl()));
}

export async function GET() {
  return clearSessionAndRedirect();
}

export async function POST() {
  return clearSessionAndRedirect();
}
