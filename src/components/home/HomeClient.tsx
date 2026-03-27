"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatedSection } from "@/components/ui/AnimatedSection";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { PulseScoreRing } from "@/components/ui/PulseScoreRing";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { useLocale } from "@/components/providers/LocaleProvider";

const colorMap: Record<string, { bg: string; text: string; badge: string; border: string }> = {
  indigo: { bg: "bg-indigo-100", text: "text-indigo-600", badge: "bg-indigo-50 text-indigo-700 border-indigo-100", border: "border-indigo-200" },
  emerald: { bg: "bg-emerald-100", text: "text-emerald-600", badge: "bg-emerald-50 text-emerald-700 border-emerald-100", border: "border-emerald-200" },
  violet: { bg: "bg-violet-100", text: "text-violet-600", badge: "bg-violet-50 text-violet-700 border-violet-100", border: "border-violet-200" },
  amber: { bg: "bg-amber-100", text: "text-amber-600", badge: "bg-amber-50 text-amber-700 border-amber-100", border: "border-amber-200" },
  rose: { bg: "bg-rose-100", text: "text-rose-600", badge: "bg-rose-50 text-rose-700 border-rose-100", border: "border-rose-200" },
  sky: { bg: "bg-sky-100", text: "text-sky-600", badge: "bg-sky-50 text-sky-700 border-sky-100", border: "border-sky-200" },
};

type HeroTextData = {
  badge: string;
  titleLead: string;
  titleAccent: string;
  description: string;
  trustLine: string;
  proofLine: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
};

type HeroVisualMetric = {
  label: string;
  value: string;
  color: string;
  position: string;
  delay: string;
};

// ─── Nav Actions (with language switcher + mobile menu) ──────────────────

function NavActions() {
  const { isRtl } = useLocale();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      <nav className={`flex items-center gap-3 ${isRtl ? "flex-row-reverse" : ""}`}>
        <LanguageSwitcher className="hidden sm:block !max-w-[140px] !py-1.5 !text-xs" />
        <Link
          href="/auth/login"
          className="hidden sm:inline text-sm text-slate-600 hover:text-slate-900 font-medium transition-colors"
        >
          Sign in
        </Link>
        <Link
          href="/auth/signup"
          className="hidden sm:inline-flex px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-colors shadow-sm"
        >
          Start free
        </Link>
        <button
          type="button"
          className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg hover:bg-slate-100 transition-colors"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
        >
          {mobileOpen ? (
            <svg className="w-5 h-5 text-slate-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          ) : (
            <svg className="w-5 h-5 text-slate-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" /></svg>
          )}
        </button>
      </nav>
      {mobileOpen && (
        <div className="md:hidden absolute top-full left-0 right-0 bg-white/95 backdrop-blur-xl border-b border-slate-200 shadow-lg z-40 animate-in slide-in-from-top-2 duration-200">
          <div className="max-w-6xl mx-auto px-6 py-4 flex flex-col gap-3">
            <a href="#pulse-check" onClick={() => setMobileOpen(false)} className="text-sm text-slate-700 font-medium py-2 hover:text-indigo-600 transition-colors">How it works</a>
            <a href="#features" onClick={() => setMobileOpen(false)} className="text-sm text-slate-700 font-medium py-2 hover:text-indigo-600 transition-colors">Features</a>
            <a href="#advanced" onClick={() => setMobileOpen(false)} className="text-sm text-slate-700 font-medium py-2 hover:text-indigo-600 transition-colors">Advanced</a>
            <a href="#experience" onClick={() => setMobileOpen(false)} className="text-sm text-slate-700 font-medium py-2 hover:text-indigo-600 transition-colors">Experience</a>
            <Link href="/pricing" onClick={() => setMobileOpen(false)} className="text-sm text-slate-700 font-medium py-2 hover:text-indigo-600 transition-colors">Pricing</Link>
            <hr className="border-slate-200" />
            <div className="flex gap-3 py-1">
              <Link href="/auth/login" className="flex-1 text-center py-2.5 text-sm font-medium text-slate-700 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors">Sign in</Link>
              <Link href="/auth/signup" className="flex-1 text-center py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm">Start free</Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ─── Hero Text ───────────────────────────────────────────────────────────

function HeroText({ content }: { content: HeroTextData }) {
  return (
    <AnimatedSection direction="up" className="text-center lg:text-start">
      <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-indigo-50 text-indigo-700 text-xs font-semibold rounded-full mb-6 border border-indigo-100">
        <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse" />
        {content.badge}
      </div>
      <h1 className="type-display-enterprise text-slate-900 mb-6 text-balance">
        {content.titleLead}{" "}
        <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-violet-600">
          {content.titleAccent}
        </span>
      </h1>
      <p className="type-body-luxury text-slate-600 mb-4 max-w-xl">
        {content.description}
      </p>
      <p className="text-sm text-slate-500 mb-4 max-w-xl">
        {content.trustLine}
      </p>
      <p className="text-sm text-emerald-600 font-medium mb-8">
        {content.proofLine}
      </p>
      <div className="flex flex-wrap justify-center lg:justify-start gap-4">
        <Link
          href={content.primaryCtaHref}
          className="group inline-flex px-8 py-3.5 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 transition-all text-base"
        >
          {content.primaryCtaLabel}
          <svg className="w-5 h-5 ms-2 group-hover:translate-x-0.5 transition-transform icon-directional" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
          </svg>
        </Link>
        <a
          href={content.secondaryCtaHref}
          className="inline-flex px-8 py-3.5 border-2 border-slate-200 text-slate-700 rounded-xl font-semibold hover:border-slate-300 hover:bg-slate-50 transition-all text-base"
        >
          {content.secondaryCtaLabel}
        </a>
      </div>
    </AnimatedSection>
  );
}

// ─── Hero Visual (animated score ring + floating cards) ──────────────────

function HeroVisual({ score, metrics, logoSrc }: { score: number; metrics: HeroVisualMetric[]; logoSrc: string }) {
  return (
    <AnimatedSection direction="right" delay={200} className="relative flex items-center justify-center">
      <div className="relative w-full max-w-md mx-auto aspect-square">
        {/* Ambient glow */}
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-200/40 to-violet-200/40 rounded-full blur-3xl scale-110" />

        {/* Brand mark — motion + glow (replaces faint static hero icon) */}
        <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 lg:left-auto lg:right-4 lg:translate-x-0 lg:top-6 z-0 flex justify-center">
          <img
            src={logoSrc}
            alt=""
            className="h-24 w-24 sm:h-28 sm:w-28 rounded-3xl border-2 border-white/90 shadow-2xl ring-4 ring-indigo-200/50 animate-brand-hero-mark object-contain"
          />
        </div>

        {/* Score ring */}
        <div className="relative z-10 flex items-center justify-center h-full">
          <PulseScoreRing score={score} size={200} strokeWidth={10} />
        </div>

        {/* Floating metric cards */}
        {metrics.map((metric) => (
          <FloatingCard key={`${metric.label}-${metric.value}`} position={metric.position} delay={metric.delay} color={metric.color}>
            <span className="text-xs font-semibold">{metric.label}</span>
            <span className="text-lg font-bold">{metric.value}</span>
          </FloatingCard>
        ))}

        {/* Pulse EKG line */}
        <svg className="absolute bottom-0 left-0 w-full h-16 opacity-15" viewBox="0 0 400 60" preserveAspectRatio="none">
          <path
            d="M0,30 L80,30 L100,10 L120,50 L140,20 L160,30 L400,30"
            fill="none"
            stroke="#4f46e5"
            strokeWidth="2.5"
            className="animate-pulse-line"
          />
        </svg>
      </div>
    </AnimatedSection>
  );
}

function FloatingCard({
  position,
  delay,
  color,
  children,
}: {
  position: string;
  delay: string;
  color: string;
  children: React.ReactNode;
}) {
  const c = colorMap[color] ?? colorMap.indigo;
  return (
    <div
      className={`absolute ${position} ${c.bg} ${c.text} backdrop-blur-sm rounded-xl px-4 py-2.5 shadow-lg border ${c.border} flex flex-col items-center animate-float`}
      style={{ animationDelay: delay }}
    >
      {children}
    </div>
  );
}

// ─── Stats Row ───────────────────────────────────────────────────────────

function StatsRow({ stats }: { stats: { value: number; suffix: string; label: string }[] }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
      {stats.map((s, i) => (
        <AnimatedSection key={s.label} delay={i * 100} className="text-center">
          <div className="text-3xl md:text-4xl font-bold text-slate-900">
            <AnimatedCounter target={s.value} suffix={s.suffix} />
          </div>
          <p className="text-sm text-slate-500 mt-1">{s.label}</p>
        </AnimatedSection>
      ))}
    </div>
  );
}

// ─── Section Header ──────────────────────────────────────────────────────

function SectionHeader({
  badge,
  badgeColor,
  title,
  subtitle,
}: {
  badge: string;
  badgeColor: string;
  title: string;
  subtitle: string;
}) {
  const c = colorMap[badgeColor] ?? colorMap.indigo;
  return (
    <AnimatedSection className="text-center mb-14">
      <div className={`inline-flex items-center gap-2 px-3 py-1.5 ${c.badge} text-xs font-semibold rounded-full mb-4 border`}>
        {badge}
      </div>
      <h2 className="type-h2-enterprise font-bold text-slate-900 mb-3 text-balance">
        {title}
      </h2>
      <p className="text-slate-500 max-w-xl mx-auto text-lg">
        {subtitle}
      </p>
    </AnimatedSection>
  );
}

// ─── Pulse Steps ─────────────────────────────────────────────────────────

function PulseSteps({ steps }: { steps: { step: string; title: string; desc: string }[] }) {
  return (
    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
      {steps.map((s, i) => (
        <AnimatedSection key={s.step} delay={i * 80}>
          <div className="relative bg-gradient-to-br from-slate-50 to-white rounded-2xl p-7 border border-slate-200/80 hover:shadow-lg hover:-translate-y-0.5 transition-all group h-full">
            <span className="text-5xl font-black text-slate-200 absolute top-4 end-5 group-hover:text-indigo-200 transition-colors select-none">
              {s.step}
            </span>
            <h3 className="font-semibold text-slate-900 mb-2 text-lg relative">{s.title}</h3>
            <p className="text-slate-600 text-sm leading-relaxed relative">{s.desc}</p>
          </div>
        </AnimatedSection>
      ))}
    </div>
  );
}

// ─── Feature Grid ────────────────────────────────────────────────────────

function FeatureGrid({
  features,
}: {
  features: { title: string; desc: string; color: string; iconPath: string }[];
}) {
  return (
    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
      {features.map((f, i) => {
        const c = colorMap[f.color] ?? colorMap.indigo;
        return (
          <AnimatedSection key={f.title} delay={i * 80}>
            <div className="bg-gradient-to-br from-slate-50 to-white rounded-2xl p-7 border border-slate-200/80 hover:shadow-lg hover:-translate-y-0.5 transition-all h-full">
              <div className={`w-12 h-12 rounded-xl ${c.bg} ${c.text} flex items-center justify-center mb-5`}>
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d={f.iconPath} />
                </svg>
              </div>
              <h3 className="font-semibold text-slate-900 mb-2 text-lg">{f.title}</h3>
              <p className="text-slate-600 text-sm leading-relaxed">{f.desc}</p>
            </div>
          </AnimatedSection>
        );
      })}
    </div>
  );
}

// ─── Plans Preview ───────────────────────────────────────────────────────

interface PlanPreview {
  plan: string;
  displayName: string;
  priceMonthlyCents: number | null;
  maxClients: number | null;
  maxContentPerMonth: number | null;
  adManagement: boolean;
  trendIntelligence: boolean;
  apiAccess: boolean;
  whiteLabel: boolean;
}

function PlansPreview() {
  const [plans, setPlans] = useState<PlanPreview[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch("/api/plans")
      .then((r) => (r.ok ? r.json() : []))
      .then((data: PlanPreview[]) => setPlans(Array.isArray(data) ? data : []))
      .catch(() => setPlans([]))
      .finally(() => setLoaded(true));
  }, []);

  if (!loaded || plans.length === 0) return null;

  return (
    <AnimatedSection className="space-y-8">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {plans.map((p) => {
          const price = p.priceMonthlyCents;
          return (
            <div key={p.plan} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-lg transition-all text-center">
              <h3 className="text-base font-semibold text-slate-900 mb-1">{p.displayName}</h3>
              <div className="mb-3">
                {price != null && price > 0 ? (
                  <span className="text-2xl font-bold text-slate-900">
                    ${(price / 100).toFixed(0)}
                    <span className="text-sm font-normal text-slate-500">/mo</span>
                  </span>
                ) : price === 0 || p.plan === "free" ? (
                  <span className="text-2xl font-bold text-emerald-600">Free</span>
                ) : (
                  <span className="text-lg font-bold text-slate-900">Custom</span>
                )}
              </div>
              <ul className="text-xs text-slate-600 space-y-1.5 text-left">
                {p.maxClients != null && (
                  <li className="flex items-center gap-1.5">
                    <svg className="w-3.5 h-3.5 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                    {p.maxClients === 0 ? "Unlimited" : p.maxClients} brands
                  </li>
                )}
                {p.maxContentPerMonth != null && (
                  <li className="flex items-center gap-1.5">
                    <svg className="w-3.5 h-3.5 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                    {p.maxContentPerMonth} content/mo
                  </li>
                )}
                {p.adManagement && (
                  <li className="flex items-center gap-1.5">
                    <svg className="w-3.5 h-3.5 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                    Ad management
                  </li>
                )}
                {p.trendIntelligence && (
                  <li className="flex items-center gap-1.5">
                    <svg className="w-3.5 h-3.5 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                    Trend intelligence
                  </li>
                )}
                {p.whiteLabel && (
                  <li className="flex items-center gap-1.5">
                    <svg className="w-3.5 h-3.5 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                    White-label
                  </li>
                )}
              </ul>
            </div>
          );
        })}
      </div>
      <div className="text-center">
        <Link
          href="/pricing"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-medium shadow-lg shadow-indigo-300/30 hover:opacity-95 transition-all"
        >
          View all plans &amp; pricing
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" /></svg>
        </Link>
      </div>
    </AnimatedSection>
  );
}

// ─── CTA Section ─────────────────────────────────────────────────────────

function CtaSection({ brandName }: { brandName: string }) {
  return (
    <>
      <AnimatedSection className="text-center mb-12">
        <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-3 text-balance">
          Ready to see your digital pulse?
        </h2>
        <p className="text-slate-500 text-lg">
          Whether you manage your own brand or many — {brandName} adapts to you.
        </p>
      </AnimatedSection>
      <div className="grid md:grid-cols-2 gap-6">
        <AnimatedSection delay={0} direction="left">
          <div className="rounded-2xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 to-white p-8 text-center hover:border-indigo-300 hover:shadow-lg transition-all h-full">
            <div className="w-14 h-14 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-5">
              <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <h3 className="font-semibold text-slate-900 text-lg mb-2">I want to check my digital pulse</h3>
            <p className="text-slate-600 text-sm mb-6">
              Get your Presence Score and see where you stand digitally.
            </p>
            <Link
              href="/auth/signup"
              className="inline-flex px-6 py-3 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 transition-all"
            >
              Get started free
            </Link>
          </div>
        </AnimatedSection>
        <AnimatedSection delay={100} direction="right">
          <div className="rounded-2xl border-2 border-violet-200 bg-gradient-to-br from-violet-50 to-white p-8 text-center hover:border-violet-300 hover:shadow-lg transition-all h-full">
            <div className="w-14 h-14 rounded-full bg-violet-100 text-violet-600 flex items-center justify-center mx-auto mb-5">
              <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
            <h3 className="font-semibold text-slate-900 text-lg mb-2">I manage multiple brands</h3>
            <p className="text-slate-600 text-sm mb-6">
              Manage all your brands from one platform with full isolation.
            </p>
            <Link
              href="/auth/login"
              className="inline-flex px-6 py-3 bg-violet-600 text-white rounded-xl font-medium hover:bg-violet-700 shadow-lg shadow-violet-500/25 transition-all"
            >
              Partner sign in
            </Link>
          </div>
        </AnimatedSection>
      </div>
    </>
  );
}

// ─── Footer Nav ──────────────────────────────────────────────────────────

function FooterNav({ brandName }: { brandName: string }) {
  return (
    <div className="flex items-center gap-6 text-sm text-slate-400">
      <Link href="/pricing" className="hover:text-slate-600 transition-colors">Plans &amp; Pricing</Link>
      <Link href="/portal/login" className="hover:text-slate-600 transition-colors">Brand Portal</Link>
      <Link href="/auth/admin-login" className="hover:text-slate-600 transition-colors">Admin</Link>
      <span>&copy; {new Date().getFullYear()} {brandName}</span>
    </div>
  );
}

// ─── Named exports for RSC interop ───────────────────────────────────────

export {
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
};
