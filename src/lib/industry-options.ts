/**
 * Canonical industry list for brands, Pulse leads, and intelligence filters.
 * Keep in sync across IndustryMultiSelect, PulseChatbot, and intelligence dashboard.
 */
export const BRAND_INDUSTRY_OPTIONS = [
  "Agriculture & Agritech",
  "Agency",
  "Automotive",
  "Beauty & Cosmetics",
  "Chemicals & Petrochemicals",
  "Construction & Infrastructure",
  "Consulting",
  "E-commerce",
  "Education",
  "Electronics",
  "Energy & Utilities",
  "FMCG / Consumer Goods",
  "Finance",
  "Fitness",
  "Food & Beverage",
  "Food Processing",
  "Healthcare",
  "Hospitality",
  "Legal",
  "Logistics & Supply Chain",
  "Manufacturing",
  "Marketing",
  "Media",
  "Non-profit",
  "Pharma & Biotech",
  "Real Estate",
  "Retail",
  "SaaS",
  "Steel & Metals",
  "Technology",
  "Textiles & Apparel",
  "Travel",
  "Other",
] as const;

/** Intelligence page adds a cross-industry aggregate option */
export const INTELLIGENCE_INDUSTRY_OPTIONS = [...BRAND_INDUSTRY_OPTIONS, "general"] as const;

export type BrandIndustry = (typeof BRAND_INDUSTRY_OPTIONS)[number];
