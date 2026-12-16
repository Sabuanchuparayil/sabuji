/**
 * Sabuji Social OS: the single-business product at app.sabujipro.com. Its marketing lives on
 * sabujipro.com/business; plans, prices and limits come from its public catalogue feed so the
 * two sites never disagree. The fallback below mirrors that feed's default (Zone A) amounts.
 */
export const BUSINESS_APP_URL = "https://app.sabujipro.com";
export const BUSINESS_SIGNUP_URL = `${BUSINESS_APP_URL}/signup`;
export const BUSINESS_LOGIN_URL = `${BUSINESS_APP_URL}/login`;
export const BUSINESS_PULSE_URL = `${BUSINESS_APP_URL}/pulse`;
export const BUSINESS_CATALOG_URL = `${BUSINESS_APP_URL}/api/public/plans`;
export const BUSINESS_TRIAL_DAYS = 14;
export const BUSINESS_TRIAL_PLAN_NAME = "Scale";
/** Mirrors TRIAL_LIMITS in the Social OS app: the no-card trial caps outreach. */
export const BUSINESS_TRIAL_LIMITS = { leads: 25, emails: 50 } as const;

export const businessSignupUrl = (planId?: string): string =>
  planId ? `${BUSINESS_SIGNUP_URL}?plan=${encodeURIComponent(planId)}` : BUSINESS_SIGNUP_URL;

export type CatalogPrice = {
  amount: number;
  currency: string;
  available: boolean;
  interval: "month" | "year" | null;
};

export type BusinessPlan = {
  id: string;
  name: string;
  description: string;
  popular: boolean;
  features: string[];
  limits: { brands: number; postsPerMonth: number; leadsPerMonth: number; emailsPerMonth: number };
  monthly: CatalogPrice | null;
  annual: CatalogPrice | null;
  signupUrl: string;
};

export type BusinessCatalogItem = {
  id: string;
  section: "addon" | "pay_as_you_go";
  name: string;
  description: string;
  comingSoon: boolean;
  price: CatalogPrice | null;
};

export type BusinessOverage = {
  id: string;
  name: string;
  unit: string;
  price: CatalogPrice | null;
};

export type BusinessCatalog = {
  version: 1;
  productLine: "business";
  zone: "A" | "B" | "C";
  countryCode: string | null;
  trial: { days: number; plan: string; cardRequired: false };
  signupUrl: string;
  plans: BusinessPlan[];
  items: BusinessCatalogItem[];
  overage: BusinessOverage[];
};

const price = (amount: number, interval: CatalogPrice["interval"]): CatalogPrice => ({
  amount,
  currency: "usd",
  available: false,
  interval,
});

export const BUSINESS_CATALOG_FALLBACK: BusinessCatalog = {
  version: 1,
  productLine: "business",
  zone: "A",
  countryCode: null,
  trial: { days: BUSINESS_TRIAL_DAYS, plan: "scale", cardRequired: false },
  signupUrl: BUSINESS_SIGNUP_URL,
  plans: [
    {
      id: "growth",
      name: "Growth",
      description: "Strategy, content & basic SEO for solo founders",
      popular: false,
      features: [
        "Brand voice & strategy",
        "30 posts/month",
        "7-day content calendar",
        "Basic SEO tools",
        "2 social platforms",
      ],
      limits: { brands: 1, postsPerMonth: 30, leadsPerMonth: 0, emailsPerMonth: 0 },
      monthly: price(3900, "month"),
      annual: price(37400, "year"),
      signupUrl: businessSignupUrl("growth"),
    },
    {
      id: "scale",
      name: "Scale",
      description: "Lead engine + full SEO for growing teams",
      popular: true,
      features: [
        "Everything in Growth",
        "60 posts/month",
        "100 leads/month",
        "500 outreach emails/month",
        "Full SEO + schema",
        "Pipeline CRM",
        "14 & 30-day calendars",
      ],
      limits: { brands: 2, postsPerMonth: 60, leadsPerMonth: 100, emailsPerMonth: 500 },
      monthly: price(8900, "month"),
      annual: price(85400, "year"),
      signupUrl: businessSignupUrl("scale"),
    },
    {
      id: "pro",
      name: "Pro",
      description: "Unified inbox + AI replies at scale",
      popular: false,
      features: [
        "Everything in Scale",
        "300 leads/month",
        "1,500 outreach emails/month",
        "WhatsApp, Messenger & Instagram inbox (2 seats)",
        "AI reply assistant",
        "Monthly SEO audits",
      ],
      limits: { brands: 3, postsPerMonth: 120, leadsPerMonth: 300, emailsPerMonth: 1500 },
      monthly: price(14900, "month"),
      annual: price(143000, "year"),
      signupUrl: businessSignupUrl("pro"),
    },
  ],
  items: [
    { id: "brand_slot", section: "addon", name: "Extra brand slot", description: "Manage an additional brand workspace", comingSoon: false, price: price(900, "month") },
    { id: "inbox_seat", section: "addon", name: "Inbox seat", description: "Extra Pro inbox seat for teammates handling WhatsApp, Messenger, and Instagram", comingSoon: false, price: price(1500, "month") },
    { id: "competitor_watch", section: "addon", name: "Competitor Watch", description: "Track competitor social posts and SEO changes weekly", comingSoon: false, price: price(800, "month") },
    { id: "video_credits", section: "addon", name: "AI Video Clips", description: "Short-form AI video clips for your brand (coming soon)", comingSoon: true, price: price(1200, "month") },
    { id: "lead_pack_500", section: "pay_as_you_go", name: "Lead Pack (500 leads)", description: "500 extra leads on top of your monthly allowance. Cheaper than overage.", comingSoon: false, price: price(2900, null) },
    { id: "email_pack_2000", section: "pay_as_you_go", name: "Email Pack (2,000 emails)", description: "2,000 extra outreach emails on top of your monthly allowance. Cheaper than overage.", comingSoon: false, price: price(1900, null) },
    { id: "seo_audit", section: "pay_as_you_go", name: "Deep SEO Audit", description: "Comprehensive site audit with actionable report PDF", comingSoon: false, price: price(4900, null) },
    { id: "whatsapp_connect", section: "pay_as_you_go", name: "WhatsApp Connect setup", description: "Guided WhatsApp Business number connection for your brand workspace", comingSoon: false, price: price(4900, null) },
  ],
  overage: [
    { id: "lead_overage", name: "Extra leads", unit: "lead", price: price(10, null) },
    { id: "email_overage", name: "Extra outreach emails", unit: "email", price: price(1, null) },
  ],
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isPlan = (value: unknown): value is BusinessPlan =>
  isRecord(value) &&
  typeof value.id === "string" &&
  typeof value.name === "string" &&
  typeof value.signupUrl === "string" &&
  Array.isArray(value.features) &&
  value.features.every((feature) => typeof feature === "string") &&
  isRecord(value.limits);

const isItem = (value: unknown): value is BusinessCatalogItem =>
  isRecord(value) &&
  typeof value.id === "string" &&
  typeof value.name === "string" &&
  (value.section === "addon" || value.section === "pay_as_you_go");

/** Only accept a feed whose shape we know; anything else falls back. */
export const parseBusinessCatalog = (value: unknown): BusinessCatalog | null => {
  if (!isRecord(value)) return null;
  if (value.version !== 1 || value.productLine !== "business") return null;
  if (!Array.isArray(value.plans) || value.plans.length === 0 || !value.plans.every(isPlan)) return null;
  if (!Array.isArray(value.items) || !value.items.every(isItem)) return null;
  if (!Array.isArray(value.overage)) return null;
  if (value.zone !== "A" && value.zone !== "B" && value.zone !== "C") return null;
  return value as BusinessCatalog;
};

export const formatCatalogPrice = (value: CatalogPrice | null): string => {
  if (!value) return "—";
  const whole = value.amount % 100 === 0;
  const text = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: value.currency.toUpperCase(),
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: Number.isInteger(value.amount) ? 2 : 4,
  }).format(value.amount / 100);
  if (value.interval === "month") return `${text}/mo`;
  if (value.interval === "year") return `${text}/yr`;
  return text;
};

export const BUSINESS_ZONE_LABELS: Record<BusinessCatalog["zone"], string> = {
  A: "Standard pricing",
  B: "Adjusted for mid-PPP regions",
  C: "Emerging market pricing",
};
