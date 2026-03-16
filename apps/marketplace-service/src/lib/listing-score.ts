export const MARKETPLACE_GUIDELINES: Record<string, { titleMaxLen: number; descMaxLen: number; maxBullets: number; maxSearchTerms: number; notes: string }> = {
  noon: { titleMaxLen: 200, descMaxLen: 2000, maxBullets: 7, maxSearchTerms: 20, notes: "Noon UAE/KSA marketplace. Arabic+English bilingual titles perform well." },
  amazon_ae: { titleMaxLen: 200, descMaxLen: 2000, maxBullets: 5, maxSearchTerms: 250, notes: "Amazon.ae (UAE). Backend search terms up to 250 bytes. English-first, Arabic helpful." },
  amazon_in: { titleMaxLen: 200, descMaxLen: 2000, maxBullets: 5, maxSearchTerms: 250, notes: "Amazon.in (India). English or Hindi. Include regional search terms." },
  flipkart: { titleMaxLen: 200, descMaxLen: 3000, maxBullets: 10, maxSearchTerms: 30, notes: "Flipkart (India). English-first. Focus on specifications and comparisons." },
  shopify: { titleMaxLen: 255, descMaxLen: 5000, maxBullets: 10, maxSearchTerms: 30, notes: "Shopify store. SEO-optimized, customer-facing." },
  daraz_pk: { titleMaxLen: 255, descMaxLen: 3000, maxBullets: 8, maxSearchTerms: 20, notes: "Daraz Pakistan. Urdu+English bilingual titles. Price-sensitive audience. Include size/variant info." },
  daraz_bd: { titleMaxLen: 255, descMaxLen: 3000, maxBullets: 8, maxSearchTerms: 20, notes: "Daraz Bangladesh. Bengali+English bilingual. Focus on value proposition and free delivery mentions." },
  evaly_bd: { titleMaxLen: 200, descMaxLen: 2000, maxBullets: 6, maxSearchTerms: 15, notes: "Evaly Bangladesh. Bengali-first. Short punchy descriptions. Emphasize discounts and cashback." },
};

export interface ListingInput {
  title: string;
  description: string;
  bulletPoints: string[];
  searchTerms: string[];
  images?: string[];
}

export interface ScoreResult {
  score: number;
  notes: {
    titleScore: number;
    descScore: number;
    bulletScore: number;
    keywordScore: number;
    imageScore: number;
    issues: string[];
  };
}

export function computeOptimizationScore(listing: ListingInput, marketplace: string): ScoreResult {
  const guide = MARKETPLACE_GUIDELINES[marketplace] ?? MARKETPLACE_GUIDELINES.shopify;
  let score = 0;
  const issues: string[] = [];

  if (listing.title.length > 20) score += 10;
  if (listing.title.length >= 60 && listing.title.length <= guide.titleMaxLen) score += 15;
  else if (listing.title.length > guide.titleMaxLen) { score += 5; issues.push(`Title exceeds ${guide.titleMaxLen} chars`); }
  else { score += 5; issues.push("Title is short — aim for 60+ characters with keywords"); }

  if (listing.description.length > 100) score += 10;
  if (listing.description.length >= 300) score += 10;
  if (listing.description.length >= 500) score += 5;
  else issues.push("Description under 500 chars — expand with benefits and features");

  const bulletCount = listing.bulletPoints.length;
  if (bulletCount >= 3) score += 10;
  if (bulletCount >= guide.maxBullets) score += 10;
  else if (bulletCount < 3) issues.push("Add at least 3 bullet points highlighting key features");

  if (listing.searchTerms.length >= 5) score += 8;
  if (listing.searchTerms.length >= 10) score += 7;
  else issues.push("Add more search terms for better discoverability");

  const imgCount = listing.images?.length ?? 0;
  if (imgCount >= 1) score += 5;
  if (imgCount >= 3) score += 5;
  if (imgCount >= 5) score += 5;
  else issues.push(`Add more images (${imgCount}/5 minimum recommended)`);

  return {
    score: Math.min(100, score),
    notes: {
      titleScore: Math.min(25, listing.title.length >= 60 ? 25 : 10),
      descScore: Math.min(25, listing.description.length >= 500 ? 25 : Math.round(listing.description.length / 20)),
      bulletScore: Math.min(20, bulletCount >= guide.maxBullets ? 20 : bulletCount * 4),
      keywordScore: Math.min(15, listing.searchTerms.length >= 10 ? 15 : listing.searchTerms.length),
      imageScore: Math.min(15, imgCount >= 5 ? 15 : imgCount * 3),
      issues,
    },
  };
}
