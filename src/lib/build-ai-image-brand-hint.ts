/**
 * Human-readable hint for AI image prompts (geography / market alignment).
 * Used by Content Calendar and Creatives tab — server still enriches from DB on generate.
 */
export function buildAiImageBrandHint(p: {
  industry?: string | null;
  businessLocation?: string | null;
  serviceArea?: string | null;
  targetGeographies?: string[] | null;
}): string {
  const parts: string[] = [];
  if (p.industry?.trim()) parts.push(`Industry: ${p.industry.trim()}`);
  if (p.businessLocation?.trim()) parts.push(`Geography / market: ${p.businessLocation.trim()}`);
  if (p.serviceArea?.trim()) parts.push(`Service area: ${p.serviceArea.trim()}`);
  const geo = p.targetGeographies?.map((g) => g.trim()).filter(Boolean) ?? [];
  if (geo.length) parts.push(`Target regions: ${geo.join(", ")}`);
  if (parts.length === 0) return "";
  return `${parts.join(". ")}. Align imagery and cultural cues with these markets.`;
}
