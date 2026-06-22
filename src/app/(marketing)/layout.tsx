import type { Metadata } from "next";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";
import { SiteNav } from "@/components/marketing/SiteNav";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { PulseChatbot } from "@/components/marketing/PulseChatbot";
import { MarketingThemeProvider } from "@/components/ui/MarketingThemeProvider";
import { AppToaster } from "@/components/ui/AppToaster";
import "./marketing.css";

const SITE_NAME = "Sabuji";
const SITE_DESCRIPTION =
  "Every market has a pulse. Sabuji knows it. AI-powered growth intelligence for modern brands — strategy, content, campaigns, and analytics.";

export const metadata: Metadata = {
  title: {
    default: `${SITE_NAME} — The intelligent Growth OS for Modern Brands`,
    template: `%s — ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `${SITE_NAME} — The intelligent Growth OS for Modern Brands`,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — The intelligent Growth OS for Modern Brands`,
    description: SITE_DESCRIPTION,
  },
};

const ORG_JSONLD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: SITE_NAME,
  url: CANONICAL_SITE_ORIGIN,
  logo: `${CANONICAL_SITE_ORIGIN}/sabuji-logo.png`,
  description: SITE_DESCRIPTION,
  foundingDate: "2024",
  sameAs: [],
};

const SOFTWARE_JSONLD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: SITE_NAME,
  url: CANONICAL_SITE_ORIGIN,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description:
    "AI-powered digital presence intelligence platform — Pulse scoring, content strategy, multilingual content studio, competitor analysis, and agency management for brands in UAE, India, Saudi Arabia, Pakistan, and Bangladesh.",
  offers: {
    "@type": "AggregateOffer",
    priceCurrency: "USD",
    lowPrice: "0",
    highPrice: "79",
    offerCount: "5",
  },
  featureList: [
    "Presence Score (0-100 digital health metric)",
    "90-Day AI Strategy Engine",
    "Brand Voice DNA extraction",
    "Multilingual Content Studio (8 languages)",
    "Competitor SEO & social benchmarking",
    "Campaign planning & approvals",
    "ROI analytics & reporting",
    "Agency white-label OS",
  ],
  screenshot: `${CANONICAL_SITE_ORIGIN}/images/sabuji-command-center.svg`,
  inLanguage: ["en", "ar", "hi", "ur", "bn", "ta", "te", "ml"],
};

const FAQ_JSONLD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "What is Sabuji?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Sabuji is an AI-powered growth intelligence platform that scans your brand's digital footprint — website, SEO, social media, and competitors — and delivers a Presence Score (0-100), 90-day marketing strategy, multilingual content studio, and agency management tools. It supports 8 languages natively (Arabic, Hindi, Urdu, Bengali, Tamil, Telugu, Malayalam, English) and is designed for brands and agencies operating in UAE, India, Saudi Arabia, Pakistan, and Bangladesh.",
      },
    },
    {
      "@type": "Question",
      name: "How does the Pulse Check work?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Enter any website URL. Sabuji's Pulse engine crawls your website, SEO, social profiles, and competitors in about 30 seconds, then uses AI to synthesize everything into a scored Presence Report with strengths, gaps, and actionable recommendations.",
      },
    },
    {
      "@type": "Question",
      name: "What does Sabuji cost?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Sabuji offers five plans: Launch (free forever — 1 brand, 15 content items/month), Pro at $29/month (5 brands, ad management, trend intelligence), Growth at $49/month (15 brands, API access, webhooks), Scale at $79/month (25 brands, white-label, client portals, priority support), and Enterprise (custom pricing — unlimited brands, custom AI quotas, SLA). Annual billing saves up to 20%. No long-term contracts required.",
      },
    },
    {
      "@type": "Question",
      name: "Which languages does Sabuji support?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Sabuji generates native-quality content in 8 languages: Arabic, Hindi, Urdu, Bengali, Tamil, Telugu, Malayalam, and English — with full RTL support for Arabic and Urdu. Content is generated natively, not translated.",
      },
    },
    {
      "@type": "Question",
      name: "Which markets does Sabuji cover?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Sabuji provides deep cultural intelligence for UAE, Saudi Arabia, India, Pakistan, and Bangladesh — including cultural calendars with 40+ festivals and campaign windows, market-specific regulatory compliance (NMC, ASCI, PMDA), and platform-specific strategy for each region.",
      },
    },
  ],
};

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <MarketingThemeProvider defaultTheme="dark" storageKey="sabuji-theme">
      <div className="marketing-theme" suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ORG_JSONLD) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(SOFTWARE_JSONLD) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_JSONLD) }}
        />
      <SiteNav />
      <AppToaster />
      <main>{children}</main>
        <SiteFooter />
        <PulseChatbot />
      </div>
    </MarketingThemeProvider>
  );
}
