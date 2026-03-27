import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getBaseUrl } from "@/lib/env";

const TOKEN_COOKIE = "sabuji_token";

async function clearSessionAndRedirect() {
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

export async function GET() {
  return clearSessionAndRedirect();
}

export async function POST() {
  return clearSessionAndRedirect();
}
