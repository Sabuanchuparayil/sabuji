/**
 * Pulse Report conversion sections — revenue impact, benchmarks, projections, CTA.
 * Used by print HTML and on-screen report.
 */

export type IndustryCategory =
  | "restaurant"
  | "salon"
  | "clinic"
  | "retail"
  | "agency"
  | "generic";

export type IndustryBenchmark = {
  label: string;
  monthlyRevenueLowAed: number;
  monthlyRevenueHighAed: number;
  missedDiscoveryPctBelow40: number;
  topPerformerScore: number;
};

const INDUSTRY_BENCHMARKS: Record<IndustryCategory, IndustryBenchmark> = {
  restaurant: {
    label: "restaurants",
    monthlyRevenueLowAed: 8_000,
    monthlyRevenueHighAed: 45_000,
    missedDiscoveryPctBelow40: 55,
    topPerformerScore: 78,
  },
  salon: {
    label: "salons & beauty",
    monthlyRevenueLowAed: 6_000,
    monthlyRevenueHighAed: 28_000,
    missedDiscoveryPctBelow40: 50,
    topPerformerScore: 75,
  },
  clinic: {
    label: "clinics & healthcare",
    monthlyRevenueLowAed: 15_000,
    monthlyRevenueHighAed: 80_000,
    missedDiscoveryPctBelow40: 45,
    topPerformerScore: 82,
  },
  retail: {
    label: "retail shops",
    monthlyRevenueLowAed: 10_000,
    monthlyRevenueHighAed: 55_000,
    missedDiscoveryPctBelow40: 58,
    topPerformerScore: 76,
  },
  agency: {
    label: "digital agencies",
    monthlyRevenueLowAed: 12_000,
    monthlyRevenueHighAed: 65_000,
    missedDiscoveryPctBelow40: 40,
    topPerformerScore: 85,
  },
  generic: {
    label: "local businesses",
    monthlyRevenueLowAed: 5_000,
    monthlyRevenueHighAed: 25_000,
    missedDiscoveryPctBelow40: 60,
    topPerformerScore: 80,
  },
};

/** Map free-text industry from client profile to benchmark category. */
export function resolveIndustryCategory(industry?: string | null): IndustryCategory {
  const s = (industry ?? "").toLowerCase();
  if (/restaurant|café|cafe|food|hospitality|f&b/.test(s)) return "restaurant";
  if (/salon|beauty|spa|barber|hair|nail/.test(s)) return "salon";
  if (/clinic|health|medical|dental|doctor|hospital|pharmacy/.test(s)) return "clinic";
  if (/retail|shop|store|ecommerce|e-commerce|boutique/.test(s)) return "retail";
  if (/agency|marketing|digital|consult/.test(s)) return "agency";
  return "generic";
}

export function scoreColor(score: number): string {
  if (score < 40) return "#dc2626";
  if (score < 60) return "#d97706";
  return "#16a34a";
}

export function scoreTierLabel(score: number): string {
  if (score < 40) return "Critical";
  if (score < 60) return "Needs work";
  if (score < 80) return "Strong";
  return "Excellent";
}

export function percentileBottomPct(score: number, median: number): number {
  if (score >= median + 15) return 15;
  if (score >= median) return 35;
  if (score >= median - 10) return 55;
  if (score >= 30) return 72;
  return 88;
}

function fmtAed(n: number): string {
  return n.toLocaleString("en-AE");
}

/** PR-001: Revenue impact estimate HTML */
export function buildRevenueImpactHtml(opts: {
  score: number;
  industry?: string | null;
  location?: string | null;
  esc: (s: unknown) => string;
}): string {
  const cat = resolveIndustryCategory(opts.industry);
  const bench = INDUSTRY_BENCHMARKS[cat];
  const location = (opts.location ?? "UAE").trim() || "UAE";
  const threshold = opts.score < 40 ? opts.score : 40;
  const missedPct = opts.score < 40 ? bench.missedDiscoveryPctBelow40 : Math.max(15, bench.missedDiscoveryPctBelow40 - Math.round((opts.score - 40) * 0.5));

  const lowImpact = Math.round(bench.monthlyRevenueLowAed * (missedPct / 100));
  const highImpact = Math.round(bench.monthlyRevenueHighAed * (missedPct / 100));

  const body =
    cat === "generic"
      ? `Businesses scoring below 30 typically miss 60–70% of online customer discovery. At your score of ${opts.score}/100, improving digital presence should be a priority.`
      : `Businesses in ${bench.label} scoring below ${threshold} are estimated to miss ${missedPct}% of potential online customer discovery. For ${bench.label} in ${opts.esc(location)}, this could represent AED ${fmtAed(lowImpact)}–${fmtAed(highImpact)} in monthly unrealized revenue.`;

  return `
    <div class="section-block" style="background:#fef2f2;padding:1rem;border-radius:0.5rem;margin:1rem 0 1.5rem;border:1px solid #fecaca;border-left:4px solid #dc2626">
      <p style="margin:0;font-size:0.9rem;color:#991b1b;font-weight:700">Estimated Revenue Impact</p>
      <p style="margin:0.5rem 0 0;font-size:0.9rem;color:#7f1d1d;line-height:1.6">${body}</p>
      <p style="margin:0.75rem 0 0;font-size:0.75rem;color:#b91c1c;font-style:italic">Approximation based on industry benchmarks — not a guarantee of specific revenue outcomes.</p>
    </div>
  `;
}

/** PR-002: Competitor gap bar chart HTML */
export function buildCompetitorGapChartHtml(opts: {
  score: number;
  median: number;
  industry?: string | null;
  location?: string | null;
  esc: (s: unknown) => string;
}): string {
  const cat = resolveIndustryCategory(opts.industry);
  const bench = INDUSTRY_BENCHMARKS[cat];
  const top = bench.topPerformerScore;
  const max = 100;
  const bar = (label: string, val: number, color: string) => {
    const pct = Math.min(100, Math.max(0, (val / max) * 100));
    return `
      <div style="margin:0.5rem 0">
        <div style="display:flex;justify-content:space-between;font-size:0.8rem;margin-bottom:0.2rem">
          <span>${opts.esc(label)}</span><strong style="color:${color}">${val}/100</strong>
        </div>
        <div style="background:#e2e8f0;border-radius:999px;height:10px;overflow:hidden">
          <div style="width:${pct}%;height:100%;background:${color};border-radius:999px"></div>
        </div>
      </div>`;
  };
  const bottom = percentileBottomPct(opts.score, opts.median);
  const loc = (opts.location ?? "UAE").trim() || "UAE";

  return `
    <div class="section-block" style="background:#fffbeb;padding:1rem;border-radius:0.5rem;margin:0 0 1.5rem;border:1px solid #fde68a">
      <p style="margin:0;font-size:0.9rem;color:#92400e;font-weight:700">How you compare</p>
      ${bar("Your score", opts.score, scoreColor(opts.score))}
      ${bar("Category median", opts.median, "#d97706")}
      ${bar("Top performers", top, "#16a34a")}
      <p style="margin:0.75rem 0 0;font-size:0.85rem;color:#78350f">You rank in the bottom ${bottom}% of ${opts.esc(bench.label)} in ${opts.esc(loc)}.</p>
    </div>
  `;
}

/** PR-003: Website / Social / Brand gauge bars */
export function buildScoreGaugesHtml(
  dims: { website?: number; social?: number; brand?: number },
  esc: (s: unknown) => string,
): string {
  const row = (label: string, val: number) => {
    const v = Math.round(val);
    const c = scoreColor(v);
    return `
      <div style="flex:1;min-width:120px;text-align:center">
        <p style="margin:0;font-size:0.75rem;color:#64748b;text-transform:uppercase;letter-spacing:0.05em">${esc(label)}</p>
        <p style="margin:0.25rem 0;font-size:1.5rem;font-weight:800;color:${c}">${v}</p>
        <div style="background:#e2e8f0;border-radius:999px;height:8px;overflow:hidden">
          <div style="width:${v}%;height:100%;background:${c}"></div>
        </div>
      </div>`;
  };
  return `
    <div class="section-block" style="display:flex;gap:1.5rem;flex-wrap:wrap;padding:1rem;background:#f8fafc;border-radius:0.5rem;border:1px solid #e2e8f0;margin:0 0 1.5rem">
      ${row("Website", typeof dims.website === "number" ? dims.website : 0)}
      ${row("Social", typeof dims.social === "number" ? dims.social : 0)}
      ${row("Brand", typeof dims.brand === "number" ? dims.brand : 0)}
    </div>
  `;
}

/** PR-004: Map recommendation text to Sabuji Pro feature */
const FEATURE_MAPPINGS: Array<{ pattern: RegExp; feature: string }> = [
  { pattern: /whatsapp|wa\.me/i, feature: "Content Studio — generate WhatsApp Business posts and calendars in Arabic and English in under 5 minutes." },
  { pattern: /open graph|og:image|social share image/i, feature: "AI Content Studio — auto-generates branded social share images optimized for every platform." },
  { pattern: /meta description|title tag|seo/i, feature: "Pulse SEO insights + Content Studio — fix metadata and publish SEO-optimized pages." },
  { pattern: /posting|calendar|schedule|consistency/i, feature: "Content Calendar — schedule posts across LinkedIn, X, YouTube, and more from one place." },
  { pattern: /instagram|facebook|meta/i, feature: "Channels — connect social accounts; auto-publish where available, Copy & Post for Meta while approval completes." },
  { pattern: /brand voice|tone|messaging/i, feature: "Brand Voice DNA — AI extracts your voice archetype and generates on-brand content in 8 languages." },
  { pattern: /competitor|benchmark/i, feature: "Pulse Leaderboard — compare your Presence Score against competitors in your category." },
  { pattern: /strategy|roadmap|90.?day/i, feature: "90-Day Strategy Engine — AI builds your marketing plan with content pillars and milestones." },
  { pattern: /video|reel|short/i, feature: "AI Video Studio — short clips from text with Google Veo (Launch trials included)." },
  { pattern: /review|rating|reputation/i, feature: "Social Inbox — monitor comments and messages from connected channels in one inbox." },
  { pattern: /google business|local seo|maps/i, feature: "Google Business integration — manage local listings and publish updates from Sabuji Pro." },
  { pattern: /content|caption|copy/i, feature: "Content Swipe — batch-generate 20 variations and approve the best in seconds." },
];

export function mapRecommendationToFeature(text: string): string | null {
  for (const { pattern, feature } of FEATURE_MAPPINGS) {
    if (pattern.test(text)) return feature;
  }
  return "Sabuji Pro — run Pulse monthly, generate content, and publish from one workspace.";
}

export function buildFeatureMappingLine(recommendation: string, esc: (s: unknown) => string): string {
  const feature = mapRecommendationToFeature(recommendation);
  return `<p style="margin:0.5rem 0 0;font-size:0.85rem;color:#4f46e5;padding-left:0.75rem;border-left:2px solid #818cf8"><strong>→ Sabuji Pro fixes this:</strong> ${esc(feature)}</p>`;
}

/** PR-005: 30-day improvement projection */
export type ProjectionAction = { action: string; points: number };

export function compute30DayProjection(opts: {
  score: number;
  contentFlaws?: Array<{ area: string; fix: string; severity: string }>;
  rawDims?: { website?: number; social?: number; brand?: number };
}): { projectedLow: number; projectedHigh: number; actions: ProjectionAction[] } {
  const actions: ProjectionAction[] = [];
  const flaws = opts.contentFlaws ?? [];

  if (flaws.some((f) => /og:image|open graph/i.test(f.area + f.fix))) {
    actions.push({ action: "Add Open Graph images for social sharing", points: 5 });
  }
  if (flaws.some((f) => /meta description|title/i.test(f.area + f.fix))) {
    actions.push({ action: "Fix page title and meta description", points: 4 });
  }
  if ((opts.rawDims?.social ?? 0) < 40) {
    actions.push({ action: "Connect and activate 2+ social channels", points: 8 });
  }
  if ((opts.rawDims?.website ?? 0) < 40) {
    actions.push({ action: "Improve website SEO basics (speed, mobile, metadata)", points: 6 });
  }
  if ((opts.rawDims?.brand ?? 0) < 30) {
    actions.push({ action: "Complete brand profile and upload logo", points: 5 });
  }
  if (actions.length === 0) {
    actions.push(
      { action: "Publish 4 AI-generated posts this month", points: 6 },
      { action: "Connect one new social channel", points: 5 },
      { action: "Run a monthly Pulse scan and act on top gap", points: 4 },
    );
  }

  const top3 = actions.slice(0, 3);
  const gain = top3.reduce((s, a) => s + a.points, 0);
  return {
    projectedLow: Math.min(99, opts.score + Math.round(gain * 0.7)),
    projectedHigh: Math.min(99, opts.score + gain),
    actions: top3,
  };
}

export function build30DayProjectionHtml(opts: {
  score: number;
  contentFlaws?: Array<{ area: string; fix: string; severity: string }>;
  rawDims?: { website?: number; social?: number; brand?: number };
  esc: (s: unknown) => string;
}): string {
  const { projectedLow, projectedHigh, actions } = compute30DayProjection(opts);
  const bar = (label: string, val: number, color: string) =>
    `<div style="text-align:center;flex:1"><p style="margin:0;font-size:0.75rem;color:#64748b">${opts.esc(label)}</p><p style="margin:0.25rem 0;font-size:1.25rem;font-weight:800;color:${color}">${val}</p><div style="background:#e2e8f0;height:8px;border-radius:999px"><div style="width:${val}%;height:100%;background:${color};border-radius:999px"></div></div></div>`;

  return `
    <div class="section-block" style="background:#ecfdf5;padding:1rem;border-radius:0.5rem;margin:1.5rem 0;border:1px solid #a7f3d0;page-break-before:always">
      <p style="margin:0;font-size:1rem;color:#065f46;font-weight:700">Your 30-Day Improvement Roadmap</p>
      <div style="display:flex;gap:1.5rem;margin:1rem 0;align-items:flex-end">
        ${bar("Now", opts.score, scoreColor(opts.score))}
        <p style="margin:0;font-size:1.5rem;color:#059669">→</p>
        ${bar("In 30 days", projectedLow, "#059669")}
        ${projectedHigh > projectedLow ? `<p style="margin:0;font-size:0.85rem;color:#047857">up to ${projectedHigh}</p>` : ""}
      </div>
      <p style="margin:0 0 0.5rem;font-size:0.85rem;color:#065f46;font-weight:600">Top actions that drive improvement:</p>
      <ol style="margin:0;padding-left:1.25rem;font-size:0.85rem;color:#064e3b">
        ${actions.map((a) => `<li style="margin:0.35rem 0">${opts.esc(a.action)} <strong>(+${a.points} pts est.)</strong></li>`).join("")}
      </ol>
      <p style="margin:0.75rem 0 0;font-size:0.75rem;color:#047857;font-style:italic">Estimate based on typical improvements — actual results vary by industry and execution.</p>
    </div>
  `;
}

/** PR-006: Loss aversion urgency */
export function buildInactionUrgencyHtml(opts: {
  score: number;
  industry?: string | null;
  esc: (s: unknown) => string;
}): string {
  const cat = resolveIndustryCategory(opts.industry);
  const bench = INDUSTRY_BENCHMARKS[cat];
  const threshold = opts.score < 40 ? opts.score : 40;
  return `
    <div class="section-block" style="background:#f8fafc;padding:1rem;border-radius:0.5rem;margin:1rem 0 1.5rem;border-left:4px solid #64748b">
      <p style="margin:0;font-size:0.85rem;color:#475569;line-height:1.6">If your Presence Score stays below ${threshold} for the next 6 months, ${opts.esc(bench.label)} in your area who invest in digital presence will continue capturing customers searching for your products right now. The gap widens every month you wait.</p>
    </div>
  `;
}

/** PR-007: Launch offer CTA page with QR placeholder */
export function buildLaunchOfferCtaHtml(opts: {
  signupUrl: string;
  qrDataUri?: string;
  generatedAt?: string;
  esc: (s: unknown) => string;
}): string {
  const expiry = (() => {
    const d = opts.generatedAt ? new Date(opts.generatedAt) : new Date();
    d.setDate(d.getDate() + 7);
    return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  })();

  const qrBlock = opts.qrDataUri
    ? `<img src="${opts.qrDataUri}" alt="Sign up QR code" width="140" height="140" style="display:block;margin:1rem auto;border:4px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.1)" />`
    : `<p style="font-size:0.8rem;color:#64748b;text-align:center">Scan or visit:<br/><strong>${opts.esc(opts.signupUrl)}</strong></p>`;

  return `
    <div class="section-block" style="background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#fff;padding:2rem;border-radius:0.75rem;margin:2rem 0;text-align:center;page-break-before:always">
      <p style="margin:0;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.15em;opacity:0.9">Exclusive offer</p>
      <h2 style="margin:0.5rem 0;font-size:1.35rem;color:#fff">Exclusive for businesses we've scanned</h2>
      <p style="margin:1rem 0;font-size:1.1rem">Start improving your score today at <strong>$19/month</strong> for the first 3 months<br/><span style="text-decoration:line-through;opacity:0.75;font-size:0.95rem">normally $39/month</span></p>
      ${qrBlock}
      <p style="margin:0.75rem 0;font-size:0.8rem;opacity:0.9">Valid until ${opts.esc(expiry)} · Pro plan features included</p>
      <p style="margin:1rem 0 0;font-size:0.85rem;opacity:0.95">Or ask your Sabuji advisor to set you up — it takes 2 minutes.</p>
      <p style="margin:1.5rem 0 0;font-size:0.7rem;opacity:0.7">Generated by Sabuji Pro — sabujipro.com</p>
    </div>
  `;
}

/** All conversion sections for Page 1 + end of report */
export function buildPulseConversionSectionsHtml(opts: {
  score: number;
  industry?: string | null;
  location?: string | null;
  benchmarkMedian: number;
  rawDims: { website?: number; social?: number; brand?: number };
  contentFlaws?: Array<{ area: string; fix: string; severity: string }>;
  generatedAt?: string;
  signupUrl: string;
  qrDataUri?: string;
  esc: (s: unknown) => string;
}): { page1Extras: string; closingSections: string } {
  const page1Extras = [
    buildRevenueImpactHtml(opts),
    buildCompetitorGapChartHtml({
      score: opts.score,
      median: opts.benchmarkMedian,
      industry: opts.industry,
      location: opts.location,
      esc: opts.esc,
    }),
    buildScoreGaugesHtml(opts.rawDims, opts.esc),
  ].join("");

  const closingSections = [
    build30DayProjectionHtml({
      score: opts.score,
      contentFlaws: opts.contentFlaws,
      rawDims: opts.rawDims,
      esc: opts.esc,
    }),
    buildInactionUrgencyHtml({ score: opts.score, industry: opts.industry, esc: opts.esc }),
    buildLaunchOfferCtaHtml({
      signupUrl: opts.signupUrl,
      qrDataUri: opts.qrDataUri,
      generatedAt: opts.generatedAt,
      esc: opts.esc,
    }),
  ].join("");

  return { page1Extras, closingSections };
}
