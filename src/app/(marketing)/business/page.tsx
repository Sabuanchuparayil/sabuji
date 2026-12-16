import type { Metadata } from "next";
import Link from "next/link";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";
import { BusinessPricingContent } from "@/components/marketing/business/BusinessPricingContent";
import {
  BUSINESS_PULSE_URL,
  BUSINESS_TRIAL_DAYS,
  BUSINESS_TRIAL_LIMITS,
  BUSINESS_TRIAL_PLAN_NAME,
  businessSignupUrl,
} from "@/lib/business-product";

const DESCRIPTION =
  "Sabuji Social OS checks your online presence, plans and writes your posts, finds new leads, and keeps customer messages and deals in one place. Built for small and growing businesses.";

export const metadata: Metadata = {
  title: "Sabuji Social OS for businesses",
  description: DESCRIPTION,
  alternates: { canonical: `${CANONICAL_SITE_ORIGIN}/business` },
  openGraph: {
    url: `${CANONICAL_SITE_ORIGIN}/business`,
    title: "Sabuji Social OS — your whole marketing team, in one app",
    description: DESCRIPTION,
  },
};

const TRIAL_CTA = `Start ${BUSINESS_TRIAL_DAYS}-day free trial`;

const STEPS = [
  { step: "01", title: "Check", desc: "Enter your website. In about a minute you get a Presence Score, a SWOT and quick wins for your business." },
  { step: "02", title: "Plan", desc: "Sabuji learns your brand voice and builds a week-by-week posting plan for the platforms your customers use." },
  { step: "03", title: "Grow", desc: "Publish posts, find leads, answer customer messages and track deals — all from the same app." },
];

/** Minimum plan shown on each card matches FEATURE_ACCESS in the business app. */
const FEATURES = [
  { title: "Pulse Check", desc: "Instant presence score with a SWOT, quick wins and lead previews.", plan: "Free" },
  { title: "Strategy & brand voice", desc: "AI-built positioning, brand voice and messaging pillars that stay consistent.", plan: "Growth+" },
  { title: "Content Studio", desc: "Write and schedule posts for Instagram, Facebook, LinkedIn and Threads, with one-click manual posting for X.", plan: "Growth+" },
  { title: "Content calendar", desc: "7-day cycles on Growth; 14- and 30-day planning on Scale and Pro.", plan: "Growth+" },
  { title: "SEO", desc: "Basic audits on Growth; full SEO, schema, search-bot rules and AI-assistant tracking on Scale and Pro.", plan: "Growth+" },
  { title: "Lead engine", desc: "Find businesses that match your ideal customer, reveal contacts and score the fit.", plan: "Scale+" },
  { title: "Outreach & follow-ups", desc: "Email sequences that keep new leads warm without manual chasing.", plan: "Scale+" },
  { title: "Pipeline", desc: "A simple board to move every lead from first message to closed deal.", plan: "Scale+" },
  { title: "Unified inbox", desc: "WhatsApp, Messenger and Instagram messages in one place, with AI reply suggestions you approve.", plan: "Pro" },
];

const h2 = {
  fontFamily: "var(--font-display)",
  fontSize: "clamp(30px, 3.6vw, 46px)",
  fontWeight: 800,
  letterSpacing: "-1.2px",
  color: "var(--foreground)",
  lineHeight: 1.1,
} as const;

const card = { border: "1px solid var(--border)", background: "var(--background-card)" } as const;

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-4 text-[12px] font-bold uppercase tracking-[0.12em]" style={{ color: "var(--primary)" }}>
      {children}
    </p>
  );
}

export default function BusinessHomePage() {
  return (
    <>
      <section style={{ paddingTop: 140, paddingBottom: 72, background: "var(--background)" }}>
        <div className="mkt-container">
          <Eyebrow>Sabuji Social OS · for small and growing businesses</Eyebrow>
          <h1
            style={{ fontFamily: "var(--font-display)", fontSize: "clamp(40px, 5vw, 64px)", fontWeight: 800, lineHeight: 1.05, letterSpacing: "-2px", color: "var(--foreground)", maxWidth: 820 }}
          >
            Your whole marketing team, <span className="gradient-text">in one app.</span>
          </h1>
          <p className="mt-6 max-w-xl text-[17px] leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
            Sabuji Social OS checks your online presence, plans and writes your posts, finds new leads, and keeps customer
            messages and deals in one place — so you can grow without hiring an agency.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href={businessSignupUrl()}
              className="rounded-[10px] px-7 py-3.5 text-[15px] font-semibold text-white no-underline"
              style={{ background: "var(--primary)", boxShadow: "0 0 40px rgba(108,71,255,0.4)" }}
            >
              {TRIAL_CTA} →
            </a>
            <a
              href={BUSINESS_PULSE_URL}
              className="rounded-[10px] px-7 py-3.5 text-[15px] font-semibold no-underline"
              style={{ border: "1px solid var(--border)", color: "var(--foreground)" }}
            >
              Get a free Pulse Check
            </a>
          </div>
          <p className="mt-4 text-[14px]" style={{ color: "var(--subtle-foreground)" }}>
            {BUSINESS_TRIAL_DAYS} days of {BUSINESS_TRIAL_PLAN_NAME} with {BUSINESS_TRIAL_LIMITS.leads} leads and{" "}
            {BUSINESS_TRIAL_LIMITS.emails} outreach emails. No card to start — keep the free plan if you don&apos;t upgrade.
          </p>
        </div>
      </section>

      <section id="how-it-works" style={{ padding: "72px 0", background: "var(--background-secondary)" }}>
        <div className="mkt-container">
          <Eyebrow>How it works</Eyebrow>
          <h2 style={h2}>Check. Plan. Grow.</h2>
          <p className="mt-3 max-w-2xl text-[17px]" style={{ color: "var(--muted-foreground)" }}>
            Built for owners and small teams who don&apos;t have a marketing department — English-first, with local know-how
            for the UAE and GCC, India and Sri Lanka.
          </p>
          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
            {STEPS.map((item) => (
              <div key={item.step} className="rounded-2xl p-6" style={card}>
                <span className="text-[13px] font-bold" style={{ color: "var(--primary)", fontFamily: "var(--font-mono)" }}>
                  {item.step}
                </span>
                <h3 className="mt-3 text-[20px] font-bold" style={{ color: "var(--foreground)" }}>{item.title}</h3>
                <p className="mt-2 text-[14px] leading-relaxed" style={{ color: "var(--muted-foreground)" }}>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="features" style={{ padding: "72px 0", background: "var(--background)" }}>
        <div className="mkt-container">
          <Eyebrow>Features</Eyebrow>
          <h2 style={h2}>Everything in one app.</h2>
          <p className="mt-3 text-[17px]" style={{ color: "var(--muted-foreground)" }}>
            Replace the separate tools for posts, leads, messages and deals.
          </p>
          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="flex flex-col rounded-2xl p-6" style={card}>
                <h3 className="text-[17px] font-bold" style={{ color: "var(--foreground)" }}>{feature.title}</h3>
                <p className="mt-2 flex-1 text-[14px] leading-relaxed" style={{ color: "var(--muted-foreground)" }}>{feature.desc}</p>
                <span
                  className="mt-4 self-start rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                  style={{ border: "1px solid rgba(108,71,255,0.4)", color: "var(--primary)" }}
                >
                  {feature.plan}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" style={{ padding: "72px 0", background: "var(--background-secondary)" }}>
        <div className="mkt-container">
          <div className="mb-10 text-center">
            <Eyebrow>Pricing</Eyebrow>
            <h2 style={h2}>Try Scale free for {BUSINESS_TRIAL_DAYS} days.</h2>
            <p className="mx-auto mt-3 max-w-xl text-[17px]" style={{ color: "var(--muted-foreground)" }}>
              Every new account gets {BUSINESS_TRIAL_PLAN_NAME} for {BUSINESS_TRIAL_DAYS} days with no card. Then pick a plan,
              or stay on the free plan with your data intact.
            </p>
          </div>
          <BusinessPricingContent showExtras={false} />
        </div>
      </section>

      <section style={{ padding: "72px 0", background: "var(--background)" }}>
        <div className="mkt-container text-center">
          <h2 style={h2}>See how customers find you today.</h2>
          <p className="mx-auto mt-3 max-w-xl text-[17px]" style={{ color: "var(--muted-foreground)" }}>
            Run a free Pulse Check, then start your trial when you&apos;re ready.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a
              href={BUSINESS_PULSE_URL}
              className="rounded-[10px] px-7 py-3.5 text-[15px] font-semibold no-underline"
              style={{ border: "1px solid var(--border)", color: "var(--foreground)" }}
            >
              Get a free Pulse Check
            </a>
            <a
              href={businessSignupUrl()}
              className="rounded-[10px] px-7 py-3.5 text-[15px] font-semibold text-white no-underline"
              style={{ background: "var(--primary)" }}
            >
              {TRIAL_CTA} — no card needed
            </a>
          </div>
          <p className="mt-8 text-[14px]" style={{ color: "var(--muted-foreground)" }}>
            Running marketing for client brands?{" "}
            <Link href="/" className="font-medium no-underline" style={{ color: "var(--primary)" }}>
              Sabuji for agencies →
            </Link>{" "}
            ·{" "}
            <Link href="/compare" className="font-medium no-underline" style={{ color: "var(--primary)" }}>
              Compare both
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
