import type { NextRequest } from "next/server";

/**
 * Headers copied from the browser → BFF request that must not be forwarded to upstream
 * microservices. In particular, forwarding both the client's `Authorization` and the
 * BFF-set `Authorization` can produce duplicate Authorization values and break JWT
 * verification upstream (401 → BFF maps to UPSTREAM_AUTH_MISMATCH / 502).
 */
const SKIP_FROM_CLIENT = new Set([
  "host",
  "connection",
  "content-length",
  "authorization",
  "cookie",
  "proxy-connection",
  "keep-alive",
  "transfer-encoding",
  "te",
  "trailer",
  "upgrade",
  "x-internal-token",
  "x-user-id",
  "x-user-email",
  "x-user-name",
  "x-agency-id",
  "x-agency-role",
  "x-agency-plan",
  "x-platform-admin",
  "x-stakeholder-clients",
  "x-custom-role-id",
  "x-permissions",
]);

/** Build the initial header bag for an outbound service fetch (before setting Bearer + internal headers). */
export function copyIncomingHeadersForUpstream(request: NextRequest): Record<string, string> {
  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    if (SKIP_FROM_CLIENT.has(key.toLowerCase())) return;
    headers[key] = value;
  });
  return headers;
}
