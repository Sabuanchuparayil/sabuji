import { getRegionalStrategyComplianceAppendix, buildContentPromptPrefix, normalizeLanguageCode } from "@sabuji/regional-data";
import { jsonrepair } from "jsonrepair";

interface AnthropicClient {
  messages: { create: (opts: { model: string; max_tokens: number; system?: string; messages: { role: string; content: string }[] }) => Promise<{ content: Array<{ type: string; text?: string }> }> };
}

export interface StrategyRequest {
  businessName: string;
  businessDescription: string;
  industry: string;
  targetAudience: string;
  competitors: string[];
  goals: string[];
  budget: number;
  platforms: string[];
  tone: string;
  painPoints: string[];
  businessLocation?: string;
  serviceArea?: string;
  targetGeographies?: string[];
  languages?: string[];
  currency?: string;
  clientNotes?: string;
  discoveryFollowUpQa?: { q: string; a: string }[];
  /** From client geo; drives regional platform rules (e.g. no TikTok in India) */
  primaryMarket?: string;
}

export interface ContentPillar {
  name: string;
  allocationPercent: number;
  description: string;
}

export interface ChainOutput {
  strategyTitle: string;
  executiveSummary: string;
  competitorAnalysis: string;
  targetAudienceProfile: string;
  contentThemes: string[];
  contentPillars: ContentPillar[];
  keyMessages: string[];
  platformStrategies: Record<string, { tactics?: string[]; contentTypes?: string[]; frequency?: string; bestTimes?: string; postsPerWeek?: number }>;
  budgetAllocation: Record<string, unknown>;
  expectedResults: Record<string, unknown>;
  implementationTimeline: string;
  keyMilestones: string[];
}

const GEO_CTX = (d: StrategyRequest) => {
  const parts: string[] = [];
  if (d.businessLocation) parts.push(`Location: ${d.businessLocation}`);
  if (d.serviceArea) parts.push(`Service area: ${d.serviceArea}`);
  if (d.targetGeographies?.length) parts.push(`Target markets: ${d.targetGeographies.join(", ")}`);
  if (d.languages?.length) parts.push(`Languages: ${d.languages.join(", ")}`);
  if (d.currency) parts.push(`Currency: ${d.currency}`);
  return parts.length ? `. Geography & market: ${parts.join(". ")}` : "";
};

const EXTRA_CTX = (d: StrategyRequest) => {
  const parts: string[] = [];
  if (d.clientNotes?.trim()) parts.push(`Client's own notes & vision: ${d.clientNotes.trim().slice(0, 2000)}`);
  if (d.discoveryFollowUpQa?.length) {
    const qaText = d.discoveryFollowUpQa.slice(0, 10).map((qa) => `Q: ${qa.q} A: ${qa.a}`).join(" | ");
    parts.push(`Discovery follow-up insights: ${qaText}`);
  }
  return parts.length ? `. Additional context from client: ${parts.join(". ")}` : "";
};

const REGIONAL_CTX = (d: StrategyRequest) => {
  if (!d.primaryMarket) return "";
  return ` REGIONAL RULES (mandatory): ${getRegionalStrategyComplianceAppendix(d.primaryMarket)}`;
};

const LANGUAGE_CTX = (d: StrategyRequest) => {
  const codes = (d.languages ?? []).map((l) => normalizeLanguageCode(l)).filter(Boolean);
  const primary = codes[0] ?? "en";
  const prefix = buildContentPromptPrefix(primary);
  if (!prefix && codes.length === 0) return "";
  const list = codes.length ? codes.join(", ") : primary;
  return ` Content languages: ${list}. ${prefix}`;
};

const BASE_CTX = (d: StrategyRequest) =>
  `Business: ${d.businessName}. Description: ${d.businessDescription}. Industry: ${d.industry}. Target audience: ${d.targetAudience}. Goals: ${d.goals.join(", ")}. Budget: ${d.currency ?? "USD"} ${d.budget}/month. Platforms: ${d.platforms.join(", ")}. Competitors: ${d.competitors.join(", ")}. Tone: ${d.tone}. Pain points: ${d.painPoints.join(", ")}${GEO_CTX(d)}${EXTRA_CTX(d)}${REGIONAL_CTX(d)}${LANGUAGE_CTX(d)}`;

function extractBalancedJson(text: string): string | null {
  const start = text.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (escape) { escape = false; continue; }
    if (ch === "\\" && inString) { escape = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (ch === "{") depth++;
    else if (ch === "}") { depth--; if (depth === 0) return text.slice(start, i + 1); }
  }
  return null;
}

function sanitizeJsonString(raw: string): string {
  return raw
    .replace(/,\s*([}\]])/g, "$1")       // trailing commas
    .replace(/\/\/[^\n]*/g, "")           // single-line comments
    .replace(/\/\*[\s\S]*?\*\//g, "");    // block comments
}

function extractJson(text: string): string {
  const balanced = extractBalancedJson(text);
  if (balanced) return balanced;
  const greedy = text.match(/\{[\s\S]*\}/);
  if (greedy) return greedy[0];
  throw new Error("No JSON in response");
}

function repairJson(raw: string): string {
  let s = sanitizeJsonString(raw);
  // Fix missing commas between properties: }" → },"  and ]" → ],"
  s = s.replace(/([}\]])\s*\n\s*"/g, '$1,\n"');
  // Fix missing commas between string values: "value"\n"key" → "value",\n"key"
  s = s.replace(/(")\s*\n(\s*")/g, '$1,\n$2');
  return s;
}

function parseJsonRobust<T>(raw: string): T {
  try { return JSON.parse(raw) as T; } catch { /* fall through */ }
  try { return JSON.parse(sanitizeJsonString(raw)) as T; } catch { /* fall through */ }
  try { return JSON.parse(repairJson(raw)) as T; } catch { /* fall through */ }
  return JSON.parse(jsonrepair(raw)) as T;
}

async function aiJson<T>(
  anthropic: AnthropicClient,
  model: string,
  prompt: string,
  maxTokens = 2000
): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await anthropic.messages.create({
      model,
      max_tokens: maxTokens,
      system: "You are a JSON API. Respond with ONLY a single valid JSON object. No markdown fences, no explanation, no text before or after the JSON.",
      messages: [{ role: "user", content: prompt }],
    });
    const text = response.content?.[0]?.type === "text" ? (response.content[0] as { text: string }).text : "";
    try {
      const raw = extractJson(text);
      return parseJsonRobust<T>(raw);
    } catch (e) {
      if (attempt === 0) continue;
      throw e;
    }
  }
  throw new Error("No JSON in response after retries");
}

/** Step 1: Market & competitor analysis */
async function step1Market(
  anthropic: AnthropicClient,
  model: string,
  data: StrategyRequest,
  trends?: Record<string, unknown>
) {
  const trendBlock = trends && Array.isArray(trends.trendingTopics) && trends.trendingTopics.length
    ? `\nCurrent trends: ${(trends.trendingTopics as string[]).join(", ")}.`
    : "";
  return aiJson<{ marketOverview: string; competitorPositioning: string; opportunities: string[] }>(
    anthropic,
    model,
    `You are a digital marketing strategist. Analyze the market for this business. ${BASE_CTX(data)}${trendBlock}
Return ONLY valid JSON (no markdown, no explanation): { "marketOverview": "2-3 sentences", "competitorPositioning": "2-3 sentences on how competitors are positioned", "opportunities": ["opportunity1", "opportunity2", "opportunity3"] }`,
    1200
  );
}

/** Step 2: Audience personas */
async function step2Audience(
  anthropic: AnthropicClient,
  model: string,
  data: StrategyRequest,
  step1: { marketOverview: string; opportunities: string[] }
) {
  return aiJson<{ audiencePersonas: string; demographics: string; painPoints: string[]; motivations: string[] }>(
    anthropic,
    model,
    `Based on this market analysis, define the target audience in detail.
Market: ${step1.marketOverview}. Opportunities: ${step1.opportunities.join(", ")}.
Business: ${data.businessName}. Industry: ${data.industry}. Target audience (brief): ${data.targetAudience}.
Consider geography and service area when describing demographics and location.${REGIONAL_CTX(data)} Return ONLY valid JSON (no markdown, no explanation): { "audiencePersonas": "2-3 sentences describing ideal customer personas", "demographics": "age, location, interests (include target markets/geography if provided)", "painPoints": ["p1","p2"], "motivations": ["m1","m2"] }`,
    1200
  );
}

/** Step 3: Content pillars and themes */
async function step3ContentPillars(
  anthropic: AnthropicClient,
  model: string,
  data: StrategyRequest,
  step2: { audiencePersonas: string; motivations: string[] }
) {
  return aiJson<{ contentPillars: ContentPillar[]; contentThemes: string[]; keyMessages: string[] }>(
    anthropic,
    model,
    `Define content strategy. Audience: ${step2.audiencePersonas}. Motivations: ${step2.motivations.join(", ")}.
Business: ${data.businessName}. Goals: ${data.goals.join(", ")}. Tone: ${data.tone}.${REGIONAL_CTX(data)}
Return ONLY valid JSON (no markdown, no explanation): {
  "contentPillars": [ { "name": "Pillar name", "allocationPercent": 25, "description": "1 sentence" } ],
  "contentThemes": ["theme1", "theme2", "theme3"],
  "keyMessages": ["message1", "message2"]
}. Have 4-6 content pillars; allocationPercent must sum to 100.`,
    1500
  );
}

/** Best-effort parse of free-text frequency into numeric posts-per-week. */
function parsePostsPerWeek(frequency?: string): number {
  if (!frequency) return 3;
  const f = frequency.toLowerCase();
  if (f.includes("daily") || f.includes("every day")) return 7;
  if (f.includes("twice a day") || f.includes("2x daily") || f.includes("2 times a day")) return 14;

  const perWeek = f.match(/(\d+)\s*(?:times?\s*(?:per|a|\/)\s*week|x?\s*\/?\s*week|posts?\s*(?:per|a|\/)\s*week)/i);
  if (perWeek) return Math.max(1, Math.min(14, parseInt(perWeek[1], 10)));

  const perDay = f.match(/(\d+)\s*(?:times?\s*(?:per|a|\/)\s*day|x?\s*\/?\s*day|posts?\s*(?:per|a|\/)\s*day)/i);
  if (perDay) return Math.max(1, Math.min(14, parseInt(perDay[1], 10) * 7));

  const perMonth = f.match(/(\d+)\s*(?:times?\s*(?:per|a|\/)\s*month|x?\s*\/?\s*month|posts?\s*(?:per|a|\/)\s*month)/i);
  if (perMonth) return Math.max(1, Math.min(14, Math.round(parseInt(perMonth[1], 10) / 4)));

  const simpleNum = f.match(/^(\d+)/);
  if (simpleNum) return Math.max(1, Math.min(14, parseInt(simpleNum[1], 10)));

  return 3;
}

/** Step 4: Platform-specific tactics (now includes structured postsPerWeek) */
async function step4Platforms(
  anthropic: AnthropicClient,
  model: string,
  data: StrategyRequest,
  step3: { contentPillars: ContentPillar[]; contentThemes: string[] }
) {
  const raw = await aiJson<{ platformStrategies: Record<string, { tactics: string[]; contentTypes: string[]; frequency: string; bestTimes: string; postsPerWeek?: number }> }>(
    anthropic,
    model,
    `Create platform-specific tactics. Platforms: ${data.platforms.join(", ")}.
Content pillars: ${step3.contentPillars.map((p) => p.name).join(", ")}. Themes: ${step3.contentThemes.join(", ")}.
Business: ${data.businessName}. Tone: ${data.tone}.
${data.primaryMarket ? `Regional constraints: ${getRegionalStrategyComplianceAppendix(data.primaryMarket)} Only output platformStrategies keys for platforms you actually recommend; omit banned or unavailable channels entirely.` : ""}
Return ONLY valid JSON: { "platformStrategies": { "instagram": { "tactics": [], "contentTypes": [], "frequency": "3 times per week", "bestTimes": "9am, 12pm", "postsPerWeek": 3 }, ... for each platform } }
IMPORTANT: "postsPerWeek" must be a NUMBER (1-7) representing how many posts per week you recommend for this platform. Return ONLY the JSON object, no markdown or explanation.`,
    2000
  );

  for (const [, strat] of Object.entries(raw.platformStrategies ?? {})) {
    if (typeof strat.postsPerWeek !== "number" || strat.postsPerWeek < 1) {
      strat.postsPerWeek = parsePostsPerWeek(strat.frequency);
    } else if (strat.postsPerWeek > 7) {
      strat.postsPerWeek = 7;
    }
  }
  return raw;
}

/** Step 5: Budget, timeline, milestones */
async function step5BudgetTimeline(
  anthropic: AnthropicClient,
  model: string,
  data: StrategyRequest,
  step1: { competitorPositioning: string },
  step3: { contentPillars: ContentPillar[] }
) {
  const step5 = await aiJson<Record<string, unknown>>(
    anthropic,
    model,
    `Create budget allocation and 90-day implementation plan. Budget: ${data.currency ?? "USD"} ${data.budget}/month. Competitor context: ${step1.competitorPositioning}.
Content pillars: ${step3.contentPillars.map((p) => `${p.name} (${p.allocationPercent}%)`).join(", ")}.
Return ONLY valid JSON (no markdown, no explanation): {
  "budgetAllocation": { "content": 40, "ads": 30, "tools": 20, "other": 10 },
  "implementationTimeline": "Phase 1 (Days 1-30): ... Phase 2 (31-60): ... Phase 3 (61-90): ...",
  "keyMilestones": ["milestone1", "milestone2", ...],
  "expectedResults": { "reach": "description", "engagement": "description" }
}
IMPORTANT: "implementationTimeline" MUST be a single string (not an object). Include all three 30-day phases in that one string.`,
    1500
  );

  const milestones = extractStringArray(step5.keyMilestones ?? step5.key_milestones);
  const timelineRaw =
    step5.implementationTimeline ?? step5.implementation_timeline ?? step5.timeline ?? step5.phases;
  let implementationTimeline = normalizeImplementationTimeline(timelineRaw, milestones);
  if (!implementationTimeline) {
    implementationTimeline = buildFallbackTimeline(data, step3.contentPillars, milestones);
  }

  return {
    budgetAllocation: (step5.budgetAllocation ?? step5.budget_allocation ?? {}) as Record<string, unknown>,
    implementationTimeline,
    keyMilestones: milestones,
    expectedResults: (step5.expectedResults ?? step5.expected_results ?? {}) as Record<string, unknown>,
  };
}

function extractStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => String(item ?? "").trim()).filter(Boolean);
}

function buildFallbackTimeline(
  data: StrategyRequest,
  pillars: ContentPillar[],
  milestones: string[],
): string {
  if (milestones.length >= 3) {
    return milestones.slice(0, 3).map((m, i) => {
      const start = i * 30 + 1;
      const end = (i + 1) * 30;
      return `Phase ${i + 1} (Days ${start}-${end}): ${m}`;
    }).join("\n\n");
  }

  const pillarNames = pillars.map((p) => p.name).filter(Boolean);
  const platforms = data.platforms.slice(0, 3).join(", ") || "priority channels";

  return [
    `Phase 1 (Days 1-30): Foundation — set up ${platforms}, brand voice, and ${pillarNames[0] ?? "core content"} calendar.`,
    `Phase 2 (Days 31-60): Growth — launch campaigns, scale ${pillarNames[1] ?? pillarNames[0] ?? "engagement"} content, and build community.`,
    `Phase 3 (Days 61-90): Optimise — analyse performance, refine messaging, and expand reach across ${platforms}.`,
  ].join("\n\n");
}

function normalizeImplementationTimeline(raw: unknown, milestones: string[] = []): string {
  if (typeof raw === "string" && raw.trim()) return raw.trim();
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const lines = Object.entries(raw as Record<string, unknown>).map(([phase, content]) => {
      const label = phase.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      if (typeof content === "string") return `${label}: ${content}`;
      if (content && typeof content === "object") {
        const parts = Object.entries(content as Record<string, unknown>)
          .map(([k, v]) => `${k.replace(/_/g, " ")}: ${typeof v === "string" ? v : JSON.stringify(v)}`)
          .join("; ");
        return `${label}: ${parts}`;
      }
      return `${label}: ${String(content ?? "")}`;
    });
    if (lines.length > 0) return lines.join("\n\n");
  }
  if (Array.isArray(raw) && raw.length > 0) return raw.map(String).join("\n");
  if (milestones.length > 0) return milestones.map((m, i) => `Phase ${i + 1}: ${m}`).join("\n");
  return "";
}

/** Run full 5-step chain and merge into final strategy */
export async function generateStrategyChain(
  anthropic: AnthropicClient,
  model: string,
  data: StrategyRequest,
  trends?: Record<string, unknown>
): Promise<ChainOutput> {
  const step1 = await step1Market(anthropic, model, data, trends);
  const step2 = await step2Audience(anthropic, model, data, step1);
  const step3 = await step3ContentPillars(anthropic, model, data, step2);
  const [step4, step5] = await Promise.all([
    step4Platforms(anthropic, model, data, step3),
    step5BudgetTimeline(anthropic, model, data, step1, step3),
  ]);

  const strategyTitle = `${data.businessName} — ${data.industry} Growth Strategy`;
  const executiveSummary = [
    step1.marketOverview,
    step2.audiencePersonas,
    `Content is organized around ${step3.contentPillars.length} pillars: ${step3.contentPillars.map((p) => p.name).join(", ")}.`,
    `Implementation follows a 90-day timeline with clear milestones.`,
  ].join(" ");

  return {
    strategyTitle,
    executiveSummary,
    competitorAnalysis: step1.competitorPositioning,
    targetAudienceProfile: [step2.audiencePersonas, step2.demographics, "Pain points: " + (step2.painPoints || []).join(", "), "Motivations: " + (step2.motivations || []).join(", ")].join(". "),
    contentThemes: step3.contentThemes ?? [],
    contentPillars: Array.isArray(step3.contentPillars) ? step3.contentPillars : [],
    keyMessages: step3.keyMessages ?? [],
    platformStrategies: step4.platformStrategies ?? {},
    budgetAllocation: step5.budgetAllocation ?? {},
    expectedResults: step5.expectedResults ?? {},
    implementationTimeline: step5.implementationTimeline,
    keyMilestones: Array.isArray(step5.keyMilestones) ? step5.keyMilestones : [],
  };
}
