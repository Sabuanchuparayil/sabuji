/**
 * Granular permission system for Sabuji.
 * Permissions are grouped by domain. Role templates map roles to default permission sets.
 * Custom roles can override these defaults.
 */

export const PERMISSIONS = {
  "clients.create": "Create new brands/clients",
  "clients.edit": "Edit brand details and discovery",
  "clients.delete": "Delete brands",
  "clients.view": "View brand list and details",

  "content.create": "Create and generate content",
  "content.edit": "Edit existing content",
  "content.publish": "Publish/schedule content",
  "content.approve": "Approve content for publishing",
  "content.view": "View content calendar",

  "strategy.generate": "Generate AI strategies",
  "strategy.view": "View existing strategies",

  "campaigns.create": "Create ad campaigns",
  "campaigns.launch": "Launch campaigns",
  "campaigns.edit": "Edit campaign details, ad sets, and creatives",
  "campaigns.view": "View campaign data and insights",

  "marketplace.view": "View marketplace products and listings",
  "marketplace.create": "Create and publish marketplace products",
  "marketplace.edit": "Edit products, listings, and connectors",
  "marketplace.delete": "Delete marketplace products",

  "webhooks.view": "View webhook endpoints and delivery logs",
  "webhooks.manage": "Create, update, and delete webhook endpoints",

  "team.invite": "Invite team members",
  "team.manage_roles": "Change team member roles",
  "team.remove": "Remove team members",

  "settings.api_keys": "Manage API keys",
  "settings.billing": "Manage credits and plans",
  "settings.white_label": "Configure white-label branding",

  "analytics.view": "View analytics and reports",
  "analytics.export": "Export data",

  "approvals.view": "View approval queue",
  "approvals.decide": "Approve or reject items",

  "stakeholders.invite": "Invite client stakeholders",
  "stakeholders.manage": "Manage stakeholder roles",

  "creatives.upload": "Upload creative assets",
  "creatives.view": "View creative assets",

  "leads.view": "View pulse leads and prospects",
  "leads.manage": "Approve, reject, and manage pulse leads",

  "admin.users.view": "View platform admin users",
  "admin.users.manage": "Create and manage platform admin users",
} as const;

export type Permission = keyof typeof PERMISSIONS;

export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

export type PermissionTier = "platform" | "partner" | "client";

export interface RoleTemplate {
  label: string;
  tier: PermissionTier;
  permissions: Permission[];
  description?: string;
}

export const ROLE_TEMPLATES: Record<string, RoleTemplate> = {
  PLATFORM_ADMIN: {
    label: "Platform Administrator",
    tier: "platform",
    description: "Full access to the entire Sabuji platform",
    permissions: ALL_PERMISSIONS,
  },
  PLATFORM_SUPPORT: {
    label: "Platform Support",
    tier: "platform",
    description: "Read-only access for customer support",
    permissions: [
      "clients.view", "content.view", "strategy.view",
      "campaigns.view", "marketplace.view", "webhooks.view",
      "analytics.view", "approvals.view", "creatives.view",
      "leads.view",
    ],
  },
  PLATFORM_OPERATIONS: {
    label: "Platform Operations",
    tier: "platform",
    description: "Manage pulse leads and operational tasks",
    permissions: [
      "clients.view", "content.view", "strategy.view",
      "campaigns.view", "marketplace.view",
      "analytics.view", "analytics.export",
      "approvals.view", "approvals.decide",
      "creatives.view",
      "leads.view", "leads.manage",
    ],
  },

  AGENCY_SUPER_ADMIN: {
    label: "Partner Owner",
    tier: "partner",
    description: "Full access to partner dashboard and settings",
    permissions: [
      "clients.create", "clients.edit", "clients.delete", "clients.view",
      "content.create", "content.edit", "content.publish", "content.view",
      "strategy.generate", "strategy.view",
      "campaigns.create", "campaigns.launch", "campaigns.edit", "campaigns.view",
      "marketplace.view", "marketplace.create", "marketplace.edit", "marketplace.delete",
      "webhooks.view", "webhooks.manage",
      "team.invite", "team.manage_roles", "team.remove",
      "settings.api_keys", "settings.billing", "settings.white_label",
      "analytics.view", "analytics.export",
      "approvals.view", "approvals.decide",
      "stakeholders.invite", "stakeholders.manage",
      "creatives.upload", "creatives.view",
    ],
  },
  AGENCY_ADMIN: {
    label: "Partner Admin",
    tier: "partner",
    description: "Admin access without billing and white-label settings",
    permissions: [
      "clients.create", "clients.edit", "clients.view",
      "content.create", "content.edit", "content.publish", "content.view",
      "strategy.generate", "strategy.view",
      "campaigns.create", "campaigns.launch", "campaigns.edit", "campaigns.view",
      "marketplace.view", "marketplace.create", "marketplace.edit",
      "webhooks.view", "webhooks.manage",
      "team.invite", "team.manage_roles",
      "analytics.view", "analytics.export",
      "approvals.view", "approvals.decide",
      "stakeholders.invite", "stakeholders.manage",
      "creatives.upload", "creatives.view",
    ],
  },
  AGENCY_EDITOR: {
    label: "Content Manager",
    tier: "partner",
    description: "Create and manage content, strategies, campaigns, and marketplace products",
    permissions: [
      "clients.edit", "clients.view",
      "content.create", "content.edit", "content.publish", "content.view",
      "strategy.generate", "strategy.view",
      "campaigns.create", "campaigns.edit", "campaigns.view",
      "marketplace.view", "marketplace.create", "marketplace.edit",
      "webhooks.view",
      "analytics.view",
      "approvals.view",
      "stakeholders.invite",
      "creatives.upload", "creatives.view",
    ],
  },
  AGENCY_VIEWER: {
    label: "Viewer",
    tier: "partner",
    description: "Read-only access to partner dashboard",
    permissions: [
      "clients.view", "content.view", "strategy.view",
      "campaigns.view", "marketplace.view", "webhooks.view",
      "analytics.view", "approvals.view", "creatives.view",
    ],
  },

  CLIENT_ADMIN: {
    label: "Brand Admin",
    tier: "client",
    description: "Full access to the brand portal including approvals",
    permissions: [
      "content.view", "content.approve",
      "approvals.view", "approvals.decide",
      "analytics.view",
      "stakeholders.invite", "stakeholders.manage",
      "creatives.view",
    ],
  },
  CLIENT_EDITOR: {
    label: "Brand Editor",
    tier: "client",
    description: "View content and analytics, invite stakeholders",
    permissions: [
      "content.view",
      "approvals.view",
      "analytics.view",
      "stakeholders.invite",
      "creatives.view",
    ],
  },
  CLIENT_VIEWER: {
    label: "Brand Viewer",
    tier: "client",
    description: "Read-only access to shared content and analytics",
    permissions: [
      "content.view", "approvals.view", "analytics.view", "creatives.view",
    ],
  },
};

/**
 * Resolve permissions for a given role. Uses predefined templates.
 * If customPermissions is provided (from a custom role), those take precedence.
 * Full access is granted only for PLATFORM_ADMIN (not all platform staff with agencyId null).
 */
export function resolvePermissions(
  agencyRole: string,
  opts?: { customPermissions?: string[]; isPlatformAdmin?: boolean }
): Set<Permission> {
  if (opts?.customPermissions?.length) {
    return new Set(opts.customPermissions.filter((p): p is Permission => p in PERMISSIONS));
  }
  if (agencyRole === "PLATFORM_ADMIN") {
    return new Set(ALL_PERMISSIONS);
  }
  const template = ROLE_TEMPLATES[agencyRole];
  if (template) {
    return new Set(template.permissions);
  }
  return new Set();
}

export function hasPermission(
  agencyRole: string,
  permission: Permission,
  opts?: { customPermissions?: string[]; isPlatformAdmin?: boolean }
): boolean {
  return resolvePermissions(agencyRole, opts).has(permission);
}

export type PartnerType = "agency" | "freelancer" | "reseller" | "affiliate" | "enterprise";

export const PARTNER_TYPES: Record<PartnerType, { label: string; description: string }> = {
  agency: { label: "Agency", description: "Full-service digital marketing agency" },
  freelancer: { label: "Freelancer", description: "Individual social media manager" },
  reseller: { label: "Reseller", description: "White-label reseller partner" },
  affiliate: { label: "Affiliate", description: "Referral partner with commission tracking" },
  enterprise: { label: "Enterprise", description: "Large in-house brand or enterprise team" },
};

export const COMMISSION_MODELS = ["revenue_share", "per_client", "flat_fee"] as const;
export type CommissionModel = typeof COMMISSION_MODELS[number];
