import {
  emailWrapper,
  emailHeading,
  emailParagraph,
  emailMutedText,
  ctaButton,
  emailStatsTable,
  emailCodeBlock,
  emailAlertBox,
} from "@sabuji/shared";

export type EmailTemplateSeed = {
  slug: string;
  name: string;
  description: string;
  subject: string;
  htmlBody: string;
  variables: string[];
  category: "transactional" | "onboarding" | "notification";
};

function inner(...parts: string[]): string {
  return parts.join("");
}

export const EMAIL_TEMPLATE_SEEDS: EmailTemplateSeed[] = [
  {
    slug: "brand_created",
    name: "Brand created",
    description: "Sent when a new brand/client is added to the workspace.",
    subject: "{{brand}}: {{brandName}} is ready to set up",
    category: "transactional",
    variables: ["name", "brandName", "industry", "dashboardUrl", "brand"],
    htmlBody: emailWrapper(
      inner(
        emailHeading("Your brand is ready"),
        emailParagraph(
          "Hi {{name}}, <strong>{{brandName}}</strong> has been added to your {{brand}} workspace ({{industry}})."
        ),
        emailParagraph("Complete onboarding to unlock Pulse Check, strategy, and Studio content."),
        `<div style="margin:24px 0;">${ctaButton("{{dashboardUrl}}", "Open brand dashboard")}</div>`
      ),
      { preheader: "New brand {{brandName}} added" }
    ),
  },
  {
    slug: "welcome_onboarding",
    name: "Welcome after signup",
    description: "Sent after a new user completes signup and workspace creation.",
    subject: "Welcome to {{brand}}, {{name}}!",
    category: "onboarding",
    variables: ["name", "email", "agencyName", "loginUrl", "helpUrl", "featuresUrl", "brand"],
    htmlBody: emailWrapper(
      inner(
        emailHeading("Welcome aboard"),
        emailParagraph(
          "Hi {{name}}, your workspace <strong>{{agencyName}}</strong> is ready. Sign in with <strong>{{email}}</strong> to get started."
        ),
        emailParagraph("With {{brand}} you can:"),
        emailParagraph(
          "• Run Pulse Checks on brands and competitors<br/>• Generate AI marketing strategy &amp; brand DNA<br/>• Create and schedule social content in Studio<br/>• Connect Facebook, Instagram, LinkedIn &amp; more"
        ),
        `<div style="margin:24px 0;">${ctaButton("{{loginUrl}}", "Go to dashboard")}</div>`,
        emailMutedText(`Need help? Visit <a href="{{helpUrl}}">Help center</a> or explore <a href="{{featuresUrl}}">features</a>.`)
      ),
      { preheader: "Your {{brand}} workspace is ready" }
    ),
  },
  {
    slug: "strategy_ready",
    name: "Strategy / DNA / Intelligence ready",
    description: "Sent when marketing strategy, brand voice DNA, or intelligence brief is generated.",
    subject: "{{brand}}: {{type}} ready for {{brandName}}",
    category: "notification",
    variables: ["name", "brandName", "type", "viewUrl", "brand"],
    htmlBody: emailWrapper(
      inner(
        emailHeading("{{type}} is ready"),
        emailParagraph(
          "Hi {{name}}, your <strong>{{type}}</strong> for <strong>{{brandName}}</strong> has been generated and is ready to review."
        ),
        `<div style="margin:24px 0;">${ctaButton("{{viewUrl}}", "View {{type}}")}</div>`
      ),
      { preheader: "{{type}} ready for {{brandName}}" }
    ),
  },
  {
    slug: "content_generated",
    name: "Studio content generated",
    description: "Sent when AI posts are created in Studio (batch or first post of the day).",
    subject: "{{brand}}: {{postCount}} post(s) ready for {{brandName}}",
    category: "notification",
    variables: ["name", "brandName", "platform", "postCount", "studioUrl", "brand"],
    htmlBody: emailWrapper(
      inner(
        emailHeading("New content in Studio"),
        emailParagraph(
          "Hi {{name}}, <strong>{{postCount}}</strong> new {{platform}} post(s) for <strong>{{brandName}}</strong> are ready in Studio."
        ),
        `<div style="margin:24px 0;">${ctaButton("{{studioUrl}}", "Open Studio")}</div>`
      ),
      { preheader: "{{postCount}} posts ready for {{brandName}}" }
    ),
  },
  {
    slug: "team_member_invited",
    name: "Team member invited",
    description: "Sent when a user is invited to an agency or brand portal.",
    subject: "You're invited to join {{teamName}} on {{brand}}",
    category: "transactional",
    variables: ["inviteeName", "inviterName", "teamName", "role", "acceptUrl", "brand"],
    htmlBody: emailWrapper(
      inner(
        emailHeading("You've been invited"),
        emailParagraph(
          "Hi {{inviteeName}}, <strong>{{inviterName}}</strong> invited you to join <strong>{{teamName}}</strong> as <strong>{{role}}</strong>."
        ),
        `<div style="margin:24px 0;">${ctaButton("{{acceptUrl}}", "Accept invitation")}</div>`,
        emailMutedText("This link expires in 7 days.")
      ),
      { preheader: "Join {{teamName}} on {{brand}}" }
    ),
  },
  {
    slug: "competitor_pulse_complete",
    name: "Competitor pulse check complete",
    description: "Sent when a competitor scan or pulse check finishes.",
    subject: "{{brand}}: Competitor pulse update for {{brandName}}",
    category: "notification",
    variables: ["name", "brandName", "score", "competitorCount", "reportUrl", "brand"],
    htmlBody: emailWrapper(
      inner(
        emailHeading("Competitor pulse complete"),
        emailParagraph(
          "Hi {{name}}, competitor analysis for <strong>{{brandName}}</strong> is complete."
        ),
        emailStatsTable([
          { label: "Pulse score", value: "{{score}}" },
          { label: "Competitors scanned", value: "{{competitorCount}}" },
        ]),
        `<div style="margin:24px 0;">${ctaButton("{{reportUrl}}", "View report")}</div>`
      ),
      { preheader: "Competitor pulse update for {{brandName}}" }
    ),
  },
  {
    slug: "signup_otp",
    name: "Signup OTP verification",
    description: "Sent when a user signs up and needs to verify their email with a 6-digit code.",
    subject: "{{otp}} is your {{brand}} verification code",
    category: "transactional",
    variables: ["otp", "brand"],
    htmlBody: emailWrapper(
      inner(
        emailHeading("Verify your email"),
        emailParagraph("Enter this code to complete your signup:"),
        emailCodeBlock("{{otp}}"),
        emailMutedText("This code expires in 10 minutes. If you didn't sign up, ignore this email.")
      ),
      { preheader: "{{otp}} — your verification code" }
    ),
  },
  {
    slug: "password_reset",
    name: "Password reset",
    description: "Sent when a user requests to reset their password.",
    subject: "Reset your {{brand}} password",
    category: "transactional",
    variables: ["resetUrl", "brand"],
    htmlBody: emailWrapper(
      inner(
        emailHeading("Reset your password"),
        emailParagraph("We received a request to reset your password. Click the link below. This link expires in 1 hour."),
        `<div style="margin:24px 0;">${ctaButton("{{resetUrl}}", "Reset password")}</div>`,
        emailMutedText("If you didn't request this, ignore this email.")
      ),
      { preheader: "Password reset requested" }
    ),
  },
  {
    slug: "magic_link",
    name: "Magic link login",
    description: "Sent when a user requests a passwordless sign-in link.",
    subject: "Your {{brand}} login link",
    category: "transactional",
    variables: ["loginUrl", "brand"],
    htmlBody: emailWrapper(
      inner(
        emailHeading("Sign in to {{brand}}"),
        emailParagraph("Click the button below to sign in. This link expires in 15 minutes."),
        `<div style="margin:24px 0;">${ctaButton("{{loginUrl}}", "Sign in")}</div>`,
        emailMutedText("If you didn't request this, you can safely ignore this email.")
      ),
      { preheader: "Your sign-in link is ready" }
    ),
  },
  {
    slug: "pulse_lead_otp",
    name: "Pulse chatbot OTP",
    description: "Sent when a visitor in the Pulse chatbot verifies their email with a 6-digit code.",
    subject: "{{otp}} — verify your email for {{brand}}",
    category: "transactional",
    variables: ["otp", "name", "brand"],
    htmlBody: emailWrapper(
      inner(
        emailHeading("Verify your email"),
        emailParagraph("Hi {{name}}, enter this code in the chat to verify your email address:"),
        emailCodeBlock("{{otp}}"),
        emailMutedText("This code expires in 10 minutes. If you didn't use the Pulse chat, you can ignore this message.")
      ),
      { preheader: "{{otp}} — your Pulse verification code" }
    ),
  },
  {
    slug: "approval_request",
    name: "Approval requested",
    description: "Sent when content or an asset needs approval from a stakeholder or manager.",
    subject: "{{brand}}: Approval requested for {{clientName}}",
    category: "notification",
    variables: ["clientName", "contentType", "portalUrl", "brand"],
    htmlBody: emailWrapper(
      inner(
        emailHeading("Approval requested"),
        emailParagraph(
          "Your team has requested approval for <strong>{{contentType}}</strong> for <strong>{{clientName}}</strong>. Please log in to the portal to review and approve."
        ),
        `<div style="margin:24px 0;">${ctaButton("{{portalUrl}}", "Review in portal")}</div>`
      ),
      { preheader: "Approval needed for {{clientName}}" }
    ),
  },
  {
    slug: "approval_decision",
    name: "Approval decision",
    description: "Sent when content is approved or rejected by a stakeholder.",
    subject: "{{brand}}: {{contentType}} {{decision}} for {{clientName}}",
    category: "notification",
    variables: ["clientName", "contentType", "decision", "portalUrl", "brand"],
    htmlBody: emailWrapper(
      inner(
        emailHeading("{{contentType}} {{decision}}"),
        emailParagraph(
          "The <strong>{{contentType}}</strong> for <strong>{{clientName}}</strong> has been <strong>{{decision}}</strong>."
        ),
        `<div style="margin:24px 0;">${ctaButton("{{portalUrl}}", "View in portal")}</div>`
      ),
      { preheader: "{{contentType}} {{decision}}" }
    ),
  },
  {
    slug: "scheduled_report",
    name: "Scheduled performance report",
    description: "Sent as a recurring analytics digest (weekly or monthly).",
    subject: "{{brand}}: Performance report — {{clientName}} ({{period}})",
    category: "notification",
    variables: ["clientName", "period", "reportHtml", "dashboardUrl", "brand"],
    htmlBody: emailWrapper(
      inner(
        emailParagraph(
          "Your scheduled performance report for <strong>{{clientName}}</strong> ({{period}}) is below."
        ),
        `<div style="margin:24px 0;">${ctaButton("{{dashboardUrl}}", "Open dashboard")}</div>`,
        `<hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0;" />`,
        `{{reportHtml}}`
      ),
      { preheader: "Performance report for {{clientName}}" }
    ),
  },
  {
    slug: "publish_failed",
    name: "Publish failed",
    description: "Sent when a scheduled post fails to publish on a social platform.",
    subject: "{{brand}}: Publish failed on {{platform}}",
    category: "notification",
    variables: ["clientName", "platform", "error", "dashboardUrl", "brand"],
    htmlBody: emailWrapper(
      inner(
        emailHeading("Publish failed"),
        emailParagraph(
          "A post for <strong>{{clientName}}</strong> failed to publish on <strong>{{platform}}</strong>."
        ),
        emailAlertBox("<strong>Error:</strong> {{error}}", "error"),
        `<div style="margin:24px 0;">${ctaButton("{{dashboardUrl}}", "View details")}</div>`
      ),
      { preheader: "Publish failed on {{platform}}" }
    ),
  },
  {
    slug: "referral_converted",
    name: "Referral converted",
    description: "Sent to referrer when a referred business completes first payment.",
    subject: "{{brand}}: Your referral just subscribed!",
    category: "notification",
    variables: ["referrerName", "referredName", "convertedCount", "freeMonthsGranted", "referralLink", "dashboardUrl", "brand"],
    htmlBody: emailWrapper(
      inner(
        emailHeading("Referral reward"),
        emailParagraph(
          "Hi {{referrerName}}, <strong>{{referredName}}</strong> just subscribed to {{brand}} through your referral link."
        ),
        emailStatsTable([
          { label: "Total conversions", value: "{{convertedCount}}" },
          { label: "Free months earned this time", value: "{{freeMonthsGranted}}" },
        ]),
        emailParagraph("Keep sharing — they get Launch pricing and you earn rewards:"),
        `<div style="margin:24px 0;">${ctaButton("{{referralLink}}", "Copy referral link")}</div>`,
        `<div style="margin:12px 0;">${ctaButton("{{dashboardUrl}}", "View referral dashboard")}</div>`
      ),
      { preheader: "{{referredName}} subscribed via your link" }
    ),
  },
  {
    slug: "onboarding_day2",
    name: "Onboarding day 2",
    description: "REG-003: Second-day onboarding nudge after signup.",
    subject: "{{brand}}: Complete your brand setup",
    category: "onboarding",
    variables: ["name", "agencyName", "dashboardUrl", "brand"],
    htmlBody: emailWrapper(
      inner(
        emailHeading("You're almost there"),
        emailParagraph(
          "Hi {{name}}, your workspace <strong>{{agencyName}}</strong> is waiting. Connect your first brand and run a Pulse Check to see your score."
        ),
        `<div style="margin:24px 0;">${ctaButton("{{dashboardUrl}}", "Continue setup")}</div>`
      ),
      { preheader: "Finish setting up {{agencyName}}" }
    ),
  },
  {
    slug: "onboarding_day5",
    name: "Onboarding day 5",
    description: "REG-003: Fifth-day onboarding nudge with Pulse scan CTA.",
    subject: "{{brand}}: See what's holding your score back",
    category: "onboarding",
    variables: ["name", "agencyName", "pulseScanUrl", "dashboardUrl", "brand"],
    htmlBody: emailWrapper(
      inner(
        emailHeading("Unlock your full Pulse report"),
        emailParagraph(
          "Hi {{name}}, businesses like yours improve fastest when they act on Pulse gaps within the first week."
        ),
        `<div style="margin:24px 0;">${ctaButton("{{pulseScanUrl}}", "Run a free Pulse Check")}</div>`,
        emailMutedText(`Already signed up? <a href="{{dashboardUrl}}">Open your dashboard</a>.`)
      ),
      { preheader: "Free Pulse Check for {{agencyName}}" }
    ),
  },
  {
    slug: "launch_price_reminder",
    name: "Launch price ending reminder",
    description: "Day 60/80 warning before a redeemed Launch discount (retired offer) ends.",
    subject: "{{brand}}: Your Launch discount ends in {{daysRemaining}}",
    category: "notification",
    variables: ["name", "agencyName", "daysRemaining", "planName", "newPrice", "usageUrl", "brand"],
    htmlBody: emailWrapper(
      inner(
        emailHeading("Launch discount ending soon"),
        emailParagraph(
          "Hi {{name}}, the Launch discount for <strong>{{agencyName}}</strong> ends in <strong>{{daysRemaining}}</strong>. After that, billing moves to the standard <strong>{{planName}}</strong> price of <strong>{{newPrice}}/month</strong>."
        ),
        emailParagraph("No action needed — your plan continues automatically at the standard rate."),
        `<div style="margin:24px 0;">${ctaButton("{{usageUrl}}", "View billing")}</div>`
      ),
      { preheader: "Launch discount ends in {{daysRemaining}}" }
    ),
  },
  {
    slug: "welcome_subscriber",
    name: "Welcome subscriber",
    description: "Sent to new paying customer after first payment — includes their referral link.",
    subject: "{{brand}}: Welcome aboard — here's your referral link",
    category: "onboarding",
    variables: ["name", "agencyName", "plan", "referralLink", "dashboardUrl", "brand"],
    htmlBody: emailWrapper(
      inner(
        emailHeading("You're all set"),
        emailParagraph(
          "Hi {{name}}, welcome to {{brand}}! Your <strong>{{agencyName}}</strong> workspace is now on the <strong>{{plan}}</strong> plan."
        ),
        emailParagraph(
          "Share your personal referral link — friends get Launch pricing and you earn a free month:"
        ),
        `<div style="margin:24px 0;">${ctaButton("{{referralLink}}", "Copy your referral link")}</div>`,
        `<div style="margin:12px 0;">${ctaButton("{{dashboardUrl}}", "Go to your dashboard")}</div>`
      ),
      { preheader: "Welcome to {{brand}}, {{name}}" }
    ),
  },
];
