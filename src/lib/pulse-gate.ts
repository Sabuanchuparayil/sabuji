/**
 * Client-side mirror of Pulse prerequisites (looser than API URL validation).
 * The API is authoritative; this only drives disabled states and wizard flow.
 */
export function looksLikeWebsiteInput(raw: string | null | undefined): boolean {
  const t = (raw ?? "").trim();
  if (t.length < 4) return false;
  if (/^https?:\/\//i.test(t)) return true;
  return /\.[a-z0-9-]{1,63}\.[a-z]{2,}([/:?#]|$)/i.test(t);
}

export function hasSocialInputFromHandles(
  handles: { handle?: string | null; profileUrl?: string | null }[] | undefined
): boolean {
  if (!handles?.length) return false;
  return handles.some(
    (h) => (h.handle?.trim().length ?? 0) > 0 || (h.profileUrl?.trim().length ?? 0) > 0
  );
}

export function hasSocialInputFromConnections(
  connections: { accountHandle?: string | null }[] | undefined
): boolean {
  if (!connections?.length) return false;
  return connections.some((c) => (c.accountHandle?.trim().length ?? 0) > 0);
}

export function clientMayRunPulseUi(client: {
  websiteUrl?: string | null;
  lifecycleStatus?: string | null;
  socialHandles?: { handle?: string | null; profileUrl?: string | null }[];
  connectedPlatforms?: { accountHandle?: string | null }[];
}): boolean {
  if (client.lifecycleStatus === "archived") return false;
  return (
    looksLikeWebsiteInput(client.websiteUrl) ||
    hasSocialInputFromHandles(client.socialHandles) ||
    hasSocialInputFromConnections(client.connectedPlatforms)
  );
}
