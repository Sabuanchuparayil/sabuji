/** Decode JWT payload (browser only; for UI gating — server still enforces). */
export function decodeJwtPayload(token: string): {
  agencyRole?: string;
  permissions?: string[];
  isPlatformAdmin?: boolean;
} | null {
  try {
    const p = token.split(".")[1];
    if (!p) return null;
    const json = atob(p.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(json) as { agencyRole?: string; permissions?: string[]; isPlatformAdmin?: boolean };
  } catch {
    return null;
  }
}

export function canViewPulseLeads(payload: ReturnType<typeof decodeJwtPayload>): boolean {
  if (!payload?.isPlatformAdmin) return false;
  if (payload.agencyRole === "PLATFORM_ADMIN") return true;
  const p = payload.permissions ?? [];
  return p.includes("leads.view") || p.includes("leads.manage");
}

export function canManagePulseLeads(payload: ReturnType<typeof decodeJwtPayload>): boolean {
  if (!payload?.isPlatformAdmin) return false;
  if (payload.agencyRole === "PLATFORM_ADMIN") return true;
  return (payload.permissions ?? []).includes("leads.manage");
}

export function isPlatformSuperAdmin(payload: ReturnType<typeof decodeJwtPayload>): boolean {
  return payload?.isPlatformAdmin === true && payload?.agencyRole === "PLATFORM_ADMIN";
}
