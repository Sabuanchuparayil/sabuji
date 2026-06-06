import { internalFetch as sharedInternalFetch } from "@sabuji/shared";

export function internalFetch(url: string, init?: RequestInit): Promise<Response> {
  return sharedInternalFetch(url, init, { breakerName: "intelligence-service", timeoutMs: 15_000 });
}
