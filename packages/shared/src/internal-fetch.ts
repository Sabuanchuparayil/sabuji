import { getCircuitBreaker } from "./circuit-breaker";

const DEFAULT_TIMEOUT_MS = 15_000;

export type InternalFetchOptions = {
  /** Circuit breaker name (defaults to "default"). */
  breakerName?: string;
  timeoutMs?: number;
};

/**
 * Resilient fetch for inter-service /internal calls.
 * Adds x-internal-token, timeout, and circuit-breaker protection.
 */
export function internalFetch(
  url: string,
  init?: RequestInit,
  opts?: InternalFetchOptions
): Promise<Response> {
  const token = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (token) headers["x-internal-token"] = token;

  const timeoutMs = opts?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const signal = init?.signal ?? AbortSignal.timeout(timeoutMs);
  const breaker = getCircuitBreaker(`internal:${opts?.breakerName ?? "default"}`);

  return breaker.exec(() => fetch(url, { ...init, headers, signal }));
}
