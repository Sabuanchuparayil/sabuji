"use server";

import { cookies } from "next/headers";
import { getServiceBaseUrl } from "@/lib/bff-proxy";

const TOKEN_COOKIE = "sabuji_token";

async function getToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(TOKEN_COOKIE)?.value ?? null;
}

/**
 * Server action to make authenticated API calls to platform service.
 * Reads JWT from httpOnly cookie server-side — bypasses browser cookie issues.
 * @param path  e.g. "/agencies" or "/agencies/xyz/users"
 * @param options  method and optional JSON body
 * @param prefix  route prefix on platform service, defaults to "/admin"
 */
export async function adminFetch(
  path: string,
  options?: { method?: string; body?: string },
  prefix: string = "/admin"
): Promise<{ status: number; data: unknown }> {
  const token = await getToken();
  if (!token) {
    return { status: 401, data: { error: "Not authenticated" } };
  }

  const base = getServiceBaseUrl("platform");
  const fullPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${base}${prefix}${fullPath}`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  if (options?.body) {
    headers["Content-Type"] = "application/json";
  }

  try {
    const res = await fetch(url, {
      method: options?.method || "GET",
      headers,
      body: options?.body,
      cache: "no-store",
    });
    const text = await res.text();
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    return { status: res.status, data };
  } catch {
    return { status: 503, data: { error: "Platform service unavailable" } };
  }
}
