/** URL param → Prisma `Agency` boolean column for purchased add-ons. */
const ADDON_PARAM_TO_COLUMN: Record<string, string> = {
  seo_tools: "seoToolsAddOn",
  google_integration: "googleIntegrationAddOn",
  client_portal: "clientPortalAddOn",
};

export function agencyAddonColumnForParam(addon: string): string | null {
  return ADDON_PARAM_TO_COLUMN[addon] ?? null;
}
