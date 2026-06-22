/** Known action email template slugs (platform EmailTemplate table). */
export const ACTION_EMAIL_SLUGS = [
  "brand_created",
  "welcome_onboarding",
  "strategy_ready",
  "content_generated",
  "team_member_invited",
  "competitor_pulse_complete",
  "signup_otp",
  "password_reset",
  "magic_link",
  "pulse_lead_otp",
  "approval_request",
  "approval_decision",
  "scheduled_report",
  "publish_failed",
  "referral_converted",
  "onboarding_day2",
  "onboarding_day5",
  "launch_price_reminder",
  "welcome_subscriber",
] as const;

export type ActionEmailSlug = (typeof ACTION_EMAIL_SLUGS)[number];
