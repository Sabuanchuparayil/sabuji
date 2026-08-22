import type { SupportedLocale } from "@/lib/i18n";

export const MARKETING_COPY = {
  navHowItWorks: "How It Works",
  navFeatures: "Features",
  navPricing: "Pricing",
  navPulse: "Free Pulse Check",
  navRegions: "Regions",
  signIn: "Sign in",
  startFree: "Start free",
  startFreeArrow: "Start free →",
  freeBadge: "Free",
  tagline: "Every market has a pulse. Sabuji knows it.",
  product: "Product",
  company: "Company",
  support: "Support",
  privacy: "Privacy",
  terms: "Terms",
  rights: "All rights reserved.",
} as const;

export type MarketingCopyKey = keyof typeof MARKETING_COPY;

type CopyMap = Record<MarketingCopyKey, string>;

const AR: CopyMap = {
  navHowItWorks: "كيف يعمل",
  navFeatures: "المزايا",
  navPricing: "الأسعار",
  navPulse: "فحص النبض المجاني",
  navRegions: "المناطق",
  signIn: "تسجيل الدخول",
  startFree: "ابدأ مجانًا",
  startFreeArrow: "ابدأ مجانًا ←",
  freeBadge: "مجاني",
  tagline: "لكل سوق نبض. سابوجي يعرفه.",
  product: "المنتج",
  company: "الشركة",
  support: "الدعم",
  privacy: "الخصوصية",
  terms: "الشروط",
  rights: "جميع الحقوق محفوظة.",
};

const HI: CopyMap = {
  navHowItWorks: "यह कैसे काम करता है",
  navFeatures: "विशेषताएँ",
  navPricing: "मूल्य",
  navPulse: "मुफ़्त पल्स जाँच",
  navRegions: "क्षेत्र",
  signIn: "साइन इन",
  startFree: "मुफ़्त शुरू करें",
  startFreeArrow: "मुफ़्त शुरू करें →",
  freeBadge: "मुफ़्त",
  tagline: "हर बाज़ार की एक नब्ज़ होती है। सबुजी उसे जानता है।",
  product: "उत्पाद",
  company: "कंपनी",
  support: "सहायता",
  privacy: "गोपनीयता",
  terms: "शर्तें",
  rights: "सर्वाधिकार सुरक्षित।",
};

const UR: CopyMap = {
  navHowItWorks: "یہ کیسے کام کرتا ہے",
  navFeatures: "خصوصیات",
  navPricing: "قیمتیں",
  navPulse: "مفت پلس چیک",
  navRegions: "علاقے",
  signIn: "سائن ان",
  startFree: "مفت شروع کریں",
  startFreeArrow: "مفت شروع کریں ←",
  freeBadge: "مفت",
  tagline: "ہر مارکیٹ کی ایک نبض ہوتی ہے۔ سبوجی اسے جانتا ہے۔",
  product: "پروڈکٹ",
  company: "کمپنی",
  support: "سپورٹ",
  privacy: "رازداری",
  terms: "شرائط",
  rights: "جملہ حقوق محفوظ ہیں۔",
};

const BN: CopyMap = {
  navHowItWorks: "কীভাবে কাজ করে",
  navFeatures: "ফিচার",
  navPricing: "মূল্য",
  navPulse: "ফ্রি পালস চেক",
  navRegions: "অঞ্চল",
  signIn: "সাইন ইন",
  startFree: "ফ্রি শুরু করুন",
  startFreeArrow: "ফ্রি শুরু করুন →",
  freeBadge: "ফ্রি",
  tagline: "প্রতিটি বাজারের একটি নাড়ি আছে। সাবুজি তা জানে।",
  product: "পণ্য",
  company: "কোম্পানি",
  support: "সহায়তা",
  privacy: "গোপনীয়তা",
  terms: "শর্তাবলী",
  rights: "সর্বস্বত্ব সংরক্ষিত।",
};

const TRANSLATIONS: Record<SupportedLocale, CopyMap> = {
  en: { ...MARKETING_COPY },
  ar: AR,
  hi: HI,
  ur: UR,
  bn: BN,
  ta: { ...MARKETING_COPY },
  te: { ...MARKETING_COPY },
  ml: { ...MARKETING_COPY },
};

export function translateMarketing(locale: SupportedLocale, key: MarketingCopyKey): string {
  return TRANSLATIONS[locale]?.[key] ?? MARKETING_COPY[key];
}
