import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import {
  NavActions,
  HeroText,
  HeroVisual,
  StatsRow,
  SectionHeader,
  PulseSteps,
  FeatureGrid,
  PlansPreview,
  CtaSection,
  FooterNav,
} from "@/components/home/HomeClient";
import { getHomeCmsContent } from "@/lib/cms/homepage.server";
import { getServerBranding } from "@/lib/server-branding";

const featureIconPathMap: Record<string, string> = {
  presence: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z",
  voice: "M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z",
  intelligence: "M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z",
  strategy: "M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z",
  creative: "M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z",
  multiBrand: "M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4",
  competitor: "M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z",
  trend: "M13 7h8m0 0v8m0-8l-8 8-4-4-6 6",
  roi: "M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  campaign: "M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z",
  abTesting: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01",
  portal: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z",
  market: "M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  task: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4",
  integration: "M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4",
};

const enterpriseIconMap: Record<string, ReactNode> = {
  global: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
    />
  ),
  control: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M12 11c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm0 0V9a3 3 0 116 0v2m-6 0v2a3 3 0 106 0v-2m-9 7h12a2 2 0 002-2v-3a2 2 0 00-2-2H3a2 2 0 00-2 2v3a2 2 0 002 2h6z"
    />
  ),
  shield: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M12 2l7 4v6c0 5-3.5 9.5-7 10-3.5-.5-7-5-7-10V6l7-4zm-2.5 10.5l1.5 1.5 3.5-3.5"
    />
  ),
};

function PremiumIconBadge({
  accent,
  children,
}: {
  accent: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`relative inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${accent} text-white shadow-lg`}>
      <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
        {children}
      </svg>
    </div>
  );
}

export default async function Home() {
  const cms = await getHomeCmsContent();
  const brand = await getServerBranding();
  const logoSrc = brand.logoUrl || "/sabuji-icon.svg";
  const features = cms.features.map((feature) => ({
    title: feature.title,
    desc: feature.desc,
    color: feature.color,
    iconPath: featureIconPathMap[feature.iconKey] ?? featureIconPathMap.presence,
  }));
  const advancedFeatures = cms.advancedFeatures.map((feature) => ({
    title: feature.title,
    desc: feature.desc,
    color: feature.color,
    iconPath: featureIconPathMap[feature.iconKey] ?? featureIconPathMap.presence,
  }));

  return (
    <main className="relative min-h-screen bg-[radial-gradient(circle_at_top,_#eef2ff_0%,_#f8fafc_35%,_#ffffff_100%)]">
      <div className="pointer-events-none absolute -top-24 -start-24 h-80 w-80 rounded-full bg-fuchsia-200/40 blur-3xl animate-float" />
      <div className="pointer-events-none absolute top-1/3 -end-24 h-96 w-96 rounded-full bg-cyan-200/40 blur-3xl animate-float" style={{ animationDelay: "1.2s" }} />
      <div className="pointer-events-none absolute bottom-12 start-1/4 h-72 w-72 rounded-full bg-indigo-200/40 blur-3xl animate-float" style={{ animationDelay: "2.2s" }} />
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-white/70 bg-white/75 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <img
              src={logoSrc}
              alt=""
              className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl shadow-lg ring-2 ring-white/80 group-hover:scale-[1.02] transition-transform object-contain"
            />
            <div className="flex flex-col leading-tight">
              <span className="text-2xl sm:text-[1.65rem] font-extrabold bg-gradient-to-r from-indigo-700 to-violet-600 bg-clip-text text-transparent font-brand">
                {brand.name}
              </span>
              <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 mt-0.5">
                {brand.tagline || "Digital pulse for modern brands"}
              </span>
            </div>
          </Link>
          <nav className="hidden md:flex items-center gap-6 text-sm text-slate-600 font-medium">
            <a href="#pulse-check" className="hover:text-slate-900 transition-colors">{cms.nav.howItWorks}</a>
            <a href="#features" className="hover:text-slate-900 transition-colors">{cms.nav.features}</a>
            <a href="#advanced" className="hover:text-slate-900 transition-colors">{cms.nav.advanced}</a>
            <a href="#experience" className="hover:text-slate-900 transition-colors">{cms.nav.experience}</a>
            <a href="#stats" className="hover:text-slate-900 transition-colors">{cms.nav.results}</a>
            <Link href="/pricing" className="hover:text-slate-900 transition-colors">{cms.nav.pricing}</Link>
          </nav>
          <NavActions />
        </div>
      </header>

      {/* Hero */}
      <section className="section-enterprise relative max-w-6xl mx-auto px-6">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <HeroText content={cms.heroText} />
          <HeroVisual score={cms.heroVisual.score} metrics={cms.heroVisual.metrics} logoSrc={logoSrc} />
        </div>
      </section>

      {/* Social proof / stats */}
      <section id="stats" className="border-y border-indigo-100/80 bg-white/90 py-16 backdrop-blur">
        <div className="max-w-6xl mx-auto px-6">
          <StatsRow stats={cms.stats} />
        </div>
      </section>

      {/* Brand Signal Strip */}
      <section className="section-enterprise-tight bg-white/60">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid md:grid-cols-3 gap-3">
            {cms.brandSignals.map((signal) => (
              <div key={signal} className="rounded-2xl border border-indigo-100 bg-white/90 px-4 py-3 text-sm text-slate-600 shadow-sm">
                {signal}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Signature Experience */}
      <section className="section-enterprise">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid lg:grid-cols-2 gap-10 items-center">
            <div className="relative">
              <div className="absolute -inset-1 rounded-3xl bg-gradient-to-r from-indigo-300 via-violet-300 to-cyan-300 opacity-60 blur-xl" />
              <div className="relative rounded-3xl border border-indigo-100 bg-white/85 p-4 shadow-2xl shadow-indigo-100/70">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cms.assets.heroIllustration}
                  alt={`${brand.name} platform showcase`}
                  width={1000}
                  height={680}
                  className="h-auto w-full rounded-2xl border border-slate-100"
                />
                <div className="mt-4 grid grid-cols-3 gap-3">
                  {cms.workflowMoments.map((moment) => (
                    <div key={moment.title} className="rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">{moment.title}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div>
              <SectionHeader
                badge={`${brand.name} Signature`}
                badgeColor="indigo"
                title="Designed like a growth command center"
                subtitle={`Not another dashboard. ${brand.name} feels like one connected intelligence fabric for modern brands.`}
              />
              <div className="space-y-4">
                {cms.signaturePillars.map((point) => (
                  <div key={point} className="rounded-2xl border border-indigo-100 bg-white/80 px-5 py-4 shadow-sm">
                    <p className="text-slate-700">{point}</p>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/auth/signup"
                  className="inline-flex items-center rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-300/40 transition hover:opacity-95"
                >
                  Experience {brand.name} Live
                </Link>
                <Link
                  href="/portal/login"
                  className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  View Client Portal
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Enterprise Differentiators */}
      <section className="section-enterprise bg-white/85 border-y border-slate-200/70">
        <div className="max-w-6xl mx-auto px-6">
          <SectionHeader
            badge="Enterprise Edition"
            badgeColor="violet"
            title="Crafted for premium GCC and India brands"
            subtitle="A luxury-grade operating layer for high-growth teams that demand speed, governance, and market relevance."
          />
          <div className="grid md:grid-cols-3 gap-6">
            {cms.enterpriseDifferentiators.map((item) => (
              <div key={item.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-lg transition-all">
                <PremiumIconBadge accent={item.accent}>
                  {enterpriseIconMap[item.iconKey] ?? enterpriseIconMap.global}
                </PremiumIconBadge>
                <h3 className="mt-4 text-lg font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pulse Check Steps */}
      <section id="pulse-check" className="section-enterprise bg-white/75">
        <div className="max-w-6xl mx-auto px-6">
          <SectionHeader
            badge="How It Works"
            badgeColor="emerald"
            title="What is a Pulse Check?"
            subtitle={`In 6 steps, ${brand.name} captures your entire digital footprint and gives you a single Presence Score.`}
          />
          <PulseSteps steps={cms.pulseSteps} />
        </div>
      </section>

      {/* Features */}
      <section id="features" className="section-enterprise border-t border-slate-200/80 bg-white">
        <div className="max-w-6xl mx-auto px-6">
          <SectionHeader
            badge="Platform Capabilities"
            badgeColor="violet"
            title="Everything you need in one place"
            subtitle={`From auditing your digital presence to publishing AI-powered content — ${brand.name} is your complete digital partner.`}
          />
          <FeatureGrid features={features} />
        </div>
      </section>

      {/* Advanced Capabilities */}
      <section id="advanced" className="section-enterprise bg-[linear-gradient(180deg,_rgba(238,242,255,0.35)_0%,_rgba(255,255,255,0.9)_45%,_rgba(240,253,250,0.35)_100%)]">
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

      {/* Product Motion */}
      <section id="experience" className="section-enterprise">
        <div className="max-w-6xl mx-auto px-6">
          <div className="rounded-3xl border border-slate-200 bg-white/90 p-6 md:p-10 shadow-2xl shadow-indigo-100/70">
            <div className="grid lg:grid-cols-2 gap-8 items-center">
              <div>
                <p className="inline-flex rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
                  Product in Motion
                </p>
                <h3 className="type-h2-enterprise mt-4 font-bold text-slate-900 text-balance">
                  Vibrant experience, enterprise-grade outcomes
                </h3>
                <p className="mt-4 text-slate-600 leading-relaxed">
                  {brand.name} combines storytelling UX with operational depth. Your team gets visual clarity while the platform automates analysis, planning, approvals, publishing, and reporting.
                </p>
                <div className="mt-6 grid sm:grid-cols-2 gap-3">
                  {cms.workflowMoments.map((moment) => (
                    <div key={moment.title} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="font-semibold text-slate-900">{moment.title}</p>
                      <p className="text-xs text-slate-500 mt-1">{moment.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="relative">
                <div className="absolute inset-0 rounded-3xl bg-gradient-to-r from-indigo-400/25 via-violet-400/25 to-cyan-300/25 blur-2xl" />
                <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950">
                  <div className="video-grid-overlay absolute inset-0 z-0" />
                  <div className="video-orb absolute -top-10 -start-10 z-10 h-40 w-40 rounded-full bg-violet-400/35 blur-2xl" />
                  <div className="video-orb absolute -bottom-10 -end-8 z-10 h-44 w-44 rounded-full bg-cyan-300/35 blur-2xl" style={{ animationDelay: "0.8s" }} />
                  <Image
                    src={cms.assets.commandCenterIllustration}
                    alt={`${brand.name} interface preview`}
                    width={900}
                    height={560}
                    unoptimized
                    className="relative z-20 w-full opacity-90 mix-blend-screen"
                  />
                  <div className="absolute inset-0 z-30 bg-gradient-to-t from-slate-950/85 via-slate-900/20 to-transparent" />
                  <div className="absolute start-4 top-4 z-40 flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-white/90">
                    Live Motion
                  </div>
                  <div className="absolute inset-x-4 bottom-16 z-40">
                    <div className="grid grid-cols-3 gap-2">
                      {[72, 84, 91].map((value, idx) => (
                        <div key={value} className="rounded-lg border border-white/15 bg-white/10 px-2 py-2 text-center backdrop-blur-sm">
                          <p className="text-[10px] uppercase tracking-wide text-white/70">Signal {idx + 1}</p>
                          <p className="text-sm font-semibold text-white">{value}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-4">
                    <p className="text-xs uppercase tracking-[0.2em] text-violet-200">Live Preview</p>
                    <p className="mt-1 text-sm text-white/90">Strategy, content, campaigns, and intelligence in one command center.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Momentum Stories */}
      <section className="section-enterprise bg-white/75 border-y border-slate-200/80">
        <div className="max-w-6xl mx-auto px-6">
          <SectionHeader
            badge="Momentum Stories"
            badgeColor="emerald"
            title="Built to deliver measurable progress"
            subtitle={`Teams choose ${brand.name} to move from fragmented tools to one orchestrated growth workflow.`}
          />
          <div className="grid md:grid-cols-3 gap-6">
            {cms.momentumStories.map((story) => (
              <div key={story.company} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-lg transition-all">
                <p className="text-sm font-semibold text-indigo-700">{story.company}</p>
                <p className="mt-3 text-slate-600 leading-relaxed">{story.outcome}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Plans Preview */}
      <section id="plans" className="section-enterprise border-t border-slate-200/80 bg-gradient-to-b from-white to-indigo-50/30">
        <div className="max-w-5xl mx-auto px-6">
          <SectionHeader
            badge="Plans"
            badgeColor="indigo"
            title="Simple, transparent pricing"
            subtitle="Start free, upgrade as you grow. No long-term contracts."
          />
          <PlansPreview />
        </div>
      </section>

      {/* Two-path CTA */}
      <section className="section-enterprise border-t border-slate-200/80 bg-white">
        <div className="max-w-4xl mx-auto px-6">
          <CtaSection brandName={brand.name} />
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-slate-50 py-8">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <img src={logoSrc} alt={brand.name} className="h-6 w-6 rounded-lg opacity-70 object-contain" />
            <span className="text-sm font-bold text-slate-400 font-brand">{brand.name}</span>
            <span className="text-xs text-slate-300 ms-1">{brand.tagline || "The Digital Pulse Globe"}</span>
          </div>
          <FooterNav brandName={brand.name} />
        </div>
      </footer>
    </main>
  );
}
