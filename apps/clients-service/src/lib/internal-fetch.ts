import { internalFetch as sharedInternalFetch } from "@sabuji/shared";

/** Inter-service fetch with circuit breaker (clients-service → platform/auth/social). */
export function internalFetch(url: string, init?: RequestInit): Promise<Response> {
  return sharedInternalFetch(url, init, { breakerName: "clients-service", timeoutMs: 15_000 });
}
