import { GoogleGenerativeAI } from "@google/generative-ai";
import type { Prisma } from "../generated/clients-client/client";
import { normalizeGeminiModelId } from "@sabuji/shared";
import { prisma } from "./db";
import { getAiConfig } from "./ai";
import type { BrandKit, BrandVoiceDna } from "../types/brand-kit";
import { asBrandKit } from "../types/brand-kit";

const GEMINI_VISION_MODEL = "gemini-2.0-flash";

export function compileStyleLockPreset(p: {
  businessName: string;
  industry: string;
  targetAudience: string;
  brandTone: string | null;
  brandKit: BrandKit;
  moodBoardNotes?: string[];
}): string {
  const k = p.brandKit;
  const dna = k.voiceDna as BrandVoiceDna | undefined;
  const lines: string[] = [];
  lines.push("=== BRAND STYLE-LOCK (apply to all generated content) ===");
  lines.push(`Business: ${p.businessName}. Industry: ${p.industry}.`);
  if (p.targetAudience?.trim()) lines.push(`Target audience: ${p.targetAudience.trim().slice(0, 2000)}`);
  if (p.brandTone?.trim()) lines.push(`Brand tone summary: ${p.brandTone.trim().slice(0, 500)}`);
  if (k.voiceSummary?.trim()) lines.push(`Voice (mood): ${k.voiceSummary.trim().slice(0, 300)}`);

  const palette = k.colorPalette?.length
    ? k.colorPalette.map((c) => `${c.name ?? "Swatch"}: ${c.hex}${c.usage ? ` (${c.usage})` : ""}`).join("; ")
    : [k.primaryColor, k.secondaryColor, k.accentColor].filter(Boolean).join(", ");
  if (palette) lines.push(`Color palette: ${palette}`);

  if (k.typography?.headingFont || k.typography?.bodyFont) {
    lines.push(
      `Typography: headings ${k.typography.headingFont ?? "default"}; body ${k.typography.bodyFont ?? "default"}; accent ${k.typography.accentFont ?? "n/a"}.`,
    );
  } else if (k.primaryFont || k.secondaryFont) {
    lines.push(`Fonts: primary ${k.primaryFont ?? ""}; secondary ${k.secondaryFont ?? ""}`);
  }

  if (k.imageStyle) {
    const img = k.imageStyle;
    lines.push("Image / visual style:");
    if (img.lighting) lines.push(`- Lighting: ${img.lighting}`);
    if (img.composition) lines.push(`- Composition: ${img.composition}`);
    if (img.colorGrading) lines.push(`- Color grading: ${img.colorGrading}`);
    if (img.moodKeywords?.length) lines.push(`- Mood keywords: ${img.moodKeywords.join(", ")}`);
    if (img.avoidInImagery?.length) lines.push(`- Avoid in imagery: ${img.avoidInImagery.join(", ")}`);
  }

  if (k.videoStyle) {
    const v = k.videoStyle;
    lines.push("Video style:");
    if (v.pacing) lines.push(`- Pacing: ${v.pacing}`);
    if (v.transitions) lines.push(`- Transitions: ${v.transitions}`);
    if (v.movement) lines.push(`- Camera / movement: ${v.movement}`);
    if (v.musicMood) lines.push(`- Music mood: ${v.musicMood}`);
  }

  if (dna) {
    lines.push("Voice DNA:");
    if (dna.voiceArchetype) lines.push(`- Archetype: ${dna.voiceArchetype}`);
    if (dna.toneAttributes?.length) lines.push(`- Tone attributes: ${dna.toneAttributes.join(", ")}`);
    const pref = dna.vocabulary?.preferred?.length ? dna.vocabulary.preferred.join(", ") : "";
    const avoid = dna.vocabulary?.avoid?.length ? dna.vocabulary.avoid.join(", ") : "";
    if (pref) lines.push(`- Preferred vocabulary: ${pref}`);
    if (avoid) lines.push(`- Avoid words: ${avoid}`);
    if (dna.contentDos?.length) lines.push(`- Do: ${dna.contentDos.join("; ")}`);
    if (dna.contentDonts?.length) lines.push(`- Don't: ${dna.contentDonts.join("; ")}`);
  }

  if (p.moodBoardNotes?.length) {
    lines.push(`Mood board notes: ${p.moodBoardNotes.filter(Boolean).join(" | ")}`);
  }
  lines.push("=== END BRAND STYLE-LOCK ===");
  return lines.join("\n");
}

/** Short block for image-generation prompts (subset of full preset). */
export function extractVisualStylePrompt(brandKit: unknown): string {
  const k = asBrandKit(brandKit);
  const parts: string[] = [];
  if (k.imageStyle) {
    const i = k.imageStyle;
    if (i.lighting) parts.push(`Lighting: ${i.lighting}`);
    if (i.composition) parts.push(`Composition: ${i.composition}`);
    if (i.colorGrading) parts.push(`Color grading: ${i.colorGrading}`);
    if (i.moodKeywords?.length) parts.push(`Mood: ${i.moodKeywords.join(", ")}`);
    if (i.avoidInImagery?.length) parts.push(`Avoid: ${i.avoidInImagery.join(", ")}`);
  }
  if (k.stylePresetCompiled?.length && parts.length === 0) {
    return k.stylePresetCompiled.slice(0, 1500);
  }
  return parts.length ? `Brand visual rules: ${parts.join(". ")}.` : "";
}

function appendVideoStyleToPrompt(basePrompt: string, brandKit: unknown): string {
  const k = asBrandKit(brandKit);
  if (!k.videoStyle) return basePrompt;
  const v = k.videoStyle;
  const bits = [v.pacing, v.transitions, v.movement, v.musicMood].filter(Boolean);
  if (bits.length === 0) return basePrompt;
  return `${basePrompt}\n\n---\nVideo style: ${bits.join(". ")}.`;
}

export { appendVideoStyleToPrompt };

export async function invalidateStyleLockPreset(clientId: string): Promise<void> {
  const row = await prisma.client.findUnique({ where: { id: clientId }, select: { brandKit: true } });
  if (!row) return;
  const kit = asBrandKit(row.brandKit);
  const v = (kit.stylePresetVersion ?? 0) + 1;
  await prisma.client.update({
    where: { id: clientId },
    data: {
      brandKit: {
        ...kit,
        stylePresetCompiled: null,
        stylePresetVersion: v,
      } as unknown as Prisma.InputJsonValue,
    },
  });
}

export async function getOrCompileStyleLockPreset(clientId: string): Promise<string> {
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    include: {
      brandAssets: {
        where: { type: "mood_board" },
        take: 20,
        orderBy: { createdAt: "desc" },
        select: { notes: true, name: true },
      },
    },
  });
  if (!client) return "";
  const kit = asBrandKit(client.brandKit);
  if (kit.stylePresetCompiled && typeof kit.stylePresetCompiled === "string" && kit.stylePresetCompiled.length > 0) {
    return kit.stylePresetCompiled;
  }
  const moodBoardNotes = (client.brandAssets ?? [])
    .map((a) => a.notes?.trim() || a.name?.trim())
    .filter((x): x is string => !!x);
  const compiled = compileStyleLockPreset({
    businessName: client.businessName,
    industry: client.industry,
    targetAudience: client.targetAudience,
    brandTone: client.brandTone,
    brandKit: kit,
    moodBoardNotes: moodBoardNotes.length ? moodBoardNotes : undefined,
  });
  const nextV = (kit.stylePresetVersion ?? 0) + 1;
  await prisma.client.update({
    where: { id: clientId },
    data: {
      brandKit: {
        ...kit,
        stylePresetCompiled: compiled,
        stylePresetVersion: nextV,
      } as unknown as Prisma.InputJsonValue,
    },
  });
  return compiled;
}

export interface VisualComplianceResult {
  colorScore: number;
  styleScore: number;
  lightingScore: number;
  overallScore: number;
  issues: string[];
  suggestions: string[];
}

/**
 * Scores a generated image against brand palette + imageStyle using Gemini vision when API key is available.
 */
export async function validateVisualCompliance(params: {
  imageUrl: string;
  brandKit: BrandKit;
  agencyId: string | null;
}): Promise<VisualComplianceResult> {
  const fallback: VisualComplianceResult = {
    colorScore: 75,
    styleScore: 75,
    lightingScore: 75,
    overallScore: 75,
    issues: [],
    suggestions: [],
  };
  if (!params.imageUrl.startsWith("http") && !params.imageUrl.startsWith("data:")) {
    return { ...fallback, issues: ["Could not verify image (invalid URL)"] };
  }
  let buf: Buffer;
  let mime = "image/png";
  try {
    if (params.imageUrl.startsWith("data:")) {
      const m = params.imageUrl.match(/^data:([^;,]+);base64,(.+)$/i);
      if (!m) throw new Error("bad data url");
      mime = m[1].split(";")[0].trim() || "image/png";
      buf = Buffer.from(m[2], "base64");
    } else {
      const res = await fetch(params.imageUrl, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error("fetch failed");
      mime = (res.headers.get("content-type") ?? "image/png").split(";")[0].trim() || "image/png";
      buf = Buffer.from(await res.arrayBuffer());
    }
    if (buf.length > 8 * 1024 * 1024) {
      return { ...fallback, issues: ["Image too large for compliance scan"] };
    }
  } catch {
    return { ...fallback, issues: ["Could not load image for compliance scan"] };
  }

  const palette = params.brandKit.colorPalette?.length
    ? params.brandKit.colorPalette.map((c) => `${c.hex}`).join(", ")
    : [params.brandKit.primaryColor, params.brandKit.secondaryColor, params.brandKit.accentColor]
        .filter(Boolean)
        .join(", ");
  const style = params.brandKit.imageStyle;
  const styleText = style
    ? `Lighting: ${style.lighting ?? "n/a"}. Composition: ${style.composition ?? "n/a"}. Grading: ${style.colorGrading ?? "n/a"}. Mood: ${style.moodKeywords?.join(", ") ?? "n/a"}.`
    : "No explicit style sheet.";

  const instruction = `You are a brand compliance reviewer. Score this marketing image 0-100 on three dimensions: color alignment with palette, overall style/mood match, lighting match.
Brand colors (use as reference): ${palette || "not specified"}.
${styleText}
Return ONLY valid JSON: {"colorScore":0-100,"styleScore":0-100,"lightingScore":0-100,"overallScore":0-100,"issues":["..."],"suggestions":["..."]}`;

  try {
    const envKey = process.env.GOOGLE_AI_KEY || process.env.GEMINI_API_KEY;
    if (envKey) {
      const genAI = new GoogleGenerativeAI(envKey);
      const model = genAI.getGenerativeModel({ model: normalizeGeminiModelId(GEMINI_VISION_MODEL) });
      const b64 = buf.toString("base64");
      const result = await model.generateContent([
        { text: instruction },
        { inlineData: { mimeType: mime, data: b64 } },
      ]);
      const text = (await result.response).text() ?? "";
      return parseComplianceJson(text, fallback);
    }
    const config = await getAiConfig(params.agencyId, "content");
    const p = (config.provider ?? "").toLowerCase();
    if (p === "google" || p === "gemini") {
      const genAI = new GoogleGenerativeAI(config.apiKey);
      const model = genAI.getGenerativeModel({ model: normalizeGeminiModelId(config.model) });
      const b64 = buf.toString("base64");
      const result = await model.generateContent([
        { text: instruction },
        { inlineData: { mimeType: mime, data: b64 } },
      ]);
      const text = (await result.response).text() ?? "";
      return parseComplianceJson(text, fallback);
    }
    return { ...fallback, issues: ["Visual compliance skipped (configure GOOGLE_AI_KEY or Gemini in API settings)"] };
  } catch (e) {
    return { ...fallback, issues: [e instanceof Error ? e.message : "vision check failed"] };
  }
}

function parseComplianceJson(text: string, fallback: VisualComplianceResult): VisualComplianceResult {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return fallback;
  try {
    const o = JSON.parse(m[0]) as Record<string, unknown>;
    const num = (v: unknown, d: number) => (typeof v === "number" && v >= 0 && v <= 100 ? v : d);
    return {
      colorScore: num(o.colorScore, 75),
      styleScore: num(o.styleScore, 75),
      lightingScore: num(o.lightingScore, 75),
      overallScore: num(o.overallScore, 75),
      issues: Array.isArray(o.issues) ? o.issues.filter((x): x is string => typeof x === "string") : [],
      suggestions: Array.isArray(o.suggestions) ? o.suggestions.filter((x): x is string => typeof x === "string") : [],
    };
  } catch {
    return fallback;
  }
}

export function stricterImagePromptForRetry(original: string, brandKit: BrandKit): string {
  const c = [brandKit.primaryColor, brandKit.secondaryColor, brandKit.accentColor].filter(Boolean).join(", ");
  const hard = c ? `MUST align with these brand colors: ${c}.` : "";
  return `${original}\n\n--- RETRY: ${hard} Match lighting and composition: ${JSON.stringify(brandKit.imageStyle ?? {})}.`.slice(0, 8000);
}
