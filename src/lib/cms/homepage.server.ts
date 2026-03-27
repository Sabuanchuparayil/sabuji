import "server-only";

import path from "node:path";
import { promises as fs } from "node:fs";

export interface HeroTextContent {
  badge: string;
  titleLead: string;
  titleAccent: string;
  description: string;
  trustLine: string;
  proofLine: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
}

export interface HeroVisualMetric {
  label: string;
  value: string;
  color: string;
  position: string;
  delay: string;
}

export interface CmsFeature {
  title: string;
  desc: string;
  color: string;
  iconKey: string;
}

export interface CmsStep {
  step: string;
  title: string;
  desc: string;
}

export interface CmsWorkflowMoment {
  title: string;
  detail: string;
}

export interface EnterpriseDifferentiator {
  title: string;
  desc: string;
  accent: string;
  iconKey: string;
}

export interface HomeCmsContent {
  nav: {
    howItWorks: string;
    features: string;
    advanced: string;
    experience: string;
    results: string;
    pricing: string;
  };
  assets: {
    heroIllustration: string;
    commandCenterIllustration: string;
  };
  heroText: HeroTextContent;
  heroVisual: {
    score: number;
    metrics: HeroVisualMetric[];
  };
  stats: Array<{ value: number; suffix: string; label: string }>;
  pulseSteps: CmsStep[];
  features: CmsFeature[];
  advancedFeatures: CmsFeature[];
  signaturePillars: string[];
  workflowMoments: CmsWorkflowMoment[];
  brandSignals: string[];
  momentumStories: Array<{ company: string; outcome: string }>;
  enterpriseDifferentiators: EnterpriseDifferentiator[];
}

export const DEFAULT_HOME_CMS_CONTENT: HomeCmsContent = {
  nav: {
    howItWorks: "How It Works",
    features: "Features",
    advanced: "Advanced",
    experience: "Experience",
    results: "Results",
    pricing: "Pricing",
  },
  assets: {
    heroIllustration: "/images/sabuji-enterprise-hero.svg",
    commandCenterIllustration: "/images/sabuji-command-center.svg",
  },
  heroText: {
    badge: "AI Growth OS For Modern Brands",
    titleLead: "From digital chaos to",
    titleAccent: "measurable momentum.",
    description:
      "One command center for web, social, SEO, ads, and AI execution. Diagnose faster, ship smarter campaigns, and scale with clarity.",
    trustLine:
      "Trusted by agencies and enterprise teams across GCC and India for premium, multilingual growth execution.",
    proofLine: "Free Pulse Check · No credit card required · GTM-ready insights in 30 seconds",
    primaryCtaLabel: "Start Your Pulse Check",
    primaryCtaHref: "/auth/signup",
    secondaryCtaLabel: "Watch platform story",
    secondaryCtaHref: "#experience",
  },
  heroVisual: {
    score: 92,
    metrics: [
      { label: "SEO Health", value: "92", color: "emerald", position: "top-4 -start-4 sm:top-8 sm:-start-8", delay: "0s" },
      { label: "Campaign Lift", value: "+38%", color: "violet", position: "bottom-12 -end-2 sm:bottom-16 sm:-end-4", delay: "0.5s" },
      { label: "Weekly ROI", value: "4.7x", color: "amber", position: "-bottom-2 start-4 sm:bottom-0 sm:start-8", delay: "1s" },
    ],
  },
  stats: [
    { value: 87, suffix: "%", label: "Average score improvement in 90 days" },
    { value: 6, suffix: "s", label: "Seconds to generate a Presence Score" },
    { value: 18, suffix: "+", label: "Platform capabilities integrated" },
    { value: 8, suffix: "+", label: "Languages with RTL support" },
  ],
  pulseSteps: [
    { step: "01", title: "Brand Profile", desc: "Tell us about your business, goals, and target audience." },
    { step: "02", title: "Channel Connect", desc: "Link your website URL and all your social accounts." },
    { step: "03", title: "Web Presence Scan", desc: "We crawl and analyze your website — SEO, meta tags, content quality." },
    { step: "04", title: "Social Snapshot", desc: "We pull real-time metrics from every connected channel." },
    { step: "05", title: "Pulse Analysis", desc: "AI processes everything and identifies strengths, gaps, and opportunities." },
    { step: "06", title: "Presence Score", desc: "Your digital health, scored 0-100. One number. Full clarity." },
  ],
  features: [
    { title: "Presence Score", desc: "One number. All your channels. Website, SEO, and every social platform unified into a single score. Know where you stand instantly.", color: "indigo", iconKey: "presence" },
    { title: "Brand Voice DNA", desc: "AI auto-extracts your unique voice archetype, tone, vocabulary, and writing style from existing content. Every piece stays on-brand.", color: "emerald", iconKey: "voice" },
    { title: "Intelligence Brief", desc: "Competitive SWOT analysis, audience insights, channel opportunities, and quick wins — generated from your actual data.", color: "violet", iconKey: "intelligence" },
    { title: "90-Day Strategy Engine", desc: "Focused AI-driven discovery sessions produce actionable strategies with content pillars, platform tactics, and milestone tracking.", color: "amber", iconKey: "strategy" },
    { title: "Creative Studio", desc: "Content calendar, creative assets, and brand vault — all in one place. Manage approvals, schedule posts, and keep every asset organized.", color: "rose", iconKey: "creative" },
    { title: "Multi-brand Architecture", desc: "Manage 1 brand or 100. Full data isolation, role-based access, dedicated portals, and Mission Control for your portfolio.", color: "sky", iconKey: "multiBrand" },
  ],
  advancedFeatures: [
    { title: "Competitor Intelligence", desc: "Track competitor websites and crawls from the Analysis tab; deeper alerting and SWOT automation are rolling out.", color: "rose", iconKey: "competitor" },
    { title: "Trend Radar", desc: "Roadmap: trending topics and format signals across platforms (partial data via intelligence service today).", color: "violet", iconKey: "trend" },
    { title: "ROI Analytics & Reports", desc: "ROI narratives and report exports live in the dashboard; scheduled executive PDFs and forecasting are expanding.", color: "emerald", iconKey: "roi" },
    { title: "Ad Campaign Manager", desc: "Full ad campaign management — create campaigns, ad sets, and creatives, monitor live spend and performance insights across connected platforms.", color: "amber", iconKey: "campaign" },
    { title: "Content A/B Testing", desc: "Studio A/B tests and AI swipe sessions: one draft post per variant, metrics on published content, winner pick or promote.", color: "indigo", iconKey: "abTesting" },
    { title: "Client Portal", desc: "Branded stakeholder portals with approval workflows, brand asset libraries, project briefs, and real-time status updates.", color: "sky", iconKey: "portal" },
    { title: "Market Intelligence", desc: "Regional benchmarks and calendars where enabled; broader market packs for GCC/India/global are on the roadmap.", color: "emerald", iconKey: "market" },
    { title: "Team & Task Management", desc: "Team Hub for roster; brand-level tasks and milestones — expand from the Strategy and Studio tabs.", color: "amber", iconKey: "task" },
    { title: "Webhook & API Integrations", desc: "Connect your workspace to existing tools via webhooks and REST APIs. Create, test, and monitor endpoint delivery — fully configurable per agency.", color: "rose", iconKey: "integration" },
    { title: "Marketplace Publisher", desc: "List and sync products across Noon, Amazon, Flipkart, Shopify, and more. AI generates optimised marketplace listings from your product catalog.", color: "emerald", iconKey: "market" },
  ],
  signaturePillars: [
    "Presence Graph: website, social, SEO, and paid channels in one live system.",
    "AI Brand Brain: voice, messaging, and audience intelligence tuned to your market.",
    "Campaign Flow Engine: strategy to content to approvals to publishing without tool switching.",
  ],
  workflowMoments: [
    { title: "Discover", detail: "Run a 30-second Pulse Check and map every brand touchpoint instantly." },
    { title: "Design", detail: "Generate strategy, content pillars, and creative directions with AI copilots." },
    { title: "Deploy", detail: "Launch campaigns, monitor live performance, and adapt in real-time." },
  ],
  brandSignals: [
    "Purpose-built for GCC and India enterprise growth teams.",
    "One executive workspace for strategy, publishing, approvals, and intelligence.",
    "Multilingual + RTL-ready platform designed for cross-market scale.",
  ],
  momentumStories: [
    { company: "Enterprise Agency, Dubai", outcome: "Reduced strategy turnaround by 62% with AI-assisted planning and unified approvals." },
    { company: "Retail Group, Riyadh", outcome: "Improved cross-channel consistency and campaign velocity across 5 brands in 4 weeks." },
    { company: "Growth Studio, Bengaluru", outcome: "Unified stakeholder approvals, localization, and reporting across 12 client accounts." },
  ],
  enterpriseDifferentiators: [
    {
      title: "GCC + India Localization",
      desc: "Enterprise-grade localization workflows with Arabic + Indian language support, RTL layouts, and market-native messaging controls.",
      accent: "from-indigo-500 to-violet-500",
      iconKey: "global",
    },
    {
      title: "Executive Control Layer",
      desc: "Role-based workflows for agency leaders, marketing heads, and stakeholders with auditable activity and controlled approvals.",
      accent: "from-emerald-500 to-cyan-500",
      iconKey: "control",
    },
    {
      title: "Luxury Brand Safety",
      desc: "On-brand AI generation, policy-aware publishing, and campaign quality safeguards for premium and regulated sectors.",
      accent: "from-amber-500 to-rose-500",
      iconKey: "shield",
    },
  ],
};

const CMS_FILE_PATH = path.join(process.cwd(), "content", "homepage.json");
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

export async function getHomeCmsContent(): Promise<HomeCmsContent> {
  const parsed = await readCmsFileObject();
  return deepMerge(DEFAULT_HOME_CMS_CONTENT, parsed);
}

export async function saveHomeCmsContent(content: unknown): Promise<HomeCmsContent> {
  if (!isRecord(content)) {
    throw new Error("CMS update payload must be a JSON object.");
  }

  let savedSnapshot: HomeCmsContent = DEFAULT_HOME_CMS_CONTENT;
  cmsWriteQueue = cmsWriteQueue.then(async () => {
    const currentFile = await readCmsFileObject();
    const mergedCurrent = deepMerge(DEFAULT_HOME_CMS_CONTENT, currentFile);
    const merged = deepMerge(mergedCurrent, content);
    await fs.mkdir(path.dirname(CMS_FILE_PATH), { recursive: true });
    await fs.writeFile(CMS_FILE_PATH, `${JSON.stringify(merged, null, 2)}\n`, "utf-8");
    savedSnapshot = merged;
  });

  await cmsWriteQueue;
  return savedSnapshot;
}
