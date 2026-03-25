/** Industries that can use the product catalog / marketplace (product-based brands). */
export const MARKETPLACE_ELIGIBLE_INDUSTRIES = [
  "E-commerce",
  "Retail",
  "F&B",
  "Food & Beverage",
  "Manufacturing",
  "Beauty & Cosmetics",
] as const;

export function isMarketplaceEligibleIndustry(industry: string | null | undefined): boolean {
  if (!industry?.trim()) return false;
  const t = industry.trim();
  return (MARKETPLACE_ELIGIBLE_INDUSTRIES as readonly string[]).some(
    (e) => e.toLowerCase() === t.toLowerCase()
  );
}
