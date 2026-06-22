import "server-only";

import path from "node:path";
import { promises as fs } from "node:fs";
import type { MarketingCmsContent } from "./marketing.types";

export type { MarketingCmsContent, MarketingHomepageCms } from "./marketing.types";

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
        { num: "01", title: "Enter your website URL", desc: "No setup, no forms, no credit card. Sabuji takes it from here." },
        { num: "02", title: "Deep digital crawl", desc: "We scan your website, SEO, metadata, page speed, and content quality in real time." },
        { num: "03", title: "Social and competitive audit", desc: "We pull metrics from all connected channels and benchmark you against your top competitors." },
        { num: "04", title: "AI synthesis", desc: "Our multi-model AI engine — powered by leading models from Anthropic, OpenAI, and Google — synthesises every signal to surface your strengths, gaps, and top opportunities." },
        { num: "05", title: "Presence Score delivered", desc: "One number, 0-100, with a full SWOT, quick wins, and a ready-to-act strategy brief." },
      ],
    },
    features: {
      eyebrow: "Platform capabilities",
      heading: "Everything in one place.",
      ctaLabel: "See all features →",
      ctaHref: "/auth/signup",
      cards: [
        { icon: "◎", color: "purple", title: "Presence Score", desc: "One number. All channels. Website, SEO, and every social platform unified into a single scored digital health report.", tag: "Live", tagClass: "live" },
        { icon: "🧬", color: "green", title: "Brand Voice DNA", desc: "AI extracts your exact voice archetype, tone, and vocabulary from existing content — in 8 languages natively.", tag: "Live", tagClass: "live" },
        { icon: "◈", color: "orange", title: "90-Day Strategy Engine", desc: "Conversational AI discovery sessions produce full marketing strategies with content pillars, cadence, and milestones.", tag: "Live", tagClass: "live" },
        { icon: "◉", color: "blue", title: "Multilingual Content Studio", desc: "Generate native-quality content in Arabic, Hindi, Urdu, Bengali, Tamil, Telugu, Malayalam, and English — with full RTL support.", tag: "Live · 8 languages", tagClass: "live" },
        { icon: "▦", color: "red", title: "Content Swipe", desc: "Batch-generate 20 variations and swipe to approve. The fastest content review workflow available.", tag: "Live", tagClass: "live" },
        { icon: "⬡", color: "pink", title: "Agency OS", desc: "Full white-label platform with multi-client workspace, RBAC, approvals, and branded client portals.", tag: "Live", tagClass: "live" },
        { icon: "▶", color: "green", title: "AI video for social", desc: "Short clips from text or a reference image — Google Veo with Kling fallback — plus Launch-plan trials and a paid add-on with credit-based usage.", tag: "New", tagClass: "live" },
        { icon: "◆", color: "purple", title: "ROI & analytics", desc: "Channel performance, attribution-friendly reporting, and exports your clients can trust.", tag: "Live", tagClass: "live" },
        { icon: "◇", color: "orange", title: "Workflow automation", desc: "Approvals, handoffs, and notifications so nothing ships without the right sign-off.", tag: "Live", tagClass: "live" },
        { icon: "📤", color: "blue", title: "Auto-publish to social", desc: "Schedule and auto-publish to LinkedIn, X, Bluesky, YouTube, Google Business, and Threads. Instagram and Facebook auto-publish coming soon.", tag: "Live · Meta soon", tagClass: "live" },
      ],
    },
    intelligence: {
      eyebrow: "Market Intelligence",
      headingLine1: "Every market",
      headingLine2: "has a pulse.",
      description: "We go deeper than any platform — cultural calendars, native languages, and compliance guidance built in from day one.",
      chartTitle: "Internet penetration by market",
      chartSubtitle: "Social + mobile reach",
      cards: [
        { icon: "📅", bg: "rgba(108,71,255,0.12)", title: "Cultural moments engine", desc: "Auto-tracks 40+ cultural moments, festivals, and campaign windows across every market — dates that shift yearly are always accurate." },
        { icon: "🗣️", bg: "rgba(0,229,160,0.1)", title: "8 native languages", desc: "Arabic, Hindi, Urdu, Bengali, Tamil, Telugu, Malayalam & English — native AI prompts across Content Studio, strategy, ads, and campaigns." },
        { icon: "📊", bg: "rgba(255,179,71,0.1)", title: "Industry benchmarks", desc: "Compare your Presence Score to category medians with per-dimension references — seed data until live aggregates populate." },
        { icon: "⚠️", bg: "rgba(255,107,107,0.1)", title: "Compliance intelligence", desc: "NMC, ASCI, and local rules — paid-partnership disclosure, health claims, and halal sensitivity flags run before you schedule." },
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
      description: "Strategy, content, approvals, campaigns, and intelligence — one screen.",
      sidebarItems: ["Overview", "Pulse", "Strategy", "Content", "Campaigns", "Intelligence", "Analytics", "Clients"],
      overviewTitle: "Brand Overview",
      overviewBadge: "Live · 3 accounts",
      kpis: [
        { val: "74", label: "Presence Score" },
        { val: "↑38%", label: "Engagement", green: true },
        { val: "12", label: "Posts / week" },
        { val: "4.7x", label: "Avg ROI", green: true },
      ],
    },
    regions: {
      eyebrow: "Market coverage",
      heading: "We read every one.",
      description: "Deep cultural intelligence, native language content, and platform-specific strategy — for every market where your brand competes.",
    },
    regionData: [
      { flag: "🇦🇪", name: "UAE", users: "11.3M users", platforms: ["WhatsApp", "TikTok", "LinkedIn"] },
      { flag: "🇸🇦", name: "Saudi Arabia", users: "38.8M users", platforms: ["Snapchat", "YouTube", "X"] },
      { flag: "🇮🇳", name: "India", users: "600M+ users", platforms: ["YouTube", "WhatsApp", "Shorts"] },
      { flag: "🇵🇰", name: "Pakistan", users: "50M users", platforms: ["Facebook", "YouTube", "WhatsApp"] },
      { flag: "🇧🇩", name: "Bangladesh", users: "60M users", platforms: ["Facebook", "TikTok", "YouTube"] },
    ],
    proof: {
      eyebrow: "Why Sabuji",
      headingLine1: "Proof in the product,",
      headingLine2: "not just promises.",
    },
    testimonials: [
      { text: "We replaced Notion, Hootsuite, and two freelancers with Sabuji. Our agency now delivers strategies in 24 hours instead of two weeks.", name: "Layla Al-Rashidi", role: "Founder, Orbit Digital — Dubai", init: "LA", grad: "linear-gradient(135deg,#6c47ff,#a896ff)" },
      { text: "The Arabic content generation is genuinely native. Our UAE engagement jumped 3x the month we switched. Nothing else does this for our market.", name: "Ravi Krishnamurthy", role: "CMO, FreshTable — Bengaluru", init: "RK", grad: "linear-gradient(135deg,#00e5a0,#409aff)" },
      { text: "We manage 18 clients across multiple high-growth markets. The cultural calendar alone saves 10 hours a month. The ROI reports seal every renewal.", name: "Ahmad Siddique", role: "Director, Velocity Agency — Karachi", init: "AS", grad: "linear-gradient(135deg,#ffb347,#ff6b6b)" },
    ],
    pricing: {
      eyebrow: "Simple pricing",
      heading: "Start free. Scale fast.",
      description: "No long-term contracts. Upgrade, downgrade, or cancel anytime.",
    },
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

export async function getMarketingCmsContent(): Promise<MarketingCmsContent> {
  const parsed = await readCmsFileObject();
  return deepMerge(DEFAULT_MARKETING_CMS_CONTENT, parsed) as MarketingCmsContent;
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
      await fs.mkdir(path.dirname(CMS_FILE_PATH), { recursive: true });
      await fs.writeFile(CMS_FILE_PATH, `${JSON.stringify(mergedFull, null, 2)}\n`, "utf-8");
      resolve(mergedFull);
    } catch (e) {
      reject(e);
    }
  });

  return result;
}
