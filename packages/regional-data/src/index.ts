export type MarketCode =
  | "UAE"
  | "KSA"
  | "INDIA"
  | "PAKISTAN"
  | "BANGLADESH"
  | "UK"
  | "US";

export interface CulturalCalendarEntry {
  id: string;
  date: string;
  endDate?: string;
  name: string;
  type: "religious" | "national" | "shopping" | "global";
  markets: MarketCode[];
  commercialOpportunity: "very_high" | "high" | "medium" | "low";
  leadTimeDays: number;
  hashtags: string[];
}

export interface PlatformPenetration {
  penetration: number;
  priority: number;
  adReach?: number;
  notes?: string;
}

export interface RegulatoryInfo {
  paidPartnershipDisclosureRequired: boolean;
  influencerRegistrationRequired?: boolean;
  registrationBody?: string;
  arabicFirstMandate?: boolean;
  notes: string[];
}

export interface MarketData {
  code: MarketCode;
  name: string;
  currency: string;
  primaryLanguage: string;
  languages: string[];
  socialMediaPenetration?: number;
  internetPenetration?: number;
  mobileOnlyPercent?: number;
  avgDailySocialUsageHours?: number;
  platforms: Record<string, PlatformPenetration>;
  regulatory: RegulatoryInfo;
  notes: string[];
}

export interface IndustryBenchmark {
  industry: string;
  market: MarketCode;
  medianPresenceScore: number;
  topPerformerScore: number;
  avgEngagementRate: number;
  recommendedPostingFrequency: string;
  percentileBands: { percentile: number; score: number }[];
}

export const MARKETS: Record<MarketCode, MarketData> = {
  UAE: {
    code: "UAE",
    name: "United Arab Emirates",
    currency: "AED",
    primaryLanguage: "en",
    languages: ["en", "ar"],
    socialMediaPenetration: 100,
    internetPenetration: 99,
    mobileOnlyPercent: 82,
    avgDailySocialUsageHours: 3.07,
    platforms: {
      whatsapp: { penetration: 85.8, priority: 1 },
      facebook: { penetration: 81.6, priority: 2 },
      instagram: { penetration: 77.5, priority: 3 },
      tiktok: { penetration: 118.5, priority: 4, notes: "Exceeds 100% due to multiple accounts" },
      youtube: { penetration: 73, priority: 5 },
      linkedin: { penetration: 84, priority: 6 },
      snapchat: { penetration: 45, priority: 7 },
    },
    regulatory: {
      paidPartnershipDisclosureRequired: true,
      influencerRegistrationRequired: true,
      registrationBody: "UAE National Media Council (NMC)",
      notes: ["Halal content guidelines are recommended but not legally mandated for most categories"],
    },
    notes: ["High WhatsApp/Instagram usage", "Ramadan and White Friday are major campaign windows"],
  },
  KSA: {
    code: "KSA",
    name: "Saudi Arabia",
    currency: "SAR",
    primaryLanguage: "ar",
    languages: ["ar", "en"],
    socialMediaPenetration: 82,
    internetPenetration: 98,
    mobileOnlyPercent: 76,
    avgDailySocialUsageHours: 3.2,
    platforms: {
      snapchat: { penetration: 73, priority: 1, notes: "Snapchat is #1 in KSA" },
      youtube: { penetration: 89, priority: 2 },
      instagram: { penetration: 80, priority: 3 },
      tiktok: { penetration: 71, priority: 4 },
      twitter: { penetration: 67, priority: 5, notes: "High Twitter usage in KSA" },
      facebook: { penetration: 64, priority: 6 },
    },
    regulatory: {
      paidPartnershipDisclosureRequired: true,
      arabicFirstMandate: true,
      notes: ["Vision 2030 alignment welcomed in brand content"],
    },
    notes: ["Arabic-first content is strongly preferred", "Snapchat and YouTube are high-priority channels"],
  },
  INDIA: {
    code: "INDIA",
    name: "India",
    currency: "INR",
    primaryLanguage: "hi",
    languages: ["hi", "en", "ta", "te", "bn", "ml"],
    socialMediaPenetration: 52,
    internetPenetration: 52,
    mobileOnlyPercent: 90,
    avgDailySocialUsageHours: 4.1,
    platforms: {
      youtube: { penetration: 65, priority: 1, adReach: 491_000_000 },
      facebook: { penetration: 55, priority: 2 },
      instagram: { penetration: 45, priority: 3 },
      whatsapp: { penetration: 85, priority: 4 },
      linkedin: { penetration: 18, priority: 5 },
    },
    regulatory: {
      paidPartnershipDisclosureRequired: true,
      registrationBody: "ASCI (Advertising Standards Council of India)",
      notes: ["IT Act applies to digital advertising", "GST display not required in social ads"],
    },
    notes: ["TikTok banned — YouTube Shorts is primary short-video channel", "Regional language content 4-5x more engaging than English"],
  },
  PAKISTAN: {
    code: "PAKISTAN",
    name: "Pakistan",
    currency: "PKR",
    primaryLanguage: "ur",
    languages: ["ur", "en"],
    socialMediaPenetration: 46,
    internetPenetration: 46,
    mobileOnlyPercent: 85,
    avgDailySocialUsageHours: 3.5,
    platforms: {
      facebook: { penetration: 40, priority: 1, adReach: 40_000_000 },
      youtube: { penetration: 45, priority: 2 },
      instagram: { penetration: 20, priority: 3 },
      tiktok: { penetration: 18, priority: 4, notes: "Periodic bans — plan YouTube Shorts backup" },
      whatsapp: { penetration: 75, priority: 5 },
    },
    regulatory: {
      paidPartnershipDisclosureRequired: true,
      registrationBody: "PEMRA / PMDA",
      notes: ["Content moderation policies are tightening"],
    },
    notes: ["Urdu-first messaging improves accessibility", "Cricket season is the single highest-engagement cultural moment"],
  },
  BANGLADESH: {
    code: "BANGLADESH",
    name: "Bangladesh",
    currency: "BDT",
    primaryLanguage: "bn",
    languages: ["bn", "en"],
    socialMediaPenetration: 44.5,
    internetPenetration: 44.5,
    mobileOnlyPercent: 95,
    avgDailySocialUsageHours: 3.25,
    platforms: {
      facebook: { penetration: 65, priority: 1, adReach: 60_000_000 },
      tiktok: { penetration: 48, priority: 2, adReach: 46_500_000 },
      youtube: { penetration: 35, priority: 3 },
      instagram: { penetration: 12, priority: 5 },
    },
    regulatory: {
      paidPartnershipDisclosureRequired: true,
      notes: ["Evolving digital advertising standards"],
    },
    notes: ["Mobile-first usage is dominant (95%)", "Facebook Groups are a primary social commerce channel", "Bengali content 5x more engaging than English"],
  },
  UK: {
    code: "UK",
    name: "United Kingdom",
    currency: "GBP",
    primaryLanguage: "en",
    languages: ["en"],
    socialMediaPenetration: 84,
    internetPenetration: 97,
    mobileOnlyPercent: 52,
    platforms: {
      facebook: { penetration: 73, priority: 1 },
      instagram: { penetration: 60, priority: 2 },
      linkedin: { penetration: 38, priority: 3 },
      tiktok: { penetration: 33, priority: 4 },
      youtube: { penetration: 80, priority: 5 },
    },
    regulatory: {
      paidPartnershipDisclosureRequired: true,
      registrationBody: "ASA (Advertising Standards Authority)",
      notes: ["GDPR compliance required for all data collection"],
    },
    notes: ["Useful diaspora expansion market for South Asian brands"],
  },
  US: {
    code: "US",
    name: "United States",
    currency: "USD",
    primaryLanguage: "en",
    languages: ["en"],
    socialMediaPenetration: 80,
    internetPenetration: 92,
    mobileOnlyPercent: 45,
    platforms: {
      facebook: { penetration: 68, priority: 1 },
      instagram: { penetration: 47, priority: 2 },
      tiktok: { penetration: 33, priority: 3 },
      linkedin: { penetration: 31, priority: 4 },
      youtube: { penetration: 77, priority: 5 },
    },
    regulatory: {
      paidPartnershipDisclosureRequired: true,
      registrationBody: "FTC (Federal Trade Commission)",
      notes: ["FTC endorsement guidelines apply to influencer marketing"],
    },
    notes: ["Useful diaspora expansion market for South Asian brands"],
  },
};

export const INDUSTRY_BENCHMARKS: IndustryBenchmark[] = [
  { industry: "restaurant", market: "UAE", medianPresenceScore: 62, topPerformerScore: 85, avgEngagementRate: 3.2, recommendedPostingFrequency: "5-7x per week", percentileBands: [{ percentile: 25, score: 48 }, { percentile: 50, score: 62 }, { percentile: 75, score: 73 }, { percentile: 90, score: 82 }] },
  { industry: "restaurant", market: "INDIA", medianPresenceScore: 55, topPerformerScore: 78, avgEngagementRate: 2.8, recommendedPostingFrequency: "5-7x per week", percentileBands: [{ percentile: 25, score: 40 }, { percentile: 50, score: 55 }, { percentile: 75, score: 66 }, { percentile: 90, score: 75 }] },
  { industry: "fashion", market: "UAE", medianPresenceScore: 68, topPerformerScore: 90, avgEngagementRate: 4.1, recommendedPostingFrequency: "7-10x per week", percentileBands: [{ percentile: 25, score: 52 }, { percentile: 50, score: 68 }, { percentile: 75, score: 78 }, { percentile: 90, score: 87 }] },
  { industry: "fashion", market: "INDIA", medianPresenceScore: 58, topPerformerScore: 82, avgEngagementRate: 3.5, recommendedPostingFrequency: "7-10x per week", percentileBands: [{ percentile: 25, score: 44 }, { percentile: 50, score: 58 }, { percentile: 75, score: 70 }, { percentile: 90, score: 80 }] },
  { industry: "technology", market: "UAE", medianPresenceScore: 55, topPerformerScore: 80, avgEngagementRate: 2.0, recommendedPostingFrequency: "3-5x per week", percentileBands: [{ percentile: 25, score: 42 }, { percentile: 50, score: 55 }, { percentile: 75, score: 67 }, { percentile: 90, score: 77 }] },
  { industry: "retail", market: "UAE", medianPresenceScore: 60, topPerformerScore: 84, avgEngagementRate: 3.0, recommendedPostingFrequency: "5-7x per week", percentileBands: [{ percentile: 25, score: 45 }, { percentile: 50, score: 60 }, { percentile: 75, score: 72 }, { percentile: 90, score: 81 }] },
  { industry: "retail", market: "INDIA", medianPresenceScore: 52, topPerformerScore: 76, avgEngagementRate: 2.5, recommendedPostingFrequency: "5-7x per week", percentileBands: [{ percentile: 25, score: 38 }, { percentile: 50, score: 52 }, { percentile: 75, score: 64 }, { percentile: 90, score: 73 }] },
  { industry: "healthcare", market: "UAE", medianPresenceScore: 50, topPerformerScore: 75, avgEngagementRate: 1.8, recommendedPostingFrequency: "3-4x per week", percentileBands: [{ percentile: 25, score: 38 }, { percentile: 50, score: 50 }, { percentile: 75, score: 62 }, { percentile: 90, score: 72 }] },
  // Pakistan benchmarks
  { industry: "ecommerce", market: "PAKISTAN", medianPresenceScore: 45, topPerformerScore: 70, avgEngagementRate: 2.2, recommendedPostingFrequency: "5-7x per week", percentileBands: [{ percentile: 25, score: 32 }, { percentile: 50, score: 45 }, { percentile: 75, score: 58 }, { percentile: 90, score: 67 }] },
  { industry: "fashion", market: "PAKISTAN", medianPresenceScore: 50, topPerformerScore: 74, avgEngagementRate: 3.0, recommendedPostingFrequency: "5-7x per week", percentileBands: [{ percentile: 25, score: 36 }, { percentile: 50, score: 50 }, { percentile: 75, score: 62 }, { percentile: 90, score: 71 }] },
  { industry: "restaurant", market: "PAKISTAN", medianPresenceScore: 42, topPerformerScore: 68, avgEngagementRate: 2.5, recommendedPostingFrequency: "4-6x per week", percentileBands: [{ percentile: 25, score: 30 }, { percentile: 50, score: 42 }, { percentile: 75, score: 55 }, { percentile: 90, score: 65 }] },
  { industry: "retail", market: "PAKISTAN", medianPresenceScore: 40, topPerformerScore: 65, avgEngagementRate: 2.0, recommendedPostingFrequency: "4-6x per week", percentileBands: [{ percentile: 25, score: 28 }, { percentile: 50, score: 40 }, { percentile: 75, score: 52 }, { percentile: 90, score: 62 }] },
  // Bangladesh benchmarks
  { industry: "ecommerce", market: "BANGLADESH", medianPresenceScore: 40, topPerformerScore: 65, avgEngagementRate: 2.0, recommendedPostingFrequency: "5-7x per week", percentileBands: [{ percentile: 25, score: 28 }, { percentile: 50, score: 40 }, { percentile: 75, score: 52 }, { percentile: 90, score: 62 }] },
  { industry: "fashion", market: "BANGLADESH", medianPresenceScore: 44, topPerformerScore: 68, avgEngagementRate: 2.8, recommendedPostingFrequency: "5-7x per week", percentileBands: [{ percentile: 25, score: 32 }, { percentile: 50, score: 44 }, { percentile: 75, score: 56 }, { percentile: 90, score: 65 }] },
  { industry: "retail", market: "BANGLADESH", medianPresenceScore: 38, topPerformerScore: 62, avgEngagementRate: 1.8, recommendedPostingFrequency: "4-5x per week", percentileBands: [{ percentile: 25, score: 26 }, { percentile: 50, score: 38 }, { percentile: 75, score: 50 }, { percentile: 90, score: 60 }] },
];

export function getIndustryBenchmark(market: string, industry: string): IndustryBenchmark {
  const key = market.toUpperCase() as MarketCode;
  const normalized = industry.toLowerCase().trim();
  const exact = INDUSTRY_BENCHMARKS.find((b) => b.market === key && b.industry === normalized);
  if (exact) return exact;
  const marketOnly = INDUSTRY_BENCHMARKS.find((b) => b.market === key);
  if (marketOnly) return { ...marketOnly, industry: normalized };
  return {
    industry: normalized,
    market: key,
    medianPresenceScore: 58,
    topPerformerScore: 82,
    avgEngagementRate: 2.5,
    recommendedPostingFrequency: "3-5x per week",
    percentileBands: [
      { percentile: 25, score: 44 },
      { percentile: 50, score: 58 },
      { percentile: 75, score: 69 },
      { percentile: 90, score: 78 },
    ],
  };
}

export const CULTURAL_CALENDAR_SEED: CulturalCalendarEntry[] = [
  {
    id: "ramadan-2026",
    date: "2026-02-18",
    endDate: "2026-03-19",
    name: "Ramadan",
    type: "religious",
    markets: ["UAE", "KSA", "INDIA", "PAKISTAN", "BANGLADESH", "UK", "US"],
    commercialOpportunity: "very_high",
    leadTimeDays: 30,
    hashtags: ["#Ramadan", "#RamadanOffers", "#Iftar"],
  },
  {
    id: "eid-al-fitr-2026",
    date: "2026-03-20",
    name: "Eid al-Fitr",
    type: "religious",
    markets: ["UAE", "KSA", "INDIA", "PAKISTAN", "BANGLADESH", "UK", "US"],
    commercialOpportunity: "very_high",
    leadTimeDays: 14,
    hashtags: ["#Eid", "#EidMubarak", "#EidOffers"],
  },
  {
    id: "india-independence-day",
    date: "2026-08-15",
    name: "India Independence Day",
    type: "national",
    markets: ["INDIA"],
    commercialOpportunity: "high",
    leadTimeDays: 10,
    hashtags: ["#IndependenceDay", "#India"],
  },
  {
    id: "pakistan-independence-day",
    date: "2026-08-14",
    name: "Pakistan Independence Day",
    type: "national",
    markets: ["PAKISTAN"],
    commercialOpportunity: "high",
    leadTimeDays: 10,
    hashtags: ["#Pakistan", "#IndependenceDay"],
  },
  {
    id: "uae-national-day",
    date: "2026-12-02",
    name: "UAE National Day",
    type: "national",
    markets: ["UAE"],
    commercialOpportunity: "high",
    leadTimeDays: 10,
    hashtags: ["#UAENationalDay", "#UAE"],
  },
  {
    id: "black-friday-2026",
    date: "2026-11-27",
    name: "Black Friday",
    type: "shopping",
    markets: ["UAE", "KSA", "INDIA", "UK", "US"],
    commercialOpportunity: "very_high",
    leadTimeDays: 21,
    hashtags: ["#BlackFriday", "#Sale", "#Deals"],
  },
];

export function getMarketData(market: string): MarketData | null {
  const key = market.toUpperCase() as MarketCode;
  return MARKETS[key] ?? null;
}

export function getCalendarEntries(filters?: {
  market?: string;
  year?: number;
  month?: number;
}): CulturalCalendarEntry[] {
  let entries = CULTURAL_CALENDAR_SEED;

  if (filters?.market) {
    const key = filters.market.toUpperCase() as MarketCode;
    entries = entries.filter((entry) => entry.markets.includes(key));
  }

  if (typeof filters?.year === "number") {
    entries = entries.filter((entry) => new Date(entry.date).getUTCFullYear() === filters.year);
  }

  if (typeof filters?.month === "number") {
    entries = entries.filter((entry) => new Date(entry.date).getUTCMonth() + 1 === filters.month);
  }

  return entries;
}

/**
 * Returns all religious and cultural calendar events (Ramadan, Eid, Diwali, Christmas, etc.).
 * Used by intelligence service and pulse engine for campaign window detection.
 */
export function getReligiousAndCulturalEvents(_year: number): CulturalCalendarEntry[] {
  return CULTURAL_CALENDAR_SEED.filter((entry) => entry.type === "religious");
}

// ---------------------------------------------------------------------------
// Language Registry — 8 target languages per PRD
// ---------------------------------------------------------------------------

export type ScriptDirection = "ltr" | "rtl";

export interface LanguageConfig {
  code: string;
  name: string;
  nativeName: string;
  script: string;
  direction: ScriptDirection;
  fontStack: string;
  markets: MarketCode[];
  aiPromptPolicy: {
    systemInstruction: string;
    qualityChecks: string[];
    toneGuidance: string;
    maxHashtagsInLatin: number;
  };
}

export const LANGUAGES: Record<string, LanguageConfig> = {
  en: {
    code: "en",
    name: "English",
    nativeName: "English",
    script: "Latin",
    direction: "ltr",
    fontStack: "system-ui, sans-serif",
    markets: ["UAE", "KSA", "INDIA", "PAKISTAN", "BANGLADESH", "UK", "US"],
    aiPromptPolicy: {
      systemInstruction: "Write content in English. Use clear, professional language appropriate for the target market.",
      qualityChecks: ["Grammar and spelling must be correct", "Avoid culturally insensitive idioms"],
      toneGuidance: "Adapt formality to platform — LinkedIn formal, Instagram conversational, TikTok casual.",
      maxHashtagsInLatin: 30,
    },
  },
  ar: {
    code: "ar",
    name: "Arabic",
    nativeName: "العربية",
    script: "Arabic",
    direction: "rtl",
    fontStack: "'Noto Sans Arabic', 'Noto Kufi Arabic', 'Tahoma', 'Arial', sans-serif",
    markets: ["UAE", "KSA"],
    aiPromptPolicy: {
      systemInstruction: "اكتب المحتوى باللغة العربية الفصحى الحديثة (MSA). Write ALL content output in Arabic script. Do NOT transliterate — write natively in Arabic. Hashtags may be bilingual (Arabic + English).",
      qualityChecks: [
        "Must use Arabic script throughout — no romanized Arabic",
        "Grammar must follow MSA rules",
        "Diacritics optional but preferred for ambiguous words",
        "Numbers should use Western Arabic numerals (0-9) for business content",
      ],
      toneGuidance: "Arabic business content tends to be slightly more formal. Respect cultural sensitivities around religion, gender, and politics.",
      maxHashtagsInLatin: 15,
    },
  },
  hi: {
    code: "hi",
    name: "Hindi",
    nativeName: "हिन्दी",
    script: "Devanagari",
    direction: "ltr",
    fontStack: "'Noto Sans Devanagari', 'Mangal', sans-serif",
    markets: ["INDIA"],
    aiPromptPolicy: {
      systemInstruction: "हिन्दी में सामग्री लिखें। Write ALL content in Hindi using Devanagari script. Hashtags can mix Hindi and English. Common English loanwords in Devanagari are acceptable (e.g., मार्केटिंग, ब्रांड).",
      qualityChecks: [
        "Must use Devanagari script — no romanized Hindi (Hinglish is acceptable only for hashtags)",
        "Use standard Hindi grammar",
        "Avoid regional dialects unless specifically requested",
      ],
      toneGuidance: "Hindi content can be warm and expressive. Use respectful forms (आप) for business content, familiar (तुम/तू) only if brand voice is very casual.",
      maxHashtagsInLatin: 30,
    },
  },
  ur: {
    code: "ur",
    name: "Urdu",
    nativeName: "اردو",
    script: "Nastaliq/Arabic",
    direction: "rtl",
    fontStack: "'Noto Nastaliq Urdu', 'Jameel Noori Nastaleeq', 'Urdu Typesetting', sans-serif",
    markets: ["PAKISTAN"],
    aiPromptPolicy: {
      systemInstruction: "اردو میں مواد لکھیں۔ Write ALL content in Urdu using Nastaliq script. Hashtags may be bilingual (Urdu + English).",
      qualityChecks: [
        "Must use Urdu/Arabic script — no romanized Urdu",
        "Use proper Urdu grammar and vocabulary (not Hindi equivalents where distinct)",
        "Respect Pakistani cultural context",
      ],
      toneGuidance: "Urdu business content balances formality with warmth. Use آپ (aap) for respectful address.",
      maxHashtagsInLatin: 20,
    },
  },
  bn: {
    code: "bn",
    name: "Bengali",
    nativeName: "বাংলা",
    script: "Bengali",
    direction: "ltr",
    fontStack: "'Noto Sans Bengali', 'SolaimanLipi', sans-serif",
    markets: ["BANGLADESH", "INDIA"],
    aiPromptPolicy: {
      systemInstruction: "বাংলায় সামগ্রী লিখুন। Write ALL content in Bengali using Bengali script. Hashtags may mix Bengali and English.",
      qualityChecks: [
        "Must use Bengali script — no romanized Bengali",
        "Use standard Bengali (Shudho Bhasha) for formal content",
        "Colloquial (Cholito Bhasha) acceptable for social media",
      ],
      toneGuidance: "Bengali audiences respond well to emotional, storytelling-driven content. Use আপনি (apni) for formal, তুমি (tumi) for semi-formal.",
      maxHashtagsInLatin: 25,
    },
  },
  ta: {
    code: "ta",
    name: "Tamil",
    nativeName: "தமிழ்",
    script: "Tamil",
    direction: "ltr",
    fontStack: "'Noto Sans Tamil', 'Latha', sans-serif",
    markets: ["INDIA"],
    aiPromptPolicy: {
      systemInstruction: "தமிழில் உள்ளடக்கத்தை எழுதுங்கள். Write ALL content in Tamil using Tamil script. Technical/English loanwords can be written in Tamil script or left in English.",
      qualityChecks: [
        "Must use Tamil script",
        "Grammar should follow modern written Tamil conventions",
        "Avoid mixing scripts mid-sentence",
      ],
      toneGuidance: "Tamil audiences appreciate culturally rich, respectful content. Use formal registers for business, informal for lifestyle brands.",
      maxHashtagsInLatin: 25,
    },
  },
  te: {
    code: "te",
    name: "Telugu",
    nativeName: "తెలుగు",
    script: "Telugu",
    direction: "ltr",
    fontStack: "'Noto Sans Telugu', 'Gautami', sans-serif",
    markets: ["INDIA"],
    aiPromptPolicy: {
      systemInstruction: "తెలుగులో కంటెంట్ వ్రాయండి. Write ALL content in Telugu using Telugu script. English loanwords may be transliterated into Telugu or left in English for technical terms.",
      qualityChecks: [
        "Must use Telugu script",
        "Use modern written Telugu conventions",
        "Avoid overly literary/classical forms unless brand voice demands it",
      ],
      toneGuidance: "Telugu content should be warm and inviting. Use respectful forms (మీరు/meeru) for business content.",
      maxHashtagsInLatin: 25,
    },
  },
  ml: {
    code: "ml",
    name: "Malayalam",
    nativeName: "മലയാളം",
    script: "Malayalam",
    direction: "ltr",
    fontStack: "'Noto Sans Malayalam', 'Kartika', sans-serif",
    markets: ["INDIA"],
    aiPromptPolicy: {
      systemInstruction: "മലയാളത്തിൽ ഉള്ളടക്കം എഴുതുക. Write ALL content in Malayalam using Malayalam script. English technical terms may remain in English.",
      qualityChecks: [
        "Must use Malayalam script",
        "Follow modern Malayalam orthography",
        "Avoid mixing scripts unnecessarily",
      ],
      toneGuidance: "Malayalam audiences are highly literate. Content can be sophisticated. Use respectful forms for business content.",
      maxHashtagsInLatin: 25,
    },
  },
};

export const RTL_LANGUAGES = Object.values(LANGUAGES)
  .filter((l) => l.direction === "rtl")
  .map((l) => l.code);

export function getLanguageConfig(code: string): LanguageConfig | null {
  return LANGUAGES[code.toLowerCase()] ?? null;
}

const LANGUAGE_CODE_ALIASES: Record<string, string> = {
  rnglish: "en",
  engish: "en",
  englis: "en",
  english: "en",
};

/** Map discovery typos / full language names to ISO codes used by LANGUAGES. */
export function normalizeLanguageCode(raw: string): string {
  const t = raw.trim().toLowerCase();
  if (!t) return "en";
  if (LANGUAGES[t]) return t;
  if (LANGUAGE_CODE_ALIASES[t]) return LANGUAGE_CODE_ALIASES[t];
  for (const lang of Object.values(LANGUAGES)) {
    if (lang.name.toLowerCase() === t || lang.nativeName.toLowerCase() === t) {
      return lang.code;
    }
  }
  return t;
}

export function normalizeLanguageList(items: string[] | null | undefined): string[] {
  if (!items?.length) return ["en"];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const code = normalizeLanguageCode(item);
    if (!seen.has(code)) {
      seen.add(code);
      out.push(code);
    }
  }
  return out.length ? out : ["en"];
}

export function getLanguageDisplayName(codeOrLabel: string): string {
  const code = normalizeLanguageCode(codeOrLabel);
  return LANGUAGES[code]?.name ?? codeOrLabel.trim();
}

export function isRtlLanguage(code: string): boolean {
  return RTL_LANGUAGES.includes(code.toLowerCase());
}

export function getLanguagesForMarket(market: string): LanguageConfig[] {
  const key = market.toUpperCase() as MarketCode;
  return Object.values(LANGUAGES).filter((l) => l.markets.includes(key));
}

export function buildContentPromptPrefix(
  languageCode: string,
  brandVoiceDna?: { toneAttributes?: string[]; vocabulary?: { preferred?: string[]; avoid?: string[] } } | null,
): string {
  const lang = getLanguageConfig(languageCode);
  if (!lang) return "";

  let prefix = `${lang.aiPromptPolicy.systemInstruction}\n`;
  prefix += `Quality requirements:\n${lang.aiPromptPolicy.qualityChecks.map((c) => `- ${c}`).join("\n")}\n`;
  prefix += `Tone: ${lang.aiPromptPolicy.toneGuidance}\n`;

  if (brandVoiceDna) {
    if (brandVoiceDna.toneAttributes?.length) {
      prefix += `Brand tone attributes: ${brandVoiceDna.toneAttributes.join(", ")}.\n`;
    }
    if (brandVoiceDna.vocabulary?.preferred?.length) {
      prefix += `Preferred vocabulary: ${brandVoiceDna.vocabulary.preferred.slice(0, 10).join(", ")}.\n`;
    }
    if (brandVoiceDna.vocabulary?.avoid?.length) {
      prefix += `Avoid vocabulary: ${brandVoiceDna.vocabulary.avoid.slice(0, 10).join(", ")}.\n`;
    }
  }

  return prefix;
}

/** Default platforms when market is unknown or GLOBAL (baseline list). */
const PULSE_DEFAULT_COVERAGE_PLATFORMS = ["instagram", "facebook", "linkedin", "twitter", "tiktok", "youtube"] as const;

/**
 * Social platforms Pulse treats as the coverage set for scoring and “missing channel” gaps.
 * Uses `MARKETS[code].platforms` when the market exists (e.g. India omits TikTok); otherwise defaults.
 */
export function getPulseCoveragePlatformIds(marketCode: string): string[] {
  const key = marketCode.toUpperCase() as MarketCode;
  const m = MARKETS[key];
  if (m?.platforms && Object.keys(m.platforms).length > 0) {
    return Object.entries(m.platforms)
      .sort((a, b) => (a[1].priority ?? 99) - (b[1].priority ?? 99))
      .map(([id]) => id.toLowerCase());
  }
  return [...PULSE_DEFAULT_COVERAGE_PLATFORMS];
}

/**
 * Short compliance block for strategy / narrative prompts so models respect regional platform reality.
 */
export function getRegionalStrategyComplianceAppendix(marketCode: string): string {
  const key = marketCode.toUpperCase() as MarketCode;
  const m = MARKETS[key];
  if (!m) {
    return `Inferred market: ${marketCode}. Align channels with where the business operates; do not recommend platforms that are banned or unavailable in those jurisdictions.`;
  }
  const platformSummary = Object.entries(m.platforms)
    .sort((a, b) => (a[1].priority ?? 99) - (b[1].priority ?? 99))
    .map(([id, meta]) => `${id}${meta.notes ? ` (${meta.notes})` : ""}`)
    .join("; ");
  const notes = m.notes.join("; ");
  return `PRIMARY MARKET: ${m.name} (${m.code}). Regionally relevant channels (by priority): ${platformSummary}. Notes: ${notes}. Do not recommend channels that are illegal or effectively unavailable to the audience in this market (e.g. TikTok is not a viable channel for India).`;
}

/** Lowercase platform ids the product must not treat as in-market options (strategy, briefs, etc.). */
export function excludedSocialPlatformsForMarket(marketCode: string): string[] {
  const key = marketCode.toUpperCase() as MarketCode;
  if (key === "INDIA") return ["tiktok"];
  return [];
}
