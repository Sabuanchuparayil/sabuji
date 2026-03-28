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
  };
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
}
