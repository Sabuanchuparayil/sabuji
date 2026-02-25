import type { Permission } from "./permissions";

export type AgencyRole = "AGENCY_SUPER_ADMIN" | "AGENCY_ADMIN" | "AGENCY_EDITOR" | "AGENCY_VIEWER";

export function canManageAgencyUsers(role: AgencyRole | null): boolean {
  return role === "AGENCY_SUPER_ADMIN" || role === "AGENCY_ADMIN";
}

export function canManageClients(role: AgencyRole | null): boolean {
  return role === "AGENCY_SUPER_ADMIN" || role === "AGENCY_ADMIN" || role === "AGENCY_EDITOR";
}

export function canEditStrategy(role: AgencyRole | null): boolean {
  return role === "AGENCY_SUPER_ADMIN" || role === "AGENCY_ADMIN" || role === "AGENCY_EDITOR";
}

export function canEditContent(role: AgencyRole | null): boolean {
  return role === "AGENCY_SUPER_ADMIN" || role === "AGENCY_ADMIN" || role === "AGENCY_EDITOR";
}

export function canViewAnalytics(role: AgencyRole | null): boolean {
  return !!role;
}

export function canUploadCreatives(role: AgencyRole | null): boolean {
  return role === "AGENCY_SUPER_ADMIN" || role === "AGENCY_ADMIN" || role === "AGENCY_EDITOR";
}

export function isSuperAdmin(role: AgencyRole | null): boolean {
  return role === "AGENCY_SUPER_ADMIN";
}

export function hasUiPermission(permissions: string[] | undefined, permission: Permission): boolean {
  if (!permissions || permissions.length === 0) return false;
  return permissions.includes(permission);
}
