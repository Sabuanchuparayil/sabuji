export const MARKETING_PAGE_SLUGS = [
  "about",
  "pulse-check",
  "strategy-engine",
  "content-studio",
  "marketplace",
  "analytics",
  "api-docs",
  "partner-programme",
] as const;

export type MarketingPageSlug = (typeof MARKETING_PAGE_SLUGS)[number];

export interface MarketingStubPageCms {
  eyebrow: string;
  heading: string;
  description: string;
}

export type MarketingPlanFeature = { t: string; y: boolean };

export type MarketingPlanCms =
  | {
      tier: string;
      isFree: true;
      desc: string;
      f: MarketingPlanFeature[];
      cta: string;
      featured?: boolean;
    }
  | {
      tier: string;
      isFree?: false;
      m: number;
      a: number;
      desc: string;
      f: MarketingPlanFeature[];
      cta: string;
      featured?: boolean;
    };

export interface MarketingHomepageCms {
  hero: {
    badge: string;
    titleLine1: string;
    titleGradient: string;
    titleLine2: string;
    subtitle: string;
    primaryCta: { label: string; href: string };
    secondaryCta: { label: string; href: string };
    trustBullets: string[];
    scoreDialScore: number;
    heroCard: {
      headerLabel: string;
      updatedLabel: string;
      trendNote: string;
      metrics: Array<{ val: string; label: string; isUp?: boolean; isWarn?: boolean }>;
    };
  };
  stats: Array<{ value: number; suffix: string; label: string }>;
  pulse: {
    eyebrow: string;
    headingLine1: string;
    headingLine2: string;
    description: string;
    steps: Array<{ num: string; title: string; desc: string }>;
  };
  features: {
    eyebrow: string;
    heading: string;
    ctaLabel: string;
    ctaHref: string;
    cards: Array<{
      icon: string;
      color: string;
      title: string;
      desc: string;
      tag: string;
      tagClass: string;
      span2?: boolean;
    }>;
  };
  intelligence: {
    eyebrow: string;
    headingLine1: string;
    headingLine2: string;
    description: string;
    chartTitle: string;
    chartSubtitle: string;
    cards: Array<{ icon: string; bg: string; title: string; desc: string }>;
  };
  marketData: Array<{ flag: string; name: string; social: number; score: string }>;
  preview: {
    eyebrow: string;
    headingLine1: string;
    headingLine2: string;
    description: string;
    sidebarItems: string[];
    overviewTitle: string;
    overviewBadge: string;
    kpis: Array<{ val: string; label: string; green?: boolean }>;
  };
  marketplace: {
    eyebrow: string;
    headingLine1: string;
    headingLine2: string;
    description: string;
  };
  marketplaceLogos: Array<{ icon: string; name: string; region: string }>;
  regions: {
    eyebrow: string;
    heading: string;
    description: string;
  };
  regionData: Array<{ flag: string; name: string; users: string; platforms: string[] }>;
  proof: {
    eyebrow: string;
    headingLine1: string;
    headingLine2: string;
  };
  testimonials: Array<{ text: string; name: string; role: string; init: string; grad: string }>;
  pricing: {
    eyebrow: string;
    heading: string;
    description: string;
    saveBadge: string;
    monthlyLabel: string;
    annualLabel: string;
    topUps: Array<{ credits: string; price: string }>;
    creditsFooterTitle: string;
    creditsFooterSubtitle: string;
  };
  plans: MarketingPlanCms[];
  closingCta: {
    headingLine1: string;
    headingLine2: string;
    subtitleBeforeLogo: string;
    subtitleAfterLogo: string;
    inputPlaceholder: string;
    buttonLabel: string;
    buttonHref: string;
    footItems: string[];
  };
}

export interface MarketingCmsContent {
  homepage: MarketingHomepageCms;
  pages: Record<MarketingPageSlug, MarketingStubPageCms>;
}
