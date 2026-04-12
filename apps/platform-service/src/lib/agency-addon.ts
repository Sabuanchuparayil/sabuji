/** URL param → Prisma `Agency` boolean column for purchased add-ons. */
const ADDON_PARAM_TO_COLUMN: Record<string, string> = {
  seo_tools: "seoToolsAddOn",
  google_integration: "googleIntegrationAddOn",
  client_portal: "clientPortalAddOn",
  video_generation: "videoGenerationAddOn",
};

export function agencyAddonColumnForParam(addon: string): string | null {
  return ADDON_PARAM_TO_COLUMN[addon] ?? null;
}

/** All supported add-on slugs. */
export const ADDON_SLUGS = Object.keys(ADDON_PARAM_TO_COLUMN);
