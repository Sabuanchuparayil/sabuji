/**
 * Human-readable labels and short findings / recommendations for Pulse presence dimensions.
 */

export const PULSE_DIMENSION_ORDER = [
  "contentQuality",
  "postingConsistency",
  "engagementRate",
  "seoHealth",
  "brandVoiceConsistency",
  "sentimentHealth",
  "competitorGap",
] as const;

export type PulseDimensionKey = (typeof PULSE_DIMENSION_ORDER)[number];

export function labelForPulseDimension(key: string): string {
  const map: Record<string, string> = {
    contentQuality: "Content quality",
    postingConsistency: "Posting consistency",
    engagementRate: "Engagement signal",
    seoHealth: "SEO health",
    brandVoiceConsistency: "Brand voice",
    sentimentHealth: "Sentiment Health",
    competitorGap: "Competitive position",
  };
  return map[key] ?? key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase()).trim();
}

/** Short dimension description for tooltips / Pulse UI. */
export function guidanceBlurbForPulseDimension(key: string): string | undefined {
  const map: Record<string, string> = {
    sentimentHealth: "How positively your brand is discussed across social media and news.",
  };
  return map[key];
}

/** Pick numeric dimension scores only (excludes rawDimensions, trend, etc.). */
export function pulseBreakdownEntries(breakdown: Record<string, unknown>): Array<{ key: string; val: number }> {
  const out: Array<{ key: string; val: number }> = [];
  for (const key of PULSE_DIMENSION_ORDER) {
    const raw = breakdown[key];
    if (typeof raw === "number" && Number.isFinite(raw)) {
      out.push({ key, val: Math.round(Math.min(100, Math.max(0, raw))) });
    }
  }
  return out;
}

export function guidanceForPulseDimension(
  key: string,
  score: number
): { finding: string; recommendation: string } {
  const tier = score >= 70 ? "high" : score >= 50 ? "mid" : "low";

  const templates: Record<
    string,
    Record<string, { finding: string; recommendation: string }>
  > = {
    contentQuality: {
      low: {
        finding: "Content signals (site + social + brand assets) look thin versus a strong baseline.",
        recommendation: "Add richer page copy, consistent posting, and store logos/guidelines in Brand Vault—then rerun Pulse.",
      },
      mid: {
        finding: "Foundations exist but content depth and channel mix can still lift perceived quality.",
        recommendation: "Publish on a steady cadence and align captions with your tone; refresh key landing copy quarterly.",
      },
      high: {
        finding: "Solid overlap between SEO signals, social coverage, and brand assets.",
        recommendation: "Keep a content calendar and repurpose top posts across platforms to stay in the green.",
      },
    },
    postingConsistency: {
      low: {
        finding: "Few scheduled or published items—consistency score is penalized.",
        recommendation: "Plan at least weekly posts per priority platform; use your content calendar to batch and approve.",
      },
      mid: {
        finding: "Some activity, but volume is below what typically sustains audience habit.",
        recommendation: "Increase to 2–3 posts/week on primary channels and track a simple monthly streak goal.",
      },
      high: {
        finding: "Healthy volume of content items recorded—posting rhythm looks sustainable.",
        recommendation: "Maintain cadence; add seasonal spikes around launches or campaigns.",
      },
    },
    engagementRate: {
      low: {
        finding: "Reach signal is mostly inferred from platform coverage and followers—not yet strong.",
        recommendation: "Grow followers with clear CTAs, reels/shorts where relevant, and community replies within 24h.",
      },
      mid: {
        finding: "Audience footprint is moderate; engagement potential is there but not maximized.",
        recommendation: "Test hooks in first line, use native formats (carousel, video), and pin best posts.",
      },
      high: {
        finding: "Follower or coverage signals suggest a workable audience base to engage.",
        recommendation: "Double down on formats that convert; run light A/B on headlines and thumbnails.",
      },
    },
    seoHealth: {
      low: {
        finding: "On-page basics (title, meta, social preview) are missing or weak on the crawl we ran.",
        recommendation: "Fix title + meta description, add og:image, and ensure the site returns HTTP 200 for the brand URL.",
      },
      mid: {
        finding: "Some SEO hygiene in place; a few gaps still cap discoverability.",
        recommendation: "Tighten title length (30–60 chars), expand meta to ~140 chars with a CTA, and add structured FAQs where useful.",
      },
      high: {
        finding: "Homepage checklist looks healthy for titles, descriptions, and share previews.",
        recommendation: "Monitor competitor pages in Pulse and refresh copy when they outrank you for target terms.",
      },
    },
    brandVoiceConsistency: {
      low: {
        finding: "Brand kit and assets are sparse—voice and visuals are harder to keep consistent.",
        recommendation: "Upload logo, colors, and a short voice note in discovery; reference them in Studio prompts.",
      },
      mid: {
        finding: "Partial brand system—enough to start, but not yet fully distinctive everywhere.",
        recommendation: "Document 3 tone rules + banned phrases; align bios and headers across social and web.",
      },
      high: {
        finding: "Brand assets and description length suggest a usable kit for consistent output.",
        recommendation: "Audit quarterly: ensure new landing pages still match palette, fonts, and tone guidelines.",
      },
    },
    sentimentHealth: {
      low: {
        finding: "Listening data suggests more negative or mixed discussion than ideal in the last 30 days.",
        recommendation: "Respond to issues publicly where appropriate, clarify misinformation, and surface positive customer stories.",
      },
      mid: {
        finding: "Sentiment is mixed—some praise and some friction across social and news mentions.",
        recommendation: "Track themes in listening alerts; tighten crisis playbooks and amplify advocates.",
      },
      high: {
        finding: "Brand mentions skew positive—discussion tone supports reputation goals.",
        recommendation: "Keep monitoring; reinforce what people praise and address recurring complaints quickly.",
      },
    },
    competitorGap: {
      low: {
        finding: "Versus benchmarks / competitors, perceived gap is wider—easy to fall behind in feeds and search.",
        recommendation: "Run Pulse with competitor URLs in discovery; prioritize the weakest dimension they outperform you on.",
      },
      mid: {
        finding: "You’re near the reference median—wins and losses trade by channel.",
        recommendation: "Pick one competitor to out-execute monthly (SEO, reels, or offers) and track in the next Pulse.",
      },
      high: {
        finding: "Ahead of or aligned with the benchmark slice we use—relative position looks defensible.",
        recommendation: "Defend with backlinks/partnerships and keep publishing so others can’t close the gap quietly.",
      },
    },
  };

  const byKey = templates[key] ?? templates.contentQuality;
  const t = byKey[tier] ?? byKey.mid;
  return { finding: t.finding, recommendation: t.recommendation };
}
