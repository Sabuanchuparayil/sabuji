"use client";

import { Fragment, useEffect, useRef, useState, useId } from "react";
import Link from "next/link";
import { SabujiLogo } from "@/components/ui/SabujiLogo";
import type { MarketingHomepageCms, MarketingPlanCms } from "@/lib/cms/marketing.types";

function SabujiInline({ id }: { id: string }) {
  return (
    <span className="inline-flex items-center align-middle relative top-[-1px] mr-1">
      <SabujiLogo size={18} id={id} withHalo={false} />
    </span>
  );
}

function useFadeUp() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add("visible");
          obs.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -40px 0px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return ref;
}

/* ─── Score Dial ───────────────────────────────────────────── */
function ScoreDial({ score }: { score: number }) {
  const [displayed, setDisplayed] = useState(0);
  const gradId = useId();

  useEffect(() => {
    const duration = 2000;
    const start = performance.now();
    const animate = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayed(Math.round(eased * score));
      if (progress < 1) requestAnimationFrame(animate);
    };
    const id = setTimeout(() => requestAnimationFrame(animate), 800);
    return () => clearTimeout(id);
  }, [score]);

  const circumference = 376;
  const offset = circumference - (displayed / 100) * circumference;

  return (
    <div style={{ position: "relative", width: 150, height: 150 }}>
      <svg
        width={150}
        height={150}
        viewBox="0 0 150 150"
        style={{ transform: "rotate(-90deg)" }}
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#6c47ff" />
            <stop offset="100%" stopColor="#00e5a0" />
          </linearGradient>
        </defs>
        <circle
          fill="none"
          stroke="rgba(255,255,255,0.05)"
          strokeWidth={8}
          strokeLinecap="round"
          cx={75}
          cy={75}
          r={60}
        />
        <circle
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={8}
          strokeLinecap="round"
          cx={75}
          cy={75}
          r={60}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.1s linear" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          style={{
            fontFamily: "var(--font-display)",
            fontSize: 46,
            fontWeight: 800,
            color: "var(--foreground)",
            letterSpacing: "-2px",
            lineHeight: 1,
          }}
        >
          {displayed}
        </span>
        <span
          style={{
            fontSize: 10,
            color: "var(--subtle-foreground)",
            letterSpacing: "0.04em",
          }}
        >
          PRESENCE SCORE
        </span>
      </div>
    </div>
  );
}

/* ─── Counter animation ────────────────────────────────────── */
function AnimatedStat({
  target,
  suffix,
  label,
}: {
  target: number;
  suffix: string;
  label: string;
}) {
  const [val, setVal] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          let cur = 0;
          const step = target / 50;
          const tm = setInterval(() => {
            cur = Math.min(cur + step, target);
            setVal(Math.round(cur));
            if (cur >= target) clearInterval(tm);
          }, 30);
          obs.disconnect();
        }
      },
      { threshold: 0.5 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [target]);

  return (
    <div ref={ref} className="flex flex-col items-center gap-1 flex-1">
      <div
        style={{
          fontFamily: "var(--font-display)",
          fontSize: 30,
          fontWeight: 800,
          letterSpacing: "-1px",
          color: "var(--foreground)",
        }}
      >
        {val}
        <span style={{ color: "var(--primary)" }}>{suffix}</span>
      </div>
      <div
        style={{
          fontFamily: "var(--font-display)",
          fontSize: 13,
          fontWeight: 400,
          color: "var(--subtle-foreground)",
        }}
      >
        {label}
      </div>
    </div>
  );
}

/* ─── Section eyebrow ──────────────────────────────────────── */
function SectionEyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="inline-flex items-center gap-2 mb-[18px]"
      style={{
        fontFamily: "var(--font-display)",
        fontSize: 12,
        fontWeight: 700,
        color: "var(--primary)",
        letterSpacing: "0.12em",
        textTransform: "uppercase",
      }}
    >
      <span
        style={{
          width: 20,
          height: 1,
          background: "var(--primary)",
          display: "inline-block",
        }}
      />
      {children}
    </div>
  );
}

/* ─── Pricing Card ─────────────────────────────────────────── */
function PricingCard({ plan, annual }: { plan: MarketingPlanCms; annual: boolean }) {
  const isFree = plan.isFree === true;
  const price = isFree ? null : annual ? (plan as { a: number }).a : (plan as { m: number }).m;
  const billing = isFree
    ? "Forever free · no card required"
    : annual
    ? "Billed annually · save 20%"
    : "Billed monthly · cancel anytime";

  return (
    <div
      style={{
        background: "var(--background-card)",
        border: `1px solid ${plan.featured ? "var(--primary)" : "var(--border)"}`,
        borderRadius: 22,
        padding: 26,
        position: "relative",
        overflow: "hidden",
        boxShadow: plan.featured
          ? "0 0 40px rgba(108,71,255,0.15)"
          : undefined,
        transition: "all .25s",
      }}
    >
      {plan.featured && (
        <div
          style={{
            position: "absolute",
            top: 16,
            right: -30,
            padding: "4px 40px",
            background: "var(--primary)",
            color: "#fff",
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            transform: "rotate(45deg)",
            width: 120,
            textAlign: "center",
          }}
        >
          Most popular
        </div>
      )}

      <div
        style={{
          fontSize: 11,
          fontWeight: 700,
          color: "var(--subtle-foreground)",
          letterSpacing: "0.1em",
          textTransform: "uppercase",
          marginBottom: 7,
        }}
      >
        {plan.tier}
      </div>

      {isFree ? (
        <div
          style={{
            fontFamily: "var(--font-display)",
            fontSize: 30,
            fontWeight: 700,
            color: "var(--primary-alt)",
            lineHeight: 1,
            marginBottom: 5,
          }}
        >
          Free
        </div>
      ) : (
        <div
          style={{
            fontFamily: "var(--font-display)",
            fontSize: 36,
            fontWeight: 700,
            color: "var(--foreground)",
            letterSpacing: "-1.5px",
            lineHeight: 1,
            marginBottom: 5,
          }}
        >
          <sup style={{ fontSize: 17, fontWeight: 600 }}>$</sup>
          {price}
          <sub
            style={{
              fontSize: 13,
              fontWeight: 400,
              color: "var(--subtle-foreground)",
            }}
          >
            /mo
          </sub>
        </div>
      )}

      <div
        style={{
          fontSize: 12,
          color: "var(--subtle-foreground)",
          marginBottom: 18,
          lineHeight: 1.5,
        }}
      >
        {plan.desc}
      </div>
      <div
        style={{
          fontSize: 11,
          color: "var(--subtle-foreground)",
          fontFamily: "var(--font-mono)",
          marginBottom: 18,
        }}
      >
        {billing}
      </div>

      <div
        style={{
          height: 1,
          background: "var(--border)",
          marginBottom: 16,
        }}
      />

      <div className="flex flex-col gap-2 mb-[22px]">
        {plan.f.map((feat) => (
          <div
            key={feat.t}
            className="flex items-center gap-2.5"
            style={{
              fontSize: 12,
              color: feat.y
                ? "var(--muted-foreground)"
                : "var(--subtle-foreground)",
            }}
          >
            <div
              className="w-[15px] h-[15px] rounded-full flex items-center justify-center shrink-0"
              style={{
                background: feat.y
                  ? "rgba(0,229,160,0.15)"
                  : "rgba(255,255,255,0.04)",
                fontSize: 9,
                color: feat.y
                  ? "var(--primary-alt)"
                  : "var(--subtle-foreground)",
              }}
            >
              {feat.y ? "✓" : "✕"}
            </div>
            {feat.t}
          </div>
        ))}
      </div>

      <Link
        href="/auth/signup"
        className="block w-full py-[11px] rounded-lg text-[13px] font-semibold text-center no-underline transition-all duration-200"
        style={
          plan.featured
            ? {
                background: "var(--primary)",
                color: "#fff",
                boxShadow: "0 0 20px rgba(108,71,255,0.3)",
              }
            : isFree
            ? {
                background: "rgba(0,229,160,0.1)",
                color: "var(--primary-alt)",
                border: "1px solid rgba(0,229,160,0.25)",
              }
            : {
                background: "transparent",
                color: "var(--muted-foreground)",
                border: "1px solid var(--border)",
              }
        }
      >
        {plan.cta}
      </Link>
    </div>
  );
}

const iconColorMap: Record<string, { bg: string; color: string }> = {
  purple: { bg: "rgba(108,71,255,0.15)", color: "#a896ff" },
  green: { bg: "rgba(0,229,160,0.12)", color: "#00e5a0" },
  orange: { bg: "rgba(255,179,71,0.12)", color: "#ffb347" },
  red: { bg: "rgba(255,107,107,0.12)", color: "#ff6b6b" },
  blue: { bg: "rgba(64,154,255,0.12)", color: "#409aff" },
  pink: { bg: "rgba(255,105,180,0.12)", color: "#ff69b4" },
};

const tagStyleMap: Record<string, React.CSSProperties> = {
  live: { background: "rgba(0,229,160,0.12)", color: "var(--primary-alt)" },
  beta: { background: "rgba(108,71,255,0.15)", color: "#a896ff" },
  soon: { background: "rgba(255,255,255,0.05)", color: "var(--subtle-foreground)" },
};

/* ─── Page ─────────────────────────────────────────────────── */

export function MarketingHomePage({ content }: { content: MarketingHomepageCms }) {
  const [annual, setAnnual] = useState(true);
  const [activeStep, setActiveStep] = useState(0);
  const heroRef = useFadeUp();
  const si1 = useId();
  const si2 = useId();
  const si3 = useId();
  const pulseSteps = content.pulse.steps;

  useEffect(() => {
    const tm = setInterval(() => {
      setActiveStep((s) => (s + 1) % pulseSteps.length);
    }, 3000);
    return () => clearInterval(tm);
  }, [pulseSteps.length]);

  const progressBars = [
    { label: "Website crawl", target: 100 },
    { label: "Social audit", target: 85 },
    { label: "Competitor mapping", target: 72 },
    { label: "Intelligence synthesis", target: 95 },
  ];

  return (
    <>
      {/* ═══ 1. HERO ═══ */}
      <section
        id="hero"
        style={{
          minHeight: "100vh",
          paddingTop: 68,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          overflow: "hidden",
          position: "relative",
        }}
      >
        <div className="hero-canvas" aria-hidden />
        <div className="mkt-container" style={{ position: "relative", zIndex: 2 }}>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-[60px] items-center min-h-[calc(100vh-68px)] py-20">
            <div ref={heroRef} className="fade-up" style={{ maxWidth: 620 }}>
              <div className="inline-flex items-center gap-2 py-1.5 px-3.5 rounded-full mb-7" style={{ border: "1px solid rgba(108,71,255,0.4)", background: "rgba(108,71,255,0.1)", fontSize: 12, fontWeight: 500, color: "#a896ff", letterSpacing: "0.05em", textTransform: "uppercase" }}>
                <div className="w-1.5 h-1.5 rounded-full animate-mkt-pulse-dot" style={{ background: "#6c47ff", boxShadow: "0 0 8px #6c47ff" }} />
                {content.hero.badge}
              </div>

              <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(42px, 5vw, 64px)", fontWeight: 800, lineHeight: 1.05, letterSpacing: "-2px", color: "var(--foreground)", marginBottom: 24 }}>
                {content.hero.titleLine1}
                <br />
                <span className="gradient-text">{content.hero.titleGradient}</span>
                <br />
                {content.hero.titleLine2}
              </h1>

              <p style={{ fontFamily: "var(--font-display)", fontSize: 17, fontWeight: 400, color: "var(--muted-foreground)", lineHeight: 1.7, marginBottom: 40, maxWidth: 480 }}>
                <SabujiInline id={si1} />
                {content.hero.subtitle}
              </p>

              <div className="flex items-center gap-4 mb-12 flex-wrap">
                <Link href={content.hero.primaryCta.href} className="inline-flex items-center gap-2.5 py-3.5 px-7 rounded-[10px] text-[15px] font-semibold no-underline transition-all duration-200" style={{ background: "var(--primary)", color: "#fff", boxShadow: "0 0 40px rgba(108,71,255,0.4)" }}>
                  {content.hero.primaryCta.label}
                  <span className="w-5 h-5 rounded-full flex items-center justify-center text-xs" style={{ background: "rgba(255,255,255,0.2)" }}>→</span>
                </Link>
                <a href={content.hero.secondaryCta.href} className="inline-flex items-center gap-2 text-sm no-underline py-3.5" style={{ color: "var(--muted-foreground)" }}>
                  {content.hero.secondaryCta.label}
                </a>
              </div>

              <div className="flex items-center gap-5 text-xs flex-wrap" style={{ color: "var(--subtle-foreground)" }}>
                {content.hero.trustBullets.map((item, i) => (
                  <span key={item} className="flex items-center gap-1.5">
                    {i > 0 && <span className="w-px h-3.5 mx-1" style={{ background: "var(--border)" }} />}
                    <span className="w-[5px] h-[5px] rounded-full" style={{ background: "var(--primary-alt)" }} />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="hidden lg:flex justify-center items-center">
              <div className="animate-mkt-float-card">
                <div style={{ width: 320, background: "var(--background-card)", border: "1px solid var(--border)", borderRadius: 24, overflow: "hidden", boxShadow: "0 40px 80px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.05)" }}>
                  <div className="flex items-center justify-between px-[22px] pt-[18px]">
                    <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wide" style={{ color: "var(--subtle-foreground)" }}>
                      <div className="w-[7px] h-[7px] rounded-full animate-mkt-pulse-dot" style={{ background: "var(--primary-alt)", boxShadow: "0 0 10px var(--primary-alt)" }} />
                      {content.hero.heroCard.headerLabel}
                    </div>
                    <span className="text-[11px]" style={{ color: "var(--subtle-foreground)", fontFamily: "var(--font-mono)" }}>{content.hero.heroCard.updatedLabel}</span>
                  </div>
                  <div className="flex flex-col items-center px-[22px] py-5">
                    <ScoreDial score={content.hero.scoreDialScore} />
                    <p className="text-[11px] mt-2" style={{ color: "var(--subtle-foreground)" }}>{content.hero.heroCard.trendNote}</p>
                  </div>
                  <div className="grid grid-cols-3" style={{ gap: 1, background: "var(--border)", borderTop: "1px solid var(--border)" }}>
                    {content.hero.heroCard.metrics.map(({ val, label, isUp, isWarn }) => (
                      <div key={label} style={{ background: "var(--background-card)", padding: 12 }}>
                        <div style={{ fontFamily: "var(--font-mono)", fontSize: 14, fontWeight: 500, color: isUp ? "var(--primary-alt)" : isWarn ? "var(--warning)" : "var(--foreground)" }}>{val}</div>
                        <div style={{ fontSize: 10, color: "var(--subtle-foreground)", letterSpacing: "0.04em", textTransform: "uppercase" }}>{label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ 2. STATS ═══ */}
      <section id="stats" style={{ padding: "28px 0", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)", background: "var(--background-secondary)" }}>
        <div className="mkt-container">
          <div className="flex flex-wrap items-center justify-between gap-5">
            {content.stats.map((stat, i) => (
              <Fragment key={`${stat.label}-${i}`}>
                {i > 0 ? (
                  <div className="hidden md:block w-px h-10" style={{ background: "var(--border)" }} />
                ) : null}
                <AnimatedStat target={stat.value} suffix={stat.suffix} label={stat.label} />
              </Fragment>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ 3. PULSE (How it works) ═══ */}
      <section id="pulse" style={{ padding: "110px 0", background: "var(--background)" }}>
        <div className="mkt-container">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-20 items-center">
            <div>
              <SectionEyebrow>{content.pulse.eyebrow}</SectionEyebrow>
              <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(34px, 4vw, 54px)", fontWeight: 800, letterSpacing: "-1.5px", color: "var(--foreground)", lineHeight: 1.1, marginBottom: 14 }}>
                {content.pulse.headingLine1}<br />{content.pulse.headingLine2}
              </h2>
              <p style={{ fontFamily: "var(--font-display)", fontSize: 17, fontWeight: 400, color: "var(--muted-foreground)", lineHeight: 1.7, maxWidth: 540 }}>
                {content.pulse.description}
              </p>
              <div className="flex flex-col mt-9">
                {pulseSteps.map((s, i) => (
                  <div
                    key={s.num}
                    onClick={() => setActiveStep(i)}
                    className="flex gap-[18px] py-[18px] cursor-pointer transition-all duration-200"
                    style={{ borderBottom: i < pulseSteps.length - 1 ? "1px solid var(--border)" : "none" }}
                  >
                    <div className="w-[38px] h-[38px] rounded-[9px] flex items-center justify-center shrink-0 transition-all duration-300" style={{ background: activeStep === i ? "var(--primary)" : "var(--background-tertiary)", border: activeStep === i ? "none" : "1px solid var(--border)" }}>
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: 13, fontWeight: 500, color: activeStep === i ? "#fff" : "var(--subtle-foreground)" }}>{s.num}</span>
                    </div>
                    <div>
                      <div style={{ fontFamily: "var(--font-display)", fontSize: 16, fontWeight: activeStep === i ? 600 : 700, color: activeStep === i ? "var(--foreground)" : "var(--muted-foreground)", lineHeight: 1.4, transition: "color .2s" }}>{s.title}</div>
                      <div style={{ fontFamily: "var(--font-display)", fontSize: 14, fontWeight: 400, color: activeStep === i ? "var(--muted-foreground)" : "var(--subtle-foreground)", lineHeight: 1.65, marginTop: 6, transition: "color .2s" }}>{s.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ background: "var(--background-secondary)", border: "1px solid var(--border)", borderRadius: 22, overflow: "hidden", boxShadow: "0 40px 80px rgba(0,0,0,0.5)" }}>
              <div className="flex items-center gap-2 px-[18px] py-[13px]" style={{ borderBottom: "1px solid var(--border)", background: "var(--background-tertiary)" }}>
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#ff5f57" }} />
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#febc2e" }} />
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#28c840" }} />
                <span className="ml-2 text-xs tracking-wide" style={{ fontFamily: "var(--font-mono)", color: "var(--subtle-foreground)" }}>sabuji — pulse engine v2.0</span>
              </div>
              <div className="p-[22px] text-[13px] leading-8" style={{ fontFamily: "var(--font-mono)" }}>
                <div className="flex gap-2.5"><span style={{ color: "var(--primary)" }}>$</span><span> sabuji pulse --url yourbrand.com</span></div>
                <div style={{ color: "var(--subtle-foreground)" }}>  → Initialising deep scan...</div>
                {progressBars.map((bar, i) => (
                  <ProgressBar key={bar.label} label={bar.label} target={bar.target} delay={200 + i * 400} />
                ))}
                <div className="mt-2" style={{ color: "var(--primary-alt)" }}>  ✓ Presence Score: 74 / 100</div>
                <div style={{ color: "var(--primary-alt)" }}>  ✓ 6 opportunities identified</div>
                <div style={{ color: "var(--warning)" }}>  ⚠ 3 competitors outperforming on LinkedIn</div>
                <div className="mt-2 flex gap-2.5">
                  <span style={{ color: "var(--primary)" }}>$</span>
                  <span style={{ color: "var(--primary)", animation: "blink .8s step-end infinite" }}> _</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        <style>{`@keyframes blink{0%,100%{opacity:1}50%{opacity:0}}`}</style>
      </section>

      {/* ═══ 4. FEATURES ═══ */}
      <section id="features" style={{ padding: "110px 0", background: "var(--background-secondary)" }}>
        <div className="mkt-container">
          <div className="flex flex-col md:flex-row items-start md:items-end justify-between mb-[52px]">
            <div>
              <SectionEyebrow>{content.features.eyebrow}</SectionEyebrow>
              <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(34px, 4vw, 54px)", fontWeight: 800, letterSpacing: "-1.5px", color: "var(--foreground)", lineHeight: 1.1 }}>{content.features.heading}</h2>
            </div>
            <Link href={content.features.ctaHref} className="mt-4 md:mt-0 py-2 px-[18px] rounded-lg no-underline text-[13px] font-medium transition-all duration-200" style={{ border: "1px solid var(--border)", color: "var(--muted-foreground)" }}>{content.features.ctaLabel}</Link>
          </div>
          <div className="features-grid">
            {content.features.cards.map((f) => {
              const ic = iconColorMap[f.color] ?? iconColorMap.purple;
              const ts = tagStyleMap[f.tagClass] ?? tagStyleMap.live;
              return (
                <div key={f.title} className={`feature-card${f.span2 ? " span-2" : ""}`}>
                  <div className="w-[42px] h-[42px] rounded-[11px] flex items-center justify-center text-[19px] mb-[18px]" style={{ background: ic.bg, color: ic.color }}>{f.icon}</div>
                  <div style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 700, color: "var(--foreground)", marginBottom: 8, letterSpacing: "-0.3px" }}>{f.title}</div>
                  <div style={{ fontFamily: "var(--font-display)", fontSize: 14, fontWeight: 400, color: "var(--muted-foreground)", lineHeight: 1.65 }}>{f.desc}</div>
                  <span className="inline-block mt-3.5 py-[3px] px-2.5 rounded-full text-[11px] font-semibold tracking-wide uppercase" style={ts}>{f.tag}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══ 5. INTELLIGENCE ═══ */}
      <section id="intelligence" style={{ padding: "110px 0", background: "var(--background)" }}>
        <div className="mkt-container">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-20 items-center">
            <div>
              <SectionEyebrow>{content.intelligence.eyebrow}</SectionEyebrow>
              <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(34px, 4vw, 54px)", fontWeight: 800, letterSpacing: "-1.5px", color: "var(--foreground)", lineHeight: 1.1, marginBottom: 14 }}>
                {content.intelligence.headingLine1}<br />{content.intelligence.headingLine2}
              </h2>
              <p style={{ fontFamily: "var(--font-display)", fontSize: 17, fontWeight: 400, color: "var(--muted-foreground)", lineHeight: 1.7, maxWidth: 540 }}>
                {content.intelligence.description}
              </p>
              <div className="flex flex-col gap-2.5 mt-8">
                {content.intelligence.cards.map((item) => (
                  <div key={item.title} className="flex items-start gap-3.5 py-[18px] px-[22px] rounded-2xl transition-all duration-200 hover:translate-x-1" style={{ background: "var(--background-card)", border: "1px solid var(--border)" }}>
                    <div className="w-[38px] h-[38px] rounded-[9px] flex items-center justify-center text-[17px] shrink-0" style={{ background: item.bg }}>{item.icon}</div>
                    <div>
                      <div className="text-[15px] font-medium mb-[3px]" style={{ color: "var(--foreground)" }}>{item.title}</div>
                      <div className="text-[13px] leading-[1.5]" style={{ fontFamily: "var(--font-display)", color: "var(--muted-foreground)" }}>{item.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ background: "var(--background-card)", border: "1px solid var(--border)", borderRadius: 22, padding: 26, boxShadow: "0 40px 80px rgba(0,0,0,0.5)" }}>
              <div className="flex items-center justify-between mb-[22px]">
                <div>
                  <div className="text-[13px] font-medium" style={{ color: "var(--foreground)" }}>{content.intelligence.chartTitle}</div>
                  <div className="text-[11px]" style={{ color: "var(--subtle-foreground)" }}>{content.intelligence.chartSubtitle}</div>
                </div>
              </div>
              <div className="flex flex-col gap-3">
                {content.marketData.map((m) => (
                  <div key={m.name} className="grid items-center gap-2.5" style={{ gridTemplateColumns: "90px 1fr 50px" }}>
                    <div className="text-xs flex items-center gap-1.5" style={{ color: "var(--muted-foreground)" }}>
                      <span className="text-sm">{m.flag}</span>{m.name}
                    </div>
                    <div className="h-[5px] rounded-[3px] overflow-hidden" style={{ background: "rgba(255,255,255,0.04)" }}>
                      <div className="h-full rounded-[3px]" style={{ width: `${m.social}%`, background: "linear-gradient(90deg, var(--primary), var(--primary-alt))", transition: "width 1.5s cubic-bezier(.16,1,.3,1)" }} />
                    </div>
                    <div className="text-right text-[11px] font-medium" style={{ fontFamily: "var(--font-mono)", color: "var(--primary-alt)" }}>{m.score}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ 6. PREVIEW (Dashboard) ═══ */}
      <section id="preview" style={{ padding: "110px 0", background: "var(--background-secondary)", overflow: "hidden" }}>
        <div className="mkt-container">
          <div className="text-center mb-14">
            <SectionEyebrow>{content.preview.eyebrow}</SectionEyebrow>
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(34px, 4vw, 54px)", fontWeight: 800, letterSpacing: "-1.5px", color: "var(--foreground)", lineHeight: 1.1, marginBottom: 14 }}>
              {content.preview.headingLine1}<br />{content.preview.headingLine2}
            </h2>
            <p style={{ fontSize: 17, color: "var(--muted-foreground)" }}>{content.preview.description}</p>
          </div>
          <div className="max-w-[960px] mx-auto">
            <div style={{ background: "var(--background-card)", border: "1px solid var(--border)", borderRadius: 22, overflow: "hidden", boxShadow: "0 60px 120px rgba(0,0,0,0.6)" }}>
              <div className="flex items-center gap-2 px-[18px] py-[11px]" style={{ background: "var(--background-tertiary)", borderBottom: "1px solid var(--border)" }}>
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#ff5f57" }} />
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#febc2e" }} />
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#28c840" }} />
                <div className="flex-1 text-center text-[11px]" style={{ fontFamily: "var(--font-mono)", color: "var(--subtle-foreground)" }}>app.sabuji.ai — Dashboard</div>
              </div>
              <div className="flex h-[360px]">
                <div className="hidden md:block w-[190px] shrink-0 py-3.5" style={{ borderRight: "1px solid var(--border)", background: "rgba(255,255,255,0.01)" }}>
                  <div className="flex items-center gap-2 px-3.5 pb-3.5 mb-2.5" style={{ borderBottom: "1px solid var(--border)" }}>
                    <div className="w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-extrabold text-white" style={{ background: "linear-gradient(135deg,#6c47ff,#00e5a0)" }}>Sj</div>
                    <span className="text-xs font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--foreground)" }}>
                      <SabujiInline id={si2} />Sabuji
                    </span>
                  </div>
                  {content.preview.sidebarItems.map((item, i) => (
                    <div key={item} className="flex items-center gap-[7px] py-[7px] px-3.5 mx-[5px] mb-px rounded-[5px] text-[11px] cursor-pointer transition-all duration-150" style={{ background: i === 0 ? "rgba(108,71,255,0.12)" : "transparent", color: i === 0 ? "#a896ff" : "var(--subtle-foreground)" }}>
                      <div className="w-[5px] h-[5px] rounded-full" style={{ background: "currentColor" }} />
                      {item}
                    </div>
                  ))}
                </div>
                <div className="flex-1 p-[18px] flex flex-col gap-3.5 overflow-hidden">
                  <div className="flex items-center justify-between">
                    <div className="text-[15px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--foreground)", letterSpacing: "-0.3px" }}>{content.preview.overviewTitle}</div>
                    <div className="py-[3px] px-2.5 rounded-full text-[10px] font-semibold uppercase tracking-wide" style={{ background: "rgba(0,229,160,0.12)", color: "var(--primary-alt)" }}>{content.preview.overviewBadge}</div>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {content.preview.kpis.map((m) => (
                      <div key={m.label} className="rounded-[9px] p-2.5" style={{ background: "var(--background-tertiary)", border: "1px solid var(--border)" }}>
                        <div style={{ fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 800, color: m.green ? "var(--primary-alt)" : "var(--foreground)", letterSpacing: "-0.5px", lineHeight: 1 }}>{m.val}</div>
                        <div className="mt-[3px] text-[9px] uppercase tracking-wide" style={{ color: "var(--subtle-foreground)" }}>{m.label}</div>
                      </div>
                    ))}
                  </div>
                  <div className="flex-1 rounded-[9px] p-3 flex flex-col gap-2" style={{ background: "var(--background-tertiary)", border: "1px solid var(--border)" }}>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-medium" style={{ color: "var(--muted-foreground)" }}>Performance trend — 12 weeks</span>
                      <span className="text-[10px]" style={{ fontFamily: "var(--font-mono)", color: "var(--subtle-foreground)" }}>2026 Q1</span>
                    </div>
                    <div className="flex items-end gap-[3px] flex-1">
                      {[30, 45, 38, 52, 48, 62, 58, 70, 65, 78, 72, 84].map((h, i) => (
                        <div key={i} className="flex-1 flex flex-col justify-end">
                          <div className="rounded-t-sm" style={{ height: `${h}%`, background: i > 9 ? "rgba(0,229,160,0.8)" : i > 6 ? "rgba(108,71,255,0.8)" : "rgba(108,71,255,0.25)" }} />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ 7. MARKETPLACE ═══ */}
      <section id="marketplace" style={{ padding: "110px 0", background: "var(--background)" }}>
        <div className="mkt-container">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-20 items-center">
            <div>
              <SectionEyebrow>{content.marketplace.eyebrow}</SectionEyebrow>
              <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(34px, 4vw, 54px)", fontWeight: 800, letterSpacing: "-1.5px", color: "var(--foreground)", lineHeight: 1.1, marginBottom: 14 }}>
                {content.marketplace.headingLine1}<br />{content.marketplace.headingLine2}
              </h2>
              <p style={{ fontFamily: "var(--font-display)", fontSize: 17, fontWeight: 400, color: "var(--muted-foreground)", lineHeight: 1.7, maxWidth: 540 }}>
                {content.marketplace.description}
              </p>
              <div className="grid grid-cols-4 gap-2.5 mt-7">
                {content.marketplaceLogos.map((m) => (
                  <div key={m.name} className="flex flex-col items-center gap-1.5 py-3.5 px-2.5 rounded-xl text-[10px] uppercase tracking-wide transition-all duration-200 cursor-pointer" style={{ background: "var(--background-card)", border: "1px solid var(--border)", color: "var(--subtle-foreground)" }}>
                    <span className="text-[19px]">{m.icon}</span>
                    <span style={{ fontFamily: "var(--font-display)", fontSize: 12, fontWeight: 700, color: "var(--muted-foreground)", textTransform: "none", letterSpacing: "-0.3px" }}>{m.name}</span>
                    <span>{m.region}</span>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ background: "var(--background-card)", border: "1px solid var(--border)", borderRadius: 22, overflow: "hidden", boxShadow: "0 40px 80px rgba(0,0,0,0.5)" }}>
              <div className="flex items-center justify-between px-[18px] py-3.5" style={{ borderBottom: "1px solid var(--border)", background: "var(--background-tertiary)" }}>
                <span className="text-xs font-medium" style={{ color: "var(--foreground)" }}>Active listing · Noon UAE</span>
                <span className="text-[10px] font-semibold uppercase tracking-wide py-[3px] px-2 rounded-full" style={{ background: "rgba(0,229,160,0.12)", color: "var(--primary-alt)" }}>Optimised</span>
              </div>
              <div className="p-[18px]">
                <div className="flex gap-3 mb-3.5 pb-3.5" style={{ borderBottom: "1px solid var(--border)" }}>
                  <div className="w-14 h-14 rounded-lg flex items-center justify-center text-[22px] shrink-0" style={{ background: "var(--background-tertiary)", border: "1px solid var(--border)" }}>🧴</div>
                  <div>
                    <div className="text-xs font-medium" style={{ color: "var(--foreground)" }}>Premium Argan Oil — 100ml Luxury Set</div>
                    <div className="text-xs" style={{ fontFamily: "var(--font-mono)", color: "var(--primary-alt)" }}>AED 189.00</div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { val: "2,341", lbl: "Views" },
                    { val: "4.8★", lbl: "Rating", green: true },
                    { val: "87%", lbl: "Conv rate" },
                  ].map((m) => (
                    <div key={m.lbl} className="flex flex-col gap-[2px]">
                      <div className="text-[13px] font-medium" style={{ fontFamily: "var(--font-mono)", color: m.green ? "var(--primary-alt)" : "var(--foreground)" }}>{m.val}</div>
                      <div className="text-[10px] uppercase tracking-wide" style={{ color: "var(--subtle-foreground)" }}>{m.lbl}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-3.5 pt-3.5" style={{ borderTop: "1px solid var(--border)" }}>
                  <div className="flex justify-between text-[11px] mb-[7px]" style={{ color: "var(--subtle-foreground)" }}>
                    <span>Listing optimisation score</span>
                    <span style={{ color: "var(--primary-alt)", fontFamily: "var(--font-mono)" }}>94 / 100</span>
                  </div>
                  <div className="h-1 rounded-[3px] overflow-hidden" style={{ background: "rgba(255,255,255,0.05)" }}>
                    <div className="h-full rounded-[3px]" style={{ width: "94%", background: "linear-gradient(90deg, var(--primary), var(--primary-alt))" }} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ 8. REGIONS ═══ */}
      <section id="regions" style={{ padding: "110px 0", background: "var(--background-secondary)" }}>
        <div className="mkt-container">
          <div className="text-center mb-[52px]">
            <SectionEyebrow>{content.regions.eyebrow}</SectionEyebrow>
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(34px, 4vw, 54px)", fontWeight: 800, letterSpacing: "-1.5px", color: "var(--foreground)", lineHeight: 1.1, marginBottom: 14 }}>{content.regions.heading}</h2>
            <p className="mx-auto max-w-[540px]" style={{ fontSize: 17, color: "var(--muted-foreground)" }}>{content.regions.description}</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            {content.regionData.map((r) => (
              <div key={r.name} className="rounded-[18px] p-[22px_18px] transition-all duration-200 relative overflow-hidden hover:-translate-y-1 hover:shadow-[0_20px_40px_rgba(0,0,0,0.4)]" style={{ background: "var(--background-card)", border: "1px solid var(--border)" }}>
                <div className="text-[30px] mb-2.5 leading-none">{r.flag}</div>
                <div style={{ fontFamily: "var(--font-display)", fontSize: 15, fontWeight: 700, color: "var(--foreground)", marginBottom: 3, letterSpacing: "-0.3px" }}>{r.name}</div>
                <div className="text-xs font-medium" style={{ color: "var(--primary-alt)", fontFamily: "var(--font-mono)" }}>{r.users}</div>
                <div className="flex flex-wrap gap-[3px] mt-2.5">
                  {r.platforms.map((p) => (
                    <span key={p} className="text-[9px] py-[2px] px-1.5 rounded-full uppercase tracking-wide" style={{ background: "rgba(255,255,255,0.05)", color: "var(--subtle-foreground)" }}>{p}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ 9. PROOF (Testimonials) ═══ */}
      <section id="proof" style={{ padding: "110px 0", background: "var(--background)" }}>
        <div className="mkt-container">
          <div className="text-center mb-[52px]">
            <SectionEyebrow>{content.proof.eyebrow}</SectionEyebrow>
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(34px, 4vw, 54px)", fontWeight: 800, letterSpacing: "-1.5px", color: "var(--foreground)", lineHeight: 1.1 }}>
              {content.proof.headingLine1}<br />{content.proof.headingLine2}
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-[18px]">
            {content.testimonials.map((t) => (
              <div key={t.name} className="rounded-[18px] p-[26px] transition-all duration-200" style={{ background: "var(--background-card)", border: "1px solid var(--border)" }}>
                <div className="text-4xl leading-none mb-3.5 opacity-60" style={{ color: "var(--primary)", fontFamily: "serif" }}>&ldquo;</div>
                <p className="text-[15px] leading-[1.7] mb-[18px]" style={{ fontFamily: "var(--font-display)", color: "var(--muted-foreground)" }}>{t.text}</p>
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full flex items-center justify-center text-[13px] font-bold text-white shrink-0" style={{ fontFamily: "var(--font-display)", background: t.grad }}>{t.init}</div>
                  <div>
                    <div className="text-sm font-medium" style={{ color: "var(--foreground)" }}>{t.name}</div>
                    <div className="text-xs" style={{ color: "var(--subtle-foreground)" }}>{t.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ 10. PRICING ═══ */}
      <section id="pricing" style={{ padding: "110px 0", background: "var(--background-secondary)" }}>
        <div className="mkt-container">
          <div className="text-center mb-12">
            <SectionEyebrow>{content.pricing.eyebrow}</SectionEyebrow>
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(30px, 4vw, 48px)", fontWeight: 700, letterSpacing: "-1.5px", color: "var(--foreground)", lineHeight: 1.1, marginBottom: 14 }}>{content.pricing.heading}</h2>
            <p style={{ fontSize: 17, color: "var(--muted-foreground)", marginBottom: 40 }}>{content.pricing.description}</p>
            <div className="flex items-center justify-center gap-3 mb-11">
              <span className="text-[13px]" style={{ color: "var(--muted-foreground)" }}>{content.pricing.monthlyLabel}</span>
              <button aria-label="Toggle billing period" onClick={() => setAnnual((a) => !a)} className="relative w-11 h-6 rounded-xl border-none cursor-pointer" style={{ background: "var(--primary)" }}>
                <span className="absolute w-[18px] h-[18px] rounded-full bg-white top-[3px] transition-transform duration-200" style={{ transform: annual ? "translateX(23px)" : "translateX(3px)" }} />
              </button>
              <span className="text-[13px]" style={{ color: "var(--muted-foreground)" }}>{content.pricing.annualLabel}</span>
              <span className="py-[2px] px-2 rounded-full text-[10px] font-bold uppercase tracking-wide" style={{ background: "rgba(0,229,160,0.12)", color: "var(--primary-alt)" }}>{content.pricing.saveBadge}</span>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 max-w-[1100px] mx-auto">
            {content.plans.map((plan) => (
              <PricingCard key={plan.tier} plan={plan} annual={annual} />
            ))}
          </div>
          <div className="max-w-[1100px] mx-auto mt-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-[22px_28px] rounded-[18px]" style={{ background: "var(--background-card)", border: "1px solid var(--border)" }}>
            <div>
              <div className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>{content.pricing.creditsFooterTitle}</div>
              <div className="text-xs" style={{ color: "var(--subtle-foreground)" }}>{content.pricing.creditsFooterSubtitle}</div>
            </div>
            <div className="flex gap-2.5 flex-wrap">
              {content.pricing.topUps.map(({ credits, price }) => (
                <div key={credits} className="flex items-center gap-2.5 py-2.5 px-[18px] rounded-xl cursor-pointer transition-all duration-200" style={{ background: "var(--background-tertiary)", border: "1px solid var(--border)" }}>
                  <span className="text-[15px] font-medium" style={{ fontFamily: "var(--font-mono)", color: "var(--foreground)" }}>{credits}</span>
                  <div className="w-px h-[18px]" style={{ background: "var(--border)" }} />
                  <span className="text-xs" style={{ color: "var(--subtle-foreground)" }}>{price}</span>
                  <span className="text-xs font-semibold" style={{ color: "var(--primary)" }}>Add →</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═══ 11. CTA ═══ */}
      <section id="cta" className="relative overflow-hidden" style={{ padding: "110px 0", background: "var(--background)" }}>
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] pointer-events-none" style={{ background: "radial-gradient(ellipse, rgba(108,71,255,0.15) 0%, transparent 70%)" }} aria-hidden />
        <div className="mkt-container relative z-10 text-center max-w-[680px] mx-auto">
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(34px, 5vw, 54px)", fontWeight: 800, letterSpacing: "-1.5px", color: "var(--foreground)", marginBottom: 14, lineHeight: 1.1 }}>
            {content.closingCta.headingLine1}<br />{content.closingCta.headingLine2}
          </h2>
          <p className="text-[17px] mb-9" style={{ color: "var(--muted-foreground)" }}>
            {content.closingCta.subtitleBeforeLogo}
            <SabujiInline id={si3} />
            {content.closingCta.subtitleAfterLogo}
          </p>
          <div className="flex items-center max-w-[520px] mx-auto mb-[22px] rounded-[11px] px-[5px_5px_5px_18px] transition-all duration-200" style={{ background: "var(--background-card)", border: "1px solid var(--border)" }}>
            <input type="text" placeholder={content.closingCta.inputPlaceholder} className="flex-1 bg-transparent border-none outline-none text-sm py-3 pl-3" style={{ color: "var(--foreground)", fontFamily: "var(--font-body)" }} />
            <Link href={content.closingCta.buttonHref} className="py-2.5 px-[18px] rounded-lg text-[13px] font-semibold no-underline whitespace-nowrap transition-all duration-200" style={{ background: "var(--primary)", color: "#fff", boxShadow: "0 0 20px rgba(108,71,255,0.3)" }}>
              {content.closingCta.buttonLabel}
            </Link>
          </div>
          <div className="flex items-center justify-center gap-[22px] text-xs flex-wrap" style={{ color: "var(--subtle-foreground)" }}>
            {content.closingCta.footItems.map((item) => (
              <span key={item} className="flex items-center gap-1.5">
                <span style={{ color: "var(--primary-alt)" }}>✓</span>
                {item}
              </span>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

/* ─── Progress Bar (animated on mount) ─────────────────────── */
function ProgressBar({ label, target, delay }: { label: string; target: number; delay: number }) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const tm = setTimeout(() => setWidth(target), delay);
    return () => clearTimeout(tm);
  }, [target, delay]);

  return (
    <div className="my-1">
      <div className="h-[2px] rounded-[1px] mx-0 ml-[18px] overflow-hidden" style={{ background: "var(--border)" }}>
        <div className="h-full rounded-[1px]" style={{ width: `${width}%`, background: "linear-gradient(90deg, var(--primary), var(--primary-alt))", transition: "width 1.5s cubic-bezier(.16,1,.3,1)" }} />
      </div>
      <div className="text-[11px] pl-[18px]" style={{ color: "var(--subtle-foreground)" }}>{label}</div>
    </div>
  );
}
