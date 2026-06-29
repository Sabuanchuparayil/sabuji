/**
 * Human-readable hint for AI image prompts (geography / market alignment).
 * Used by Content Calendar and Creatives tab — server still enriches from DB on generate.
 */
export function buildAiImageBrandHint(p: {
  industry?: string | null;
  businessName?: string | null;
  businessDescription?: string | null;
  businessLocation?: string | null;
  serviceArea?: string | null;
  targetGeographies?: string[] | null;
}): string {
  const parts: string[] = [];
  if (p.industry?.trim()) parts.push(`Industry: ${p.industry.trim()}`);
  if (p.businessName?.trim()) parts.push(`Brand: ${p.businessName.trim()}`);

  const desc = p.businessDescription?.trim();
  if (desc) {
    parts.push(`Business: ${desc.slice(0, 200)}${desc.length > 200 ? "…" : ""}`);
  }

  const corpus = [p.businessDescription, p.businessName, p.industry].filter(Boolean).join(" ");
  if (/\b(scooter|e-?scooter|electric scooter|ev\b|electric vehicle|mobility)\b/i.test(corpus)) {
    parts.push(
      "Hero subject: feature the brand's electric scooter or mobility product as the central focus — not a generic unrelated vehicle",
    );
  }

  if (p.businessLocation?.trim()) parts.push(`Geography / market: ${p.businessLocation.trim()}`);
  if (p.serviceArea?.trim()) parts.push(`Service area: ${p.serviceArea.trim()}`);
  const geo = p.targetGeographies?.map((g) => g.trim()).filter(Boolean) ?? [];
  if (geo.length) parts.push(`Target regions: ${geo.join(", ")}`);
  if (parts.length === 0) return "";
  return `${parts.join(". ")}. Align imagery and cultural cues with these markets.`;
}
