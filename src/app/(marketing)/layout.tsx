import type { Metadata } from "next";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";
import { SiteNav } from "@/components/marketing/SiteNav";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { PulseChatbot } from "@/components/marketing/PulseChatbot";
import { MarketingThemeProvider } from "@/components/ui/MarketingThemeProvider";
import { AppToaster } from "@/components/ui/AppToaster";
import "./marketing.css";

const SITE_NAME = "Sabuji";
const SITE_TAGLINE = "The agency OS for multi-brand marketing";
const SITE_DESCRIPTION =
  "Sabuji gives agencies and multi-brand teams one workspace for presence audits, strategy, multilingual content, approvals and client reporting, with white-label reports on Enterprise.";

export const metadata: Metadata = {
  title: {
    default: `${SITE_NAME} — ${SITE_TAGLINE}`,
    template: `%s — ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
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
    "Agency OS for multi-brand marketing — Pulse presence audits, strategy, multilingual content studio, approvals, competitor analysis and white-label client reporting. English-first, with native content for the UAE and GCC, India and Sri Lanka.",
  offers: {
    "@type": "AggregateOffer",
    priceCurrency: "USD",
    lowPrice: "0",
    highPrice: "199",
    offerCount: "4",
  },
  featureList: [
    "Presence Score (0-100 digital health metric)",
    "90-Day AI Strategy Engine",
    "Brand Voice DNA extraction",
    "Multilingual Content Studio (6 languages)",
    "Competitor SEO & social benchmarking",
    "Campaign planning & approvals",
    "ROI analytics & reporting",
    "White-label reports & client portal (Enterprise)",
  ],
  screenshot: `${CANONICAL_SITE_ORIGIN}/images/sabuji-command-center.svg`,
  inLanguage: ["en", "ar", "hi", "ta", "te", "ml"],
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
        text: "Sabuji is an agency OS for teams that run marketing for several brands. Each client gets a workspace with a Presence Score (0-100), a 90-day strategy, Brand Voice DNA, a multilingual content studio, approvals and client reporting — white-labelled on Enterprise. It is English-first and writes natively in Arabic, Hindi, Tamil, Telugu and Malayalam. Single businesses can use Sabuji Social OS at app.sabujipro.com.",
      },
    },
    {
      "@type": "Question",
      name: "How does the Pulse Check work?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Enter any website URL. The free Pulse Check reads the homepage — titles, descriptions, headings, mobile setup, structured data, share previews and linked social profiles — and returns a 0-100 Presence Score with up to five fixes specific to that site. Up to three free checks a day. Adding the brand to a workspace lets you run competitor benchmarks, a SWOT and a strategy brief using AI credits.",
      },
    },
    {
      "@type": "Question",
      name: "What does Sabuji cost?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Sabuji for agencies has four plans: Launch is free (1 client brand, 10 content items a month), Solo is $39/month (5 client brands), Team is $89/month (10 client brands, ad management, trend intelligence, social listening, API access and webhooks) and Enterprise is $199/month (30 client brands, social listening, white-label, client portals and priority support). Annual billing saves up to 20%. No long-term contracts. Single businesses use Sabuji Social OS instead, with its own Growth, Scale and Pro plans and a 14-day free trial. Current prices are always on sabujipro.com/pricing.",
      },
    },
    {
      "@type": "Question",
      name: "Which languages does Sabuji support?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Sabuji generates native-quality content in 6 languages: English, Arabic, Hindi, Tamil, Telugu and Malayalam — with full right-to-left support for Arabic. Content is generated natively, not translated.",
      },
    },
    {
      "@type": "Question",
      name: "Which markets does Sabuji cover?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Sabuji works for clients in any English-speaking market. It goes deeper in the UAE and GCC and India, with cultural calendars for festivals and campaign windows, compliance checks against UAE NMC and India ASCI guidance, and platform-specific strategy. For Sri Lanka it writes in Tamil and English, with a Sri Lankan cultural calendar coming.",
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
    <MarketingThemeProvider>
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
