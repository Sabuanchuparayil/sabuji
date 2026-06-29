/**
 * Remove AI image-brief / shot-list markup that was incorrectly stored in public captions.
 * @see apps/clients-service/src/routes/content.ts (calendar generation)
 */

import { inferProductVisualSubject } from "./brand-image-context";

export function stripInternalMediaPromptsFromCaption(caption: string): string {
  const lower = caption.toLowerCase();
  // Quick early exit for clean captions
  if (
    !caption.includes("[") &&
    !lower.includes("picture a ") &&
    !lower.includes("image:") &&
    !lower.includes("visual:") &&
    !lower.includes("**image") &&
    !lower.includes("generate a") &&
    !lower.includes("create a") &&
    !lower.includes("photography style") &&
    !lower.includes("shot of")
  ) {
    return caption.trim();
  }

  let s = caption;

  // Remove **[Hero Image: ...]** style blocks
  const labeledBlock =
    /\*{0,2}\s*\[(?=[^\]\n]*(?:hero\s*image|image\s*mood|mood\s*\/\s*subject|visual\s*(?:prompt|brief|direction|concept|suggestion)|scene\s*(?:description|direction)|ai\s*image|image\s*generation|b-?roll|shot\s*list|suggested\s*image|image\s*idea|creative\s*direction))[^\]]{0,400}\]\s*:?\s*\*{0,2}[\s\S]*?(?=\n\n|$)/gi;
  s = s.replace(labeledBlock, "\n");

  // Remove "Picture a..." style scene directions
  s = s.replace(/(?:^|\n)\s*\*{0,2}Picture\s+a\b[\s\S]*?(?=\n\n|$)/gi, "\n");

  // Remove "Image: ..." or "Visual: ..." prefixed lines
  s = s.replace(/(?:^|\n)\s*\*{0,2}(?:Image|Visual|Suggested\s+Image|Image\s+Prompt|AI\s+Image)\s*:\s*[\s\S]*?(?=\n\n|$)/gi, "\n");

  // Remove photography/shot direction blocks
  s = s.replace(/(?:^|\n)\s*\*{0,2}(?:Photography|Composition|Shot|Scene|Visual\s+Style)\s*(?:style|direction|suggestion|idea)?s?\s*:\s*[\s\S]*?(?=\n\n|$)/gi, "\n");

  // Remove "Generate a/Create a [image/visual/photo]..." AI instruction lines
  s = s.replace(/(?:^|\n)\s*\*{0,2}(?:Generate|Create)\s+(?:a|an)\s+(?:image|visual|photo|picture|graphic)[\s\S]*?(?=\n\n|$)/gi, "\n");

  // Remove standalone bracketed image instructions like [A professional shot of...]
  s = s.replace(/\[(?:A\s+)?(?:professional|high-quality|stunning|vibrant|modern|minimalist)?\s*(?:shot|photo|image|picture)\s+(?:of|showing|featuring)[^\]]{10,300}\]/gi, "");

  // Remove "For the image: ..." blocks
  s = s.replace(/(?:^|\n)\s*\*{0,2}For\s+the\s+(?:image|visual|photo|graphic)\s*:\s*[\s\S]*?(?=\n\n|$)/gi, "\n");

  // Remove "Image suggestion:" or similar
  s = s.replace(/(?:^|\n)\s*\*{0,2}(?:Image|Visual|Photo)\s+(?:suggestion|recommendation|idea)\s*:\s*[\s\S]*?(?=\n\n|$)/gi, "\n");

  // Clean up excessive newlines
  s = s.replace(/\n{3,}/g, "\n\n").trim();
  return s;
}

export function captionLooksLikeLeakedImagePrompt(caption: string | null | undefined): boolean {
  if (!caption) return false;
  const c = caption.toLowerCase();
  return (
    c.includes("hero image") ||
    c.includes("mood/subject") ||
    c.includes("picture a ") ||
    c.includes("visual prompt") ||
    c.includes("image generation") ||
    c.includes("image:") ||
    c.includes("visual:") ||
    c.includes("for the image:") ||
    c.includes("suggested image") ||
    c.includes("generate a image") ||
    c.includes("generate an image") ||
    c.includes("create a image") ||
    c.includes("create an image") ||
    c.includes("photography style:") ||
    c.includes("[a professional shot") ||
    c.includes("[high-quality") ||
    (c.includes("**[") && (c.includes("visual") || c.includes("mood") || c.includes("scene") || c.includes("image")))
  );
}

/**
 * Build an optimized AI image generation prompt from post content.
 * This creates a proper image prompt (not social copy) suitable for AI image generators.
 */
export function buildOptimizedImagePromptFromPost(params: {
  title?: string;
  caption?: string;
  theme?: string;
  platform?: string;
  contentFormat?: string;
  businessName?: string;
  industry?: string;
  businessDescription?: string;
  brandTone?: string;
}): string {
  const lines: string[] = [];

  // Extract the core theme/concept from title or theme
  const concept = params.title?.trim() || params.theme?.trim();
  if (concept) {
    lines.push(`Create a visually compelling social media image for: "${concept}"`);
  } else {
    lines.push("Create a visually compelling social media image");
  }

  // Platform-specific aspect ratio and style hints
  const platform = (params.platform || "instagram").toLowerCase();
  const format = (params.contentFormat || "image_post").toLowerCase();

  if (format === "story" || platform === "tiktok") {
    lines.push("Aspect ratio: Vertical (9:16), mobile-first composition");
  } else if (platform === "youtube" || format === "video") {
    lines.push("Aspect ratio: Landscape (16:9), thumbnail-style composition with clear focal point");
  } else if (platform === "linkedin") {
    lines.push("Aspect ratio: Landscape (1200x627), professional and polished aesthetic");
  } else {
    lines.push("Aspect ratio: Square (1:1), bold and eye-catching for social feeds");
  }

  // Extract key themes from caption (cleaned) without the whole caption
  if (params.caption) {
    const cleanCaption = stripInternalMediaPromptsFromCaption(params.caption);
    // Extract key phrases (first sentence or key words)
    const firstSentence = cleanCaption.split(/[.!?\n]/)[0]?.trim();
    if (firstSentence && firstSentence.length > 10 && firstSentence.length < 150) {
      lines.push(`Key message to visualize: "${firstSentence}"`);
    }
  }

  // Brand context
  if (params.businessName) {
    lines.push(`Brand: ${params.businessName}${params.industry ? ` (${params.industry})` : ""}`);
  }

  const productSubject = inferProductVisualSubject({
    industry: params.industry,
    businessName: params.businessName,
    businessDescription: params.businessDescription,
    title: params.title,
    caption: params.caption,
  });
  if (productSubject) {
    lines.push(`Hero visual subject: ${productSubject}`);
    lines.push("- The image must clearly relate to the brand's product or service — not generic unrelated imagery");
  }

  if (params.brandTone) {
    lines.push(`Brand tone: ${params.brandTone}`);
  }

  // Style guidelines
  lines.push("");
  lines.push("Style guidelines:");
  lines.push("- Modern, professional aesthetic suitable for brand social presence");
  lines.push("- Vibrant colors with good contrast for mobile viewing");
  lines.push("- Clean composition with clear visual hierarchy");
  lines.push("- Authentic feel (avoid generic stock photo clichés)");
  lines.push("- Leave space for text overlay if needed");

  if (platform === "linkedin") {
    lines.push("- Professional B2B aesthetic, polished and trustworthy");
  } else if (platform === "instagram" || platform === "facebook") {
    lines.push("- Scroll-stopping visual impact, lifestyle-oriented");
  } else if (platform === "twitter") {
    lines.push("- Bold and immediate, works at small preview sizes");
  }

  return lines.join("\n");
}
