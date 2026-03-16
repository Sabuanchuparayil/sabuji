import Link from "next/link";
import Image from "next/image";
import {
  NavActions,
  HeroText,
  HeroVisual,
  StatsRow,
  SectionHeader,
  PulseSteps,
  FeatureGrid,
  CtaSection,
  FooterNav,
} from "@/components/home/HomeClient";

const pulseSteps = [
  { step: "01", title: "Brand Profile", desc: "Tell us about your business, goals, and target audience." },
  { step: "02", title: "Channel Connect", desc: "Link your website URL and all your social accounts." },
  { step: "03", title: "Web Presence Scan", desc: "We crawl and analyze your website — SEO, meta tags, content quality." },
  { step: "04", title: "Social Snapshot", desc: "We pull real-time metrics from every connected channel." },
  { step: "05", title: "Pulse Analysis", desc: "AI processes everything and identifies strengths, gaps, and opportunities." },
  { step: "06", title: "Presence Score", desc: "Your digital health, scored 0–100. One number. Full clarity." },
];

const features = [
  {
    title: "Presence Score",
    desc: "One number. All your channels. Website, SEO, and every social platform unified into a single score. Know where you stand instantly.",
    color: "indigo" as const,
    iconPath: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z",
  },
  {
    title: "Brand Voice DNA",
    desc: "AI auto-extracts your unique voice archetype, tone, vocabulary, and writing style from existing content. Every piece stays on-brand.",
    color: "emerald" as const,
    iconPath: "M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z",
  },
  {
    title: "Intelligence Brief",
    desc: "Competitive SWOT analysis, audience insights, channel opportunities, and quick wins — generated from your actual data.",
    color: "violet" as const,
    iconPath: "M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z",
  },
  {
    title: "90-Day Strategy Engine",
    desc: "Focused AI-driven discovery sessions produce actionable strategies with content pillars, platform tactics, and milestone tracking.",
    color: "amber" as const,
    iconPath: "M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z",
  },
  {
    title: "Creative Studio",
    desc: "Content calendar, creative assets, and brand vault — all in one place. Manage approvals, schedule posts, and keep every asset organized.",
    color: "rose" as const,
    iconPath: "M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z",
  },
  {
    title: "Multi-brand Architecture",
    desc: "Manage 1 brand or 100. Full data isolation, role-based access, dedicated portals, and Mission Control for your portfolio.",
    color: "sky" as const,
    iconPath: "M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4",
  },
];

const advancedFeatures = [
  {
    title: "Competitor Intelligence",
    desc: "Track competitor websites and social presence. Get automated alerts on their moves, run SWOT analysis, and find gaps to exploit.",
    color: "rose" as const,
    iconPath: "M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z",
  },
  {
    title: "Trend Radar",
    desc: "Real-time social trend detection — trending hashtags, emerging topics, viral formats, and audience behavior shifts across all platforms.",
    color: "violet" as const,
    iconPath: "M13 7h8m0 0v8m0-8l-8 8-4-4-6 6",
  },
  {
    title: "ROI Analytics & Reports",
    desc: "Track performance ROI, generate scheduled reports, and compare predicted vs actual outcomes with AI-powered forecasting.",
    color: "emerald" as const,
    iconPath: "M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  },
  {
    title: "Ad Campaign Manager",
    desc: "Launch, pause, and optimize paid social campaigns. Track spend, impressions, and conversions — all from one unified dashboard.",
    color: "amber" as const,
    iconPath: "M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z",
  },
  {
    title: "Content A/B Testing",
    desc: "Test content variations side by side, track performance, and automatically promote winners. Data-driven content that converts.",
    color: "indigo" as const,
    iconPath: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01",
  },
  {
    title: "Client Portal",
    desc: "Branded stakeholder portals with approval workflows, brand asset libraries, project briefs, and real-time status updates.",
    color: "sky" as const,
    iconPath: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z",
  },
  {
    title: "Market Intelligence",
    desc: "Regional market data, industry benchmarks, compliance requirements, and cultural calendars for GCC, India, and global markets.",
    color: "emerald" as const,
    iconPath: "M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  },
  {
    title: "Team & Task Management",
    desc: "Assign tasks, set milestones, track progress, and collaborate with team members — all tied to brand strategies and campaigns.",
    color: "amber" as const,
    iconPath: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4",
  },
  {
    title: "Webhook & API Integrations",
    desc: "Connect Sabuji to your existing tools via webhooks and APIs. Automate workflows across your marketing stack seamlessly.",
    color: "rose" as const,
    iconPath: "M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4",
  },
];

const stats = [
  { value: 87, suffix: "%", label: "Average score improvement in 90 days" },
  { value: 6, suffix: "s", label: "Seconds to generate a Presence Score" },
  { value: 15, suffix: "+", label: "Platform capabilities integrated" },
  { value: 8, suffix: "+", label: "Languages with RTL support" },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50">
      {/* Header */}
      <header className="border-b border-slate-200/80 bg-white/70 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <Image
              src="/futureglob-logo.png"
              alt="Futureglob"
              width={140}
              height={32}
              className="h-8 w-auto"
              priority
            />
            <span className="text-xl font-bold text-slate-800 font-brand">Sabuji</span>
          </Link>
          <nav className="hidden md:flex items-center gap-6 text-sm text-slate-600 font-medium">
            <a href="#pulse-check" className="hover:text-slate-900 transition-colors">How It Works</a>
            <a href="#features" className="hover:text-slate-900 transition-colors">Features</a>
            <a href="#advanced" className="hover:text-slate-900 transition-colors">Advanced</a>
            <a href="#stats" className="hover:text-slate-900 transition-colors">Results</a>
            <Link href="/pricing" className="hover:text-slate-900 transition-colors">Pricing</Link>
          </nav>
          <NavActions />
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-6 py-20 md:py-28">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <HeroText />
          <HeroVisual />
        </div>
      </section>

      {/* Social proof / stats */}
      <section id="stats" className="border-t border-slate-200/80 bg-white py-16">
        <div className="max-w-6xl mx-auto px-6">
          <StatsRow stats={stats} />
        </div>
      </section>

      {/* Pulse Check Steps */}
      <section id="pulse-check" className="py-20">
        <div className="max-w-6xl mx-auto px-6">
          <SectionHeader
            badge="How It Works"
            badgeColor="emerald"
            title="What is a Pulse Check?"
            subtitle="In 6 steps, Sabuji captures your entire digital footprint and gives you a single Presence Score."
          />
          <PulseSteps steps={pulseSteps} />
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-slate-200/80 bg-white py-20">
        <div className="max-w-6xl mx-auto px-6">
          <SectionHeader
            badge="Platform Capabilities"
            badgeColor="violet"
            title="Everything you need in one place"
            subtitle="From auditing your digital presence to publishing AI-powered content — Sabuji is your complete digital partner."
          />
          <FeatureGrid features={features} />
        </div>
      </section>

      {/* Advanced Capabilities */}
      <section id="advanced" className="py-20">
        <div className="max-w-6xl mx-auto px-6">
          <SectionHeader
            badge="Advanced Capabilities"
            badgeColor="rose"
            title="Built for serious growth"
            subtitle="Competitor tracking, ad management, ROI analytics, A/B testing, and market intelligence — all powered by AI."
          />
          <FeatureGrid features={advancedFeatures} />
        </div>
      </section>

      {/* Two-path CTA */}
      <section className="py-20 border-t border-slate-200/80 bg-white">
        <div className="max-w-4xl mx-auto px-6">
          <CtaSection />
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-slate-50 py-8">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Image
              src="/futureglob-logo.png"
              alt="Futureglob"
              width={100}
              height={24}
              className="h-5 w-auto opacity-60"
            />
            <span className="text-sm font-bold text-slate-400 font-brand">Sabuji</span>
            <span className="text-xs text-slate-300 ms-1">The Digital Pulse Glob</span>
          </div>
          <FooterNav />
        </div>
      </footer>
    </main>
  );
}
