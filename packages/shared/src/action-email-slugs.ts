/** Known action email template slugs (platform EmailTemplate table). */
export const ACTION_EMAIL_SLUGS = [
  "brand_created",
  "welcome_onboarding",
  "strategy_ready",
  "content_generated",
  "team_member_invited",
  "competitor_pulse_complete",
] as const;

export type ActionEmailSlug = (typeof ACTION_EMAIL_SLUGS)[number];
