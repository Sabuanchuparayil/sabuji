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

const stats = [
  { value: 87, suffix: "%", label: "Average score improvement in 90 days" },
  { value: 6, suffix: "s", label: "Seconds to generate a Presence Score" },
  { value: 8, suffix: "+", label: "Languages supported with RTL" },
  { value: 5, suffix: "", label: "GCC + India marketplaces integrated" },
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

      {/* Two-path CTA */}
      <section className="py-20">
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
