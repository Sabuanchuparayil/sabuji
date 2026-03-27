/** User-facing hints when BFF → microservice proxy calls fail in production. */

export function hintForIntelligenceProxyFailure(statuses: number[]): string {
  const s = new Set(statuses);
  if (s.has(404)) {
    return "Market intelligence returned 404. Set BFF INTELLIGENCE_SERVICE_URL to the service root only (e.g. https://your-intelligence.up.railway.app) with no /intelligence path. Confirm intelligence-service is deployed.";
  }
  if (s.has(502) || s.has(503)) {
    return "The intelligence service is unreachable or redeploying. Check Railway logs for intelligence-service and BFF INTELLIGENCE_SERVICE_URL.";
  }
  if (s.has(401)) {
    return "Session or service authentication failed. Sign out and sign in again; if it persists, verify JWT_SECRET matches across BFF and intelligence-service.";
  }
  return "Some intelligence data could not be loaded. Use Refresh or try again later.";
}

export function hintForMarketplaceProxyFailure(status: number): string {
  if (status === 404) {
    return "Marketplace API returned 404. Set BFF MARKETPLACE_SERVICE_URL to the marketplace-service root only (no path after the host). Confirm marketplace-service is deployed and healthy at GET /health.";
  }
  if (status === 502 || status === 503) {
    return "The marketplace service is unreachable. Check Railway logs and MARKETPLACE_SERVICE_URL on the BFF.";
  }
  return "Could not load marketplace data. Try again later.";
}
