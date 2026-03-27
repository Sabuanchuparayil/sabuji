import "server-only";

import path from "node:path";
import { promises as fs } from "node:fs";
import { MARKETING_PAGE_SLUGS } from "./marketing.types";
import type {
  MarketingCmsContent,
  MarketingHomepageCms,
  MarketingPageSlug,
  MarketingStubPageCms,
} from "./marketing.types";

export type {
  MarketingCmsContent,
  MarketingHomepageCms,
  MarketingPageSlug,
  MarketingPlanCms,
  MarketingPlanFeature,
  MarketingStubPageCms,
} from "./marketing.types";

export { MARKETING_PAGE_SLUGS } from "./marketing.types";

const DEFAULT_PAGES: Record<MarketingPageSlug, MarketingStubPageCms> = {
  about: {
    eyebrow: "Our story",
    heading: "Every market has a pulse. We read it.",
    description:
      "Futureglob builds Sabuji — the intelligent growth OS for modern brands. Strategy, content, marketplace, and analytics.",
  },
  "pulse-check": {
    eyebrow: "Get your score in seconds",
    heading: "Your brand's digital health",
    description:
      "Enter your URL and get a comprehensive Presence Score in 30 seconds — no signup required.",
  },
  "strategy-engine": {
    eyebrow: "AI-powered strategy",
    heading: "90-Day Strategy Engine",
    description:
      "AI-powered discovery sessions that produce actionable marketing strategies with content pillars, cadence, and milestones.",
  },
  "content-studio": {
    eyebrow: "Create & publish",
    heading: "Multilingual Content Studio",
    description:
      "Generate native-quality content in 8 languages with full RTL support. Not translated — written natively.",
  },
  marketplace: {
    eyebrow: "Commerce enabler",
    heading: "One catalogue. Every marketplace.",
    description:
      "List and sync products across Noon, Amazon, Flipkart, and 10+ platforms with AI-optimised listings.",
  },
  analytics: {
    eyebrow: "Measure & grow",
    heading: "Performance Analytics",
    description:
      "Track engagement, ROI, and growth across all channels with AI-powered insights and executive reports.",
  },
  "api-docs": {
    eyebrow: "Developer tools",
    heading: "Build on Sabuji",
    description:
      "Connect your workspace to existing tools via webhooks and REST APIs. Full documentation for every endpoint.",
  },
  "partner-programme": {
    eyebrow: "Partner with us",
    heading: "Grow with Sabuji",
    description:
      "Join our partner programme — white-label the platform, earn recurring commission, and scale your agency.",
  },
};

export const DEFAULT_MARKETING_CMS_CONTENT: MarketingCmsContent = {
  homepage: {
    hero: {
      badge: "The intelligent Growth OS for Modern Brands",
      titleLine1: "Your brand's",
      titleGradient: "digital intelligence",
      titleLine2: "starts here.",
      subtitle:
        "Sabuji reads the pulse of your market — its cultural rhythms, platform behaviours, buying cycles, and language patterns — then turns that intelligence into strategy, content, and growth. Wherever you compete.",
      primaryCta: { label: "Get your free Pulse Check", href: "/auth/signup" },
      secondaryCta: { label: "▶ See the platform", href: "#preview" },
      trustBullets: ["30-second setup", "No credit card required", "8 languages supported"],
      scoreDialScore: 74,
      heroCard: {
        headerLabel: "Live Pulse Check",
        updatedLabel: "Updated 2s ago",
        trendNote: "↑ 12 pts vs last month",
        metrics: [
          { val: "92", label: "SEO Health", isUp: true },
          { val: "+38%", label: "Engagement", isUp: true },
          { val: "4.7x", label: "Avg ROI", isWarn: true },
        ],
      },
    },
    stats: [
      { value: 47, suffix: "%", label: "Average score improvement in 90 days" },
      { value: 30, suffix: "s", label: "Seconds to your first Pulse score" },
      { value: 83, suffix: "+", label: "Intelligence capabilities built in" },
      { value: 8, suffix: "", label: "Languages. Native, not translated." },
    ],
    pulse: {
      eyebrow: "How it works",
      headingLine1: "One URL.",
      headingLine2: "Complete digital picture.",
      description:
        "Sabuji's Pulse engine crawls your entire digital footprint in 30 seconds and surfaces what matters — scored, prioritised, and ready to act on.",
      steps: [
        {
          num: "01",
          title: "Enter your website URL",
          desc: "No setup, no forms, no credit card. Sabuji takes it from here.",
        },
        {
          num: "02",
          title: "Deep digital crawl",
          desc: "We scan your website, SEO, metadata, page speed, and content quality in real time.",
        },
        {
          num: "03",
          title: "Social and competitive audit",
          desc: "We pull metrics from all connected channels and benchmark you against your top competitors.",
        },
        {
          num: "04",
          title: "AI synthesis",
          desc: "Claude AI processes every signal and identifies your strengths, gaps, and top opportunities.",
        },
        {
          num: "05",
          title: "Presence Score delivered",
          desc: "One number, 0-100, with a full SWOT, quick wins, and a ready-to-act strategy brief.",
        },
      ],
    },
    features: {
      eyebrow: "Platform capabilities",
      heading: "Everything in one place.",
      ctaLabel: "See all features →",
      ctaHref: "/auth/signup",
      cards: [
        {
          icon: "◎",
          color: "purple",
          title: "Presence Score",
          desc: "One number. All channels. Website, SEO, and every social platform unified into a single scored digital health report.",
          tag: "Live",
          tagClass: "live",
        },
        {
          icon: "🧬",
          color: "green",
          title: "Brand Voice DNA",
          desc: "AI extracts your exact voice archetype, tone, and vocabulary from existing content — in 8 languages natively.",
          tag: "Live",
          tagClass: "live",
        },
        {
          icon: "◈",
          color: "orange",
          title: "90-Day Strategy Engine",
          desc: "Conversational AI discovery sessions produce full marketing strategies with content pillars, cadence, and milestones.",
          tag: "Live",
          tagClass: "live",
        },
        {
          icon: "◉",
          color: "blue",
          title: "Multilingual Content Studio",
          desc: "Generate native-quality content in Arabic, Hindi, Urdu, Bengali, Tamil, Telugu, Malayalam, and English — with full RTL support.",
          tag: "Live · 8 languages",
          tagClass: "live",
          span2: true,
        },
        {
          icon: "▦",
          color: "red",
          title: "Content Swipe",
          desc: "Batch-generate 20 variations and swipe to approve. The fastest content review workflow available.",
          tag: "Live",
          tagClass: "live",
        },
        {
          icon: "⬡",
          color: "pink",
          title: "Agency OS",
          desc: "Full white-label platform with multi-client workspace, RBAC, approvals, and branded client portals.",
          tag: "Live",
          tagClass: "live",
        },
        {
          icon: "◧",
          color: "purple",
          title: "AI Product Photography",
          desc: "Transform phone photos into studio-quality marketplace imagery across all formats in seconds.",
          tag: "Beta",
          tagClass: "beta",
        },
        {
          icon: "▶",
          color: "green",
          title: "UGC Video Engine",
          desc: "AI-generated testimonial, unboxing, and lifestyle reel videos without real influencers or studios.",
          tag: "Coming soon",
          tagClass: "soon",
        },
      ],
    },
    intelligence: {
      eyebrow: "Market Intelligence",
      headingLine1: "Every market",
      headingLine2: "has a pulse.",
      description:
        "We go deeper than any platform — cultural calendars, native languages, marketplace dynamics, and compliance guidance built in from day one.",
      chartTitle: "Internet penetration by market",
      chartSubtitle: "Social + mobile reach",
      cards: [
        {
          icon: "🌙",
          bg: "rgba(108,71,255,0.12)",
          title: "Islamic calendar engine",
          desc: "Auto-calculates Ramadan, Eid, and 40+ cultural moments. Dates shift 11 days each year — always accurate.",
        },
        {
          icon: "🗣️",
          bg: "rgba(0,229,160,0.1)",
          title: "8 native languages",
          desc: "Arabic, Hindi, Urdu, Bengali, Tamil, Telugu, Malayalam, English — generated natively, not translated.",
        },
        {
          icon: "📊",
          bg: "rgba(255,179,71,0.1)",
          title: "Industry benchmarks",
          desc: "See how your Presence Score compares to others in your industry. Know exactly where you lead and where the gap is.",
        },
        {
          icon: "⚠️",
          bg: "rgba(255,107,107,0.1)",
          title: "Compliance intelligence",
          desc: "NMC, ASCI, PMDA and more — market-specific regulatory flags surface automatically, so you never publish blind.",
        },
      ],
    },
    marketData: [
      { flag: "🇦🇪", name: "UAE", social: 100, score: "100%" },
      { flag: "🇸🇦", name: "Saudi Arabia", social: 89, score: "89%" },
      { flag: "🇮🇳", name: "India", social: 45, score: "52%" },
      { flag: "🇵🇰", name: "Pakistan", social: 28, score: "46%" },
      { flag: "🇧🇩", name: "Bangladesh", social: 34, score: "44%" },
    ],
    preview: {
      eyebrow: "Platform in motion",
      headingLine1: "The command center",
      headingLine2: "your brand deserves.",
      description: "Strategy, content, approvals, marketplace, and intelligence — one screen.",
      sidebarItems: [
        "Overview",
        "Pulse",
        "Strategy",
        "Content",
        "Marketplace",
        "Intelligence",
        "Analytics",
        "Clients",
      ],
      overviewTitle: "Brand Overview",
      overviewBadge: "Live · 3 accounts",
      kpis: [
        { val: "74", label: "Presence Score" },
        { val: "↑38%", label: "Engagement", green: true },
        { val: "12", label: "Posts / week" },
        { val: "4.7x", label: "Avg ROI", green: true },
      ],
    },
    marketplace: {
      eyebrow: "Commerce enabler",
      headingLine1: "One catalogue.",
      headingLine2: "Every marketplace.",
      description:
        "From product photo to AI-optimised listing to published on Noon, Amazon, Flipkart, and 10+ more — all from one place.",
    },
    marketplaceLogos: [
      { icon: "🛍️", name: "Noon", region: "UAE/KSA" },
      { icon: "📦", name: "Amazon", region: "Global" },
      { icon: "🎯", name: "Flipkart", region: "India" },
      { icon: "🏪", name: "Meesho", region: "India" },
      { icon: "🛒", name: "Daraz", region: "Pakistan" },
      { icon: "🍵", name: "JioMart", region: "India" },
      { icon: "💄", name: "Namshi", region: "GCC" },
      { icon: "📱", name: "Chaldal", region: "BD" },
    ],
    regions: {
      eyebrow: "Market coverage",
      heading: "We read every one.",
      description:
        "Deep cultural intelligence, native language content, and platform-specific strategy — for every market where your brand competes.",
    },
    regionData: [
      { flag: "🇦🇪", name: "UAE", users: "11.3M users", platforms: ["WhatsApp", "TikTok", "LinkedIn"] },
      { flag: "🇸🇦", name: "Saudi Arabia", users: "38.8M users", platforms: ["Snapchat", "YouTube", "X"] },
      { flag: "🇮🇳", name: "India", users: "600M+ users", platforms: ["YouTube", "WhatsApp", "Shorts"] },
      { flag: "🇵🇰", name: "Pakistan", users: "50M users", platforms: ["Facebook", "YouTube", "WhatsApp"] },
      { flag: "🇧🇩", name: "Bangladesh", users: "60M users", platforms: ["Facebook", "TikTok", "YouTube"] },
    ],
    proof: {
      eyebrow: "Momentum stories",
      headingLine1: "Teams that moved",
      headingLine2: "from chaos to clarity.",
    },
    testimonials: [
      {
        text: "We replaced Notion, Hootsuite, and two freelancers with Sabuji. Our agency now delivers strategies in 24 hours instead of two weeks.",
        name: "Layla Al-Rashidi",
        role: "Founder, Orbit Digital — Dubai",
        init: "LA",
        grad: "linear-gradient(135deg,#6c47ff,#a896ff)",
      },
      {
        text: "The Arabic content generation is genuinely native. Our UAE engagement jumped 3x the month we switched. Nothing else does this for our market.",
        name: "Ravi Krishnamurthy",
        role: "CMO, FreshTable — Bengaluru",
        init: "RK",
        grad: "linear-gradient(135deg,#00e5a0,#409aff)",
      },
      {
        text: "We manage 18 clients across multiple high-growth markets. The cultural calendar alone saves 10 hours a month. The ROI reports seal every renewal.",
        name: "Ahmad Siddique",
        role: "Director, Velocity Agency — Karachi",
        init: "AS",
        grad: "linear-gradient(135deg,#ffb347,#ff6b6b)",
      },
    ],
    pricing: {
      eyebrow: "Simple pricing",
      heading: "Start free. Scale fast.",
      description: "No long-term contracts. Upgrade, downgrade, or cancel anytime.",
      saveBadge: "Save 20%",
      monthlyLabel: "Monthly",
      annualLabel: "Annual",
      creditsFooterTitle: "Need more credits?",
      creditsFooterSubtitle:
        "Top up any plan mid-cycle — credits never expire within your billing period.",
      topUps: [
        { credits: "500 credits", price: "$19" },
        { credits: "2,000 credits", price: "$49" },
        { credits: "5,000 credits", price: "$99" },
      ],
    },
    plans: [
      {
        tier: "Free",
        isFree: true,
        desc: "Get started. No credit card ever.",
        f: [
          { t: "1 brand", y: true },
          { t: "50 AI credits / month", y: true },
          { t: "Pulse Check (1/month)", y: true },
          { t: "English only", y: true },
          { t: "No marketplace listings", y: false },
          { t: "No team members", y: false },
        ],
        cta: "Start for free",
      },
      {
        tier: "Starter",
        m: 49,
        a: 39,
        desc: "For solo founders and single brands.",
        f: [
          { t: "1 brand", y: true },
          { t: "500 AI credits / month", y: true },
          { t: "2 team members", y: true },
          { t: "English + 1 language", y: true },
          { t: "1 marketplace platform", y: true },
          { t: "5 social accounts", y: true },
        ],
        cta: "Start free trial",
      },
      {
        tier: "Growth",
        m: 149,
        a: 119,
        desc: "For SMEs and growing agencies.",
        f: [
          { t: "5 brands", y: true },
          { t: "2,000 AI credits / month", y: true },
          { t: "5 team members", y: true },
          { t: "Any 3 languages + RTL", y: true },
          { t: "3 marketplace platforms", y: true },
          { t: "Cultural calendar", y: true },
          { t: "Client approval workflow", y: true },
        ],
        cta: "Start free trial",
        featured: true,
      },
      {
        tier: "Agency",
        m: 299,
        a: 239,
        desc: "Full OS for professional agencies.",
        f: [
          { t: "Unlimited brands", y: true },
          { t: "10,000 AI credits / month", y: true },
          { t: "Unlimited team members", y: true },
          { t: "All 8 languages + RTL", y: true },
          { t: "All marketplaces", y: true },
          { t: "White-label platform", y: true },
          { t: "20% affiliate commission", y: true },
        ],
        cta: "Get started",
      },
    ],
    closingCta: {
      headingLine1: "See your Presence Score",
      headingLine2: "in 30 seconds.",
      subtitleBeforeLogo: "Enter your website URL. ",
      subtitleAfterLogo: "Sabuji does the rest.",
      inputPlaceholder: "yourbrand.com or @yourbrand",
      buttonLabel: "Run Pulse Check →",
      buttonHref: "/auth/signup",
      footItems: ["Free forever plan", "No credit card required", "GTM-ready in 30 seconds"],
    },
  },
  pages: DEFAULT_PAGES,
};

const CMS_FILE_PATH = path.join(process.cwd(), "content", "marketing.json");
let cmsWriteQueue: Promise<void> = Promise.resolve();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function deepMerge<T>(base: T, override: unknown): T {
  if (Array.isArray(base)) {
    return (Array.isArray(override) ? override : base) as T;
  }
  if (isRecord(base)) {
    const output: Record<string, unknown> = { ...base };
    const source = isRecord(override) ? override : {};
    for (const [key, baseValue] of Object.entries(base)) {
      output[key] = deepMerge(baseValue as unknown, source[key]);
    }
    for (const [key, sourceValue] of Object.entries(source)) {
      if (!(key in output)) {
        output[key] = sourceValue;
      }
    }
    return output as T;
  }
  return (override === undefined ? base : override) as T;
}

async function readCmsFileObject(): Promise<Record<string, unknown>> {
  try {
    const raw = await fs.readFile(CMS_FILE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as unknown;
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function normalizePages(
  pages: Record<string, MarketingStubPageCms | undefined> | undefined
): Record<MarketingPageSlug, MarketingStubPageCms> {
  const merged = { ...DEFAULT_PAGES };
  if (!pages || !isRecord(pages)) return merged;
  for (const slug of MARKETING_PAGE_SLUGS) {
    const row = pages[slug];
    if (row && isRecord(row)) {
      merged[slug] = deepMerge(DEFAULT_PAGES[slug], row);
    }
  }
  return merged;
}

export async function getMarketingCmsContent(): Promise<MarketingCmsContent> {
  const parsed = await readCmsFileObject();
  const withHome = deepMerge(DEFAULT_MARKETING_CMS_CONTENT, parsed) as MarketingCmsContent;
  return {
    ...withHome,
    pages: normalizePages(withHome.pages as Record<string, MarketingStubPageCms | undefined>),
  };
}

export async function saveMarketingCmsContent(content: unknown): Promise<MarketingCmsContent> {
  if (!isRecord(content)) {
    throw new Error("CMS update payload must be a JSON object.");
  }

  let resolve!: (v: MarketingCmsContent) => void;
  let reject!: (e: unknown) => void;
  const result = new Promise<MarketingCmsContent>((res, rej) => { resolve = res; reject = rej; });

  cmsWriteQueue = cmsWriteQueue.then(async () => {
    try {
      const currentFile = await readCmsFileObject();
      const mergedCurrent = deepMerge(DEFAULT_MARKETING_CMS_CONTENT, currentFile) as MarketingCmsContent;
      const mergedFull = deepMerge(mergedCurrent, content) as MarketingCmsContent;
      mergedFull.pages = normalizePages(mergedFull.pages as Record<string, MarketingStubPageCms | undefined>);
      await fs.mkdir(path.dirname(CMS_FILE_PATH), { recursive: true });
      await fs.writeFile(CMS_FILE_PATH, `${JSON.stringify(mergedFull, null, 2)}\n`, "utf-8");
      resolve(mergedFull);
    } catch (e) {
      reject(e);
    }
  });

  return result;
}
