export type ScanFindings = {
  quickWins: string[];
  strengths: string[];
};

const stringList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && v.trim().length > 0) : [];

const num = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

/**
 * Reads the site-specific findings saved with a public Pulse Check. Scans made
 * before findings were stored only have the three scores, so those fall back to
 * score-based tips.
 */
export function parseScanFindings(breakdown: unknown): ScanFindings {
  if (!breakdown || typeof breakdown !== "object") return { quickWins: [], strengths: [] };
  const b = breakdown as Record<string, unknown>;
  const quickWins = stringList(b.quickWins);
  const strengths = stringList(b.strengths);
  if (quickWins.length > 0 || strengths.length > 0) return { quickWins, strengths };

  const legacy: string[] = [];
  const seo = num(b.seoScore);
  const social = num(b.socialCoverage);
  const brand = num(b.brandCompleteness);
  if (seo != null && seo < 50) legacy.push("Improve page titles, meta descriptions, and social preview tags.");
  if (social != null && social < 50) legacy.push("Link your social profiles clearly on your homepage.");
  if (brand != null && brand < 50) legacy.push("Add a strong title, meta description, and Open Graph image.");
  return { quickWins: legacy, strengths: [] };
}
