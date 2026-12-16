import "server-only";

import path from "node:path";
import { promises as fs } from "node:fs";
import type { MarketingCmsContent } from "./marketing.types";

export type { MarketingCmsContent, MarketingHomepageCms } from "./marketing.types";

export const DEFAULT_MARKETING_CMS_CONTENT: MarketingCmsContent = {
  homepage: {
    hero: {
      badge: "For agencies and multi-brand marketing teams",
      titleLine1: "Every client brand.",
      titleGradient: "One agency OS.",
      titleLine2: "Delivered under your name.",
      subtitle:
        "gives agencies and teams running several brands one workspace for presence audits, strategy, multilingual content, approvals and client reporting — so you onboard clients faster and prove results every month.",
      primaryCta: { label: "Run a free Pulse Check", href: "/auth/signup" },
      secondaryCta: { label: "▶ See the agency workspace", href: "#preview" },
      trustBullets: ["Free plan for your first brand", "No credit card required", "English + 5 regional languages"],
      audienceLink: {
        prompt: "Running a single business?",
        label: "See Sabuji Social OS →",
        href: "/business",
      },
      scoreDialScore: 74,
      heroCard: {
        headerLabel: "Sample Pulse Check",
        updatedLabel: "Example data",
        trendNote: "5 quick wins ranked by impact",
        metrics: [
          { val: "92", label: "SEO", isUp: true },
          { val: "50", label: "Social", isWarn: true },
          { val: "80", label: "Brand", isUp: true },
        ],
      },
    },
    stats: [
      { value: 6, suffix: "", label: "Content languages, written natively" },
      { value: 8, suffix: "", label: "Networks you can auto-publish to on paid plans" },
      { value: 3, suffix: "", label: "Free Pulse Checks a day, no signup" },
      { value: 1, suffix: "", label: "Workspace for every client you run" },
    ],
    pulse: {
      eyebrow: "How it works",
      headingLine1: "Audit a prospect",
      headingLine2: "before the first call.",
      description:
        "Enter any website and the free Pulse Check reads the homepage — search basics, share previews, social links and brand signals — then returns a 0–100 Presence Score with fixes specific to that site. Add the brand to your workspace for the full picture.",
      steps: [
        { num: "01", title: "Enter a client's website", desc: "No setup and no card. Up to three free checks a day." },
        { num: "02", title: "Homepage audit", desc: "Titles, meta descriptions, headings, mobile setup, structured data and share previews." },
        { num: "03", title: "Social footprint", desc: "We find the social profiles linked from the site and flag the networks that are missing." },
        { num: "04", title: "Score and quick wins", desc: "A 0–100 Presence Score with up to five fixes ranked by impact — quoted from that site, not a template." },
        { num: "05", title: "Full report in your workspace", desc: "Add the brand to your workspace to run competitor benchmarks, a SWOT and a 90-day strategy brief (uses AI credits) you can share with the client." },
      ],
    },
    features: {
      eyebrow: "The agency workspace",
      heading: "Everything a client account needs.",
      ctaLabel: "Compare features by plan →",
      ctaHref: "/pricing#compare",
      cards: [
        { icon: "⬡", color: "pink", title: "Multi-client workspace", desc: "A separate workspace per client with roles, approvals and client portals. White-label reports and portals on Enterprise.", tag: "Live", tagClass: "live" },
        { icon: "◎", color: "purple", title: "Presence Score", desc: "Score each client's website and social footprint, then re-scan to show progress in every report.", tag: "Live", tagClass: "live" },
        { icon: "🧬", color: "green", title: "Brand Voice DNA", desc: "Extract each client's tone, archetype and vocabulary from their existing content, so every post sounds like them.", tag: "Live", tagClass: "live" },
        { icon: "◈", color: "orange", title: "90-day strategy engine", desc: "AI discovery sessions turn into a client-ready strategy with content pillars, cadence and milestones.", tag: "Live", tagClass: "live" },
        { icon: "◉", color: "blue", title: "Multilingual content studio", desc: "Write in English, Arabic, Hindi, Tamil, Telugu and Malayalam — natively, with full right-to-left support for Arabic.", tag: "Live · 6 languages", tagClass: "live" },
        { icon: "▦", color: "red", title: "Content Swipe", desc: "Generate 20 variations at once and swipe to approve. Client sign-off in minutes, not email threads.", tag: "Live", tagClass: "live" },
        { icon: "◇", color: "orange", title: "Approvals and workflow", desc: "Handoffs, approvals and notifications so nothing goes live without the right sign-off — yours or the client's.", tag: "Live", tagClass: "live" },
        { icon: "📤", color: "blue", title: "Auto-publish", desc: "Schedule and auto-publish to Instagram, Facebook, LinkedIn, X, Bluesky, YouTube, Google Business and Threads.", tag: "Live", tagClass: "live" },
        { icon: "◆", color: "purple", title: "Client reporting", desc: "Channel performance and exportable reports that show clients what changed and why it matters.", tag: "Live", tagClass: "live" },
        { icon: "▶", color: "green", title: "AI video for social", desc: "Short clips from text or a reference image, as a paid add-on with credit-based usage.", tag: "New", tagClass: "live" },
      ],
    },
    intelligence: {
      eyebrow: "Market intelligence",
      headingLine1: "Global reach.",
      headingLine2: "Local fluency.",
      description:
        "English-first for clients anywhere, with native-language content, cultural calendars and local compliance checks for the UAE and GCC and India — and Tamil and English content for Sri Lanka, with its cultural calendar on the way.",
      chartTitle: "Native content languages by market",
      chartSubtitle: "Written natively, not translated",
      cards: [
        { icon: "📅", bg: "rgba(108,71,255,0.12)", title: "Cultural moments engine", desc: "Tracks festivals, holidays and campaign windows for the GCC, India, the UK and the US — including dates that move every year, like Ramadan, Eid and Diwali." },
        { icon: "🗣️", bg: "rgba(0,229,160,0.1)", title: "6 native languages", desc: "English, Arabic, Hindi, Tamil, Telugu and Malayalam across content, strategy, ads and campaigns." },
        { icon: "📊", bg: "rgba(255,179,71,0.1)", title: "Industry benchmarks", desc: "Compare a client's Presence Score with category references for each dimension. Benchmarks start from seed data and sharpen as live data grows." },
        { icon: "⚠️", bg: "rgba(255,107,107,0.1)", title: "Compliance checks", desc: "Flags paid-partnership disclosure, health claims and cultural sensitivities against UAE NMC and India ASCI guidance before you schedule — as warnings or blocks depending on severity." },
      ],
    },
    marketData: [
      { flag: "🌍", name: "Global", social: 13, score: "English" },
      { flag: "🇦🇪", name: "UAE", social: 25, score: "2 langs" },
      { flag: "🇸🇦", name: "Saudi Arabia", social: 25, score: "2 langs" },
      { flag: "🇮🇳", name: "India", social: 75, score: "6 langs" },
      { flag: "🇱🇰", name: "Sri Lanka", social: 25, score: "2 langs" },
    ],
    preview: {
      eyebrow: "Platform in motion",
      headingLine1: "Every client,",
      headingLine2: "one screen.",
      description: "Strategy, content, approvals and reporting for each brand — switch clients without switching tools.",
      sidebarItems: ["Overview", "Clients", "Pulse", "Strategy", "Content", "Approvals", "Campaigns", "Reports"],
      overviewTitle: "Client overview",
      overviewBadge: "Sample data",
      kpis: [
        { val: "74", label: "Presence Score" },
        { val: "↑38%", label: "Engagement", green: true },
        { val: "12", label: "Posts / week" },
        { val: "3", label: "Awaiting approval" },
      ],
    },
    regions: {
      eyebrow: "Market coverage",
      heading: "Global by default. Local where it counts.",
      description:
        "Run clients in any English-speaking market, and go deeper where culture, language and platforms change the playbook.",
    },
    regionData: [
      { flag: "🌍", name: "Global", users: "English", platforms: ["LinkedIn", "Instagram", "YouTube"] },
      { flag: "🇦🇪", name: "UAE", users: "Arabic · English", platforms: ["Instagram", "TikTok", "LinkedIn"] },
      { flag: "🇸🇦", name: "Saudi Arabia", users: "Arabic · English", platforms: ["Snapchat", "X", "TikTok"] },
      { flag: "🇮🇳", name: "India", users: "Hindi · Tamil · +2", platforms: ["Instagram", "YouTube", "WhatsApp Business"] },
      { flag: "🇱🇰", name: "Sri Lanka", users: "Tamil · English", platforms: ["Facebook", "YouTube", "TikTok"] },
    ],
    proof: {
      eyebrow: "Why agencies choose Sabuji",
      headingLine1: "Proof in the product,",
      headingLine2: "not just promises.",
    },
    pricing: {
      eyebrow: "Pricing",
      heading: "Start free. Add clients as you grow.",
      description: "A free plan for your first brand. Monthly or annual billing, no long-term contracts.",
    },
    closingCta: {
      headingLine1: "Audit your next client",
      headingLine2: "before the pitch.",
      subtitleBeforeLogo: "Enter their website. ",
      subtitleAfterLogo: "Sabuji returns a score and fixes you can lead with.",
      inputPlaceholder: "clientbrand.com or @clientbrand",
      buttonLabel: "Run Pulse Check →",
      buttonHref: "/auth/signup",
      footItems: ["Free plan for your first brand", "No credit card required", "3 free checks a day"],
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
