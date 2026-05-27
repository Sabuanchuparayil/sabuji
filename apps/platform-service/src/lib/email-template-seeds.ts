import {
  emailWrapper,
  emailHeading,
  emailParagraph,
  emailMutedText,
  ctaButton,
  emailStatsTable,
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
];
