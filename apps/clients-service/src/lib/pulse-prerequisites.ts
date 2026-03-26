import { validateExternalUrl } from "./url-validator";

export const PULSE_PREREQUISITES_MESSAGE =
  "Add a website URL or at least one social profile (handle or profile link) before running a Pulse check.";

/** True when websiteUrl is non-empty and passes external URL validation (SSRF-safe). */
export function hasConfiguredWebsite(websiteUrl: string | null | undefined): boolean {
  const t = (websiteUrl ?? "").trim();
  if (!t) return false;
  let u = t;
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  return validateExternalUrl(u).valid === true;
}

export function hasConfiguredSocialFromHandles(
  handles: { handle?: string | null; profileUrl?: string | null }[] | undefined
): boolean {
  if (!handles?.length) return false;
  return handles.some(
    (h) => (h.handle?.trim().length ?? 0) > 0 || (h.profileUrl?.trim().length ?? 0) > 0
  );
}

export function hasConfiguredSocialFromConnections(
  connections: { accountHandle?: string | null }[] | undefined
): boolean {
  if (!connections?.length) return false;
  return connections.some((c) => (c.accountHandle?.trim().length ?? 0) > 0);
}

export type PulseClientShape = {
  websiteUrl?: string | null;
  lifecycleStatus?: string | null;
  socialHandles?: { handle?: string | null; profileUrl?: string | null }[];
  connectedPlatforms?: { accountHandle?: string | null }[];
};

export function canRunPulseCheck(client: PulseClientShape): { ok: true } | { ok: false; error: string } {
  if (client.lifecycleStatus === "archived") {
    return { ok: false, error: "This brand is archived. Restore it from the brand list before running Pulse." };
  }
  const web = hasConfiguredWebsite(client.websiteUrl);
  const soc =
    hasConfiguredSocialFromHandles(client.socialHandles) ||
    hasConfiguredSocialFromConnections(client.connectedPlatforms);
  if (!web && !soc) {
    return { ok: false, error: PULSE_PREREQUISITES_MESSAGE };
  }
  return { ok: true };
}
