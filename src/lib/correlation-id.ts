import type { NextRequest } from "next/server";

/**
 * Aligns with @sabuji/shared correlationIdMiddleware (x-correlation-id, fallback x-request-id).
 * Ensures every BFF → backend hop has a stable id for log correlation.
 */
export function getOrCreateCorrelationId(request: NextRequest): string {
  const a = request.headers.get("x-correlation-id")?.trim();
  const b = request.headers.get("x-request-id")?.trim();
  return a || b || crypto.randomUUID();
}

/** Stamp outgoing proxy headers; returns the id sent upstream (for echoing on the response). */
export function stampOutgoingCorrelationId(request: NextRequest, headers: Record<string, string>): string {
  const id = getOrCreateCorrelationId(request);
  headers["x-correlation-id"] = id;
  return id;
}

export function mergeCorrelationResponseHeaders(
  sentCorrelationId: string,
  upstream: Response,
  base: Record<string, string>
): Record<string, string> {
  const cid = upstream.headers.get("x-correlation-id")?.trim() || sentCorrelationId;
  return { ...base, "x-correlation-id": cid };
}
