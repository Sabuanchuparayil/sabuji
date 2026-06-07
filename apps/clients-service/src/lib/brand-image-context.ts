/**
 * Enrich AI image prompts with client brand + geography, and optionally load the brand logo as a reference image.
 */

import type { ReferenceImage } from "./image-generation";
import { prisma } from "./db";

const LOGO_FETCH_TIMEOUT_MS = 15_000;
const MAX_LOGO_BYTES = 4 * 1024 * 1024;

export type BrandKitJson = {
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  voiceSummary?: string;
  imageStyle?: {
    lighting?: string;
    composition?: string;
    colorGrading?: string;
    moodKeywords?: string[];
    avoidInImagery?: string[];
  };
};

export type ClientImageContext = {
  name: string | null;
  industry: string | null;
  brandKit: unknown;
  businessLocation: string | null;
  serviceArea: string | null;
  targetGeographies: string[];
  logoUrl: string | null;
};

/**
 * Appends market/geography and brand palette hints so generated imagery aligns with the client's positioning.
 */
export function buildEnrichedImagePrompt(
  userPrompt: string,
  ctx: Omit<ClientImageContext, "logoUrl">,
  includeMarketContext: boolean,
): string {
  if (!includeMarketContext) return userPrompt;

  const kit = ctx.brandKit as BrandKitJson | null | undefined;
  const lines: string[] = [];

  if (ctx.industry?.trim()) lines.push(`Industry: ${ctx.industry.trim()}`);

  if (kit?.primaryColor) {
    const colors = [kit.primaryColor, kit.secondaryColor, kit.accentColor].filter(Boolean).join(", ");
    lines.push(`Brand color palette (visual inspiration only): ${colors}`);
  }
  if (kit?.voiceSummary?.trim()) {
    lines.push(`Brand voice (mood): ${kit.voiceSummary.trim().slice(0, 200)}${kit.voiceSummary.length > 200 ? "…" : ""}`);
  }

  if (kit?.imageStyle) {
    const i = kit.imageStyle;
    const bits: string[] = [];
    if (i.lighting) bits.push(`Lighting: ${i.lighting}`);
    if (i.composition) bits.push(`Composition: ${i.composition}`);
    if (i.colorGrading) bits.push(`Color grading: ${i.colorGrading}`);
    if (i.moodKeywords?.length) bits.push(`Mood: ${i.moodKeywords.join(", ")}`);
    if (i.avoidInImagery?.length) bits.push(`Avoid in imagery: ${i.avoidInImagery.join(", ")}`);
    if (bits.length) lines.push(bits.join(". "));
  }

  if (ctx.businessLocation?.trim()) lines.push(`Primary geography / market: ${ctx.businessLocation.trim()}`);
  if (ctx.serviceArea?.trim()) lines.push(`Service reach: ${ctx.serviceArea.trim()}`);
  if (ctx.targetGeographies?.length) {
    const geo = ctx.targetGeographies.map((g) => g.trim()).filter(Boolean);
    if (geo.length) lines.push(`Target regions / audiences: ${geo.join(", ")}`);
  }

  if (lines.length === 0) return userPrompt;

  lines.push(
    "Align visuals with the geography and cultural context above; avoid generic stock clichés where a locale-specific feel is appropriate.",
  );
  lines.push(
    "IMPORTANT: Do NOT render any text, brand names, logos, watermarks, or company names in the image. The logo will be added separately as a post-processing overlay.",
  );
  return `${userPrompt}\n\n---\n${lines.join("\n")}`;
}

/**
 * Resolve the brand logo URL for a client from the Brand Vault.
 *
 * Selection priority:
 *   1. The approved logo marked isDefaultCreative=true (explicit user choice)
 *   2. The most-recently-created approved logo (legacy fallback)
 *
 * This prevents auto-crawled favicons (stored with a newer createdAt) from
 * silently winning over a logo the user deliberately uploaded and approved.
 */
export async function resolveBrandLogoUrl(clientId: string): Promise<string | null> {
  const approved = await prisma.clientBrandAsset.findMany({
    where: { clientId, status: "approved", type: { in: ["logo", "image"] } },
    orderBy: [{ isDefaultCreative: "desc" }, { createdAt: "desc" }],
    take: 20,
    select: { url: true, isDefaultCreative: true, type: true, name: true },
  });

  const logoAssets = approved.filter(
    (a) =>
      a.type === "logo" ||
      (a.type === "image" && (/logo/i.test(a.name ?? "") || a.isDefaultCreative)),
  );

  const defaultAsset = logoAssets.find((a) => a.isDefaultCreative);
  const chosen = defaultAsset ?? logoAssets[0] ?? null;
  return chosen?.url?.trim() || null;
}

/**
 * Fetch brand logo from URL for use as an image-gen reference (OpenAI edits / Gemini multimodal).
 */
export async function fetchLogoAsReference(logoUrl: string): Promise<ReferenceImage | undefined> {
  const trimmed = logoUrl.trim();
  if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) return undefined;

  try {
    const res = await fetch(trimmed, {
      signal: AbortSignal.timeout(LOGO_FETCH_TIMEOUT_MS),
      redirect: "follow",
    });
    if (!res.ok) return undefined;
    const len = res.headers.get("content-length");
    if (len && Number(len) > MAX_LOGO_BYTES) return undefined;

    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_LOGO_BYTES) return undefined;

    const ct = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    let mime = ct && ct.startsWith("image/") ? ct : "image/png";
    if (!ct.startsWith("image/")) {
      const lower = trimmed.toLowerCase();
      if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) mime = "image/jpeg";
      else if (lower.endsWith(".webp")) mime = "image/webp";
      else if (lower.endsWith(".gif")) mime = "image/gif";
      else if (lower.endsWith(".png")) mime = "image/png";
    }

    return { base64: buf.toString("base64"), mimeType: mime };
  } catch {
    return undefined;
  }
}
