/** Shared enums and types across Auth, Platform, Clients, and BFF */

export type AgencyRole =
  | "PLATFORM_ADMIN"
  | "PLATFORM_SUPPORT"
  | "PLATFORM_OPERATIONS"
  | "AGENCY_SUPER_ADMIN"
  | "AGENCY_ADMIN"
  | "AGENCY_EDITOR"
  | "AGENCY_VIEWER";

export type StakeholderRole = "CLIENT_ADMIN" | "CLIENT_EDITOR" | "CLIENT_VIEWER";

/** JWT payload (claims) set by Auth service and validated by BFF + services */
export interface JwtPayload {
  sub: string;           // userId (standard JWT claim)
  id?: string;           // optional alias for sub (for compatibility)
  email: string;
  name?: string;
  agencyId: string | null;
  agencyRole: AgencyRole;
  isPlatformAdmin: boolean;
  /** Resolved permissions from role template or custom role */
  permissions?: string[];
  /** For client portal: list of { clientId, role } */
  stakeholderClients?: { clientId: string; role: StakeholderRole }[];
  /** When false, user must verify email before certain actions (e.g. brand onboarding). */
  emailVerified?: boolean;
  iat?: number;
  exp?: number;
}

/** Tenant context derived from JWT (used in BFF and passed to services via headers) */
export interface TenantContext {
  user: { id: string; email: string; agencyId: string | null; agencyRole: string };
  agencyId: string | null;
  isPlatformAdmin: boolean;
}

export {
  PERMISSIONS,
  ALL_PERMISSIONS,
  ROLE_TEMPLATES,
  PARTNER_TYPES,
  COMMISSION_MODELS,
  resolvePermissions,
  hasPermission,
  type Permission,
  type PermissionTier,
  type RoleTemplate,
  type PartnerType,
  type CommissionModel,
} from "./permissions";
