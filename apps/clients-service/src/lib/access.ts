import { Request } from "express";
import { prisma } from "./db";

export interface JwtUser {
  sub: string;
  agencyId: string | null;
  /** Agency role when user is an agency member (e.g. AGENCY_SUPER_ADMIN, AGENCY_EDITOR). Set in JWT by Auth service. */
  agencyRole?: string;
  isPlatformAdmin: boolean;
  stakeholderClients?: { clientId: string; role: string }[];
}

/** True if user is platform admin or has an agency (agency member). False if only client stakeholder. */
export function isAgencyUser(user: JwtUser): boolean {
  return user.isPlatformAdmin === true || (user.agencyId != null && user.agencyId !== "");
}

/** True if user can perform write operations as an agency member. Excludes AGENCY_VIEWER. */
export function canEditAsAgency(user: JwtUser): boolean {
  if (user.isPlatformAdmin) return true;
  if (!user.agencyId) return false;
  return user.agencyRole !== "AGENCY_VIEWER";
}

export async function canAccessClient(user: JwtUser, clientId: string): Promise<boolean> {
  if (user.isPlatformAdmin) return true;
  if (user.agencyId) {
    const c = await prisma.client.findFirst({ where: { id: clientId, agencyId: user.agencyId } });
    return !!c;
  }
  const hasStakeholder = user.stakeholderClients?.some((s) => s.clientId === clientId);
  return !!hasStakeholder;
}

export function getStakeholderRole(user: JwtUser, clientId: string): string | null {
  const s = user.stakeholderClients?.find((s) => s.clientId === clientId);
  return s?.role ?? null;
}

export function canManageStakeholders(role: string | null): boolean {
  return role === "CLIENT_ADMIN";
}

export function canEditRequirements(role: string | null): boolean {
  return role === "CLIENT_ADMIN" || role === "CLIENT_EDITOR";
}

export function canEditSocialHandles(role: string | null): boolean {
  return role === "CLIENT_ADMIN" || role === "CLIENT_EDITOR";
}

export function canEditBrandAssets(role: string | null): boolean {
  return role === "CLIENT_ADMIN" || role === "CLIENT_EDITOR";
}

export function canUploadCreatives(agencyRole: string | undefined): boolean {
  return !!agencyRole && ["AGENCY_SUPER_ADMIN", "AGENCY_ADMIN", "AGENCY_EDITOR"].includes(agencyRole);
}

export function canApproveContent(role: string | null): boolean {
  return role === "CLIENT_ADMIN";
}
