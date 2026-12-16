"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SabujiLogo } from "@/components/ui/SabujiLogo";
import { MarketingThemeToggle } from "@/components/ui/MarketingThemeToggle";
import { useLocale } from "@/components/providers/LocaleProvider";
import type { MarketingCopyKey } from "@/lib/marketing-translations";
import { BUSINESS_LOGIN_URL } from "@/lib/business-product";

const NAV_LINKS: { labelKey: MarketingCopyKey; href: string }[] = [
  { labelKey: "navHowItWorks", href: "/#pulse" },
  { labelKey: "navFeatures", href: "/#features" },
  { labelKey: "navPricing", href: "/pricing" },
  { labelKey: "navBusiness", href: "/business" },
  { labelKey: "navPulse", href: "/pulse-scan" },
];

/** The two products sign in on different domains. */
const SIGN_IN_LINKS: { labelKey: MarketingCopyKey; href: string; hint: string }[] = [
  { labelKey: "signInAgency", href: "/auth/login", hint: "sabujipro.com" },
  { labelKey: "signInBusiness", href: BUSINESS_LOGIN_URL, hint: "app.sabujipro.com" },
];

export function SiteNav() {
  const { t } = useLocale();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeHash, setActiveHash] = useState("");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });

    const sectionIds = NAV_LINKS.filter((l) => l.href.startsWith("/#")).map((l) => l.href.replace("/#", ""));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveHash(entry.target.id);
          }
        }
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    for (const id of sectionIds) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => {
      window.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, []);

  return (
    <nav
      className={[
        "fixed top-0 left-0 right-0 z-[999]",
        "flex items-center justify-between",
        "px-5 md:px-12 h-[68px]",
        "transition-all duration-300",
        scrolled
          ? "bg-[var(--background)]/88 backdrop-blur-[20px] border-b border-[var(--border)]"
          : "border-b border-transparent bg-gradient-to-b from-white/[0.06] to-transparent dark:from-transparent",
      ].join(" ")}
    >
      <Link href="/" className="flex items-center gap-2.5 no-underline">
        <SabujiLogo size={34} id="nav" />
        <span
          className="font-bold text-[22px] tracking-[-0.5px] text-[var(--foreground)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Sabuji
        </span>
      </Link>

      <div className="hidden lg:flex items-center gap-5 xl:gap-8 whitespace-nowrap">
        {NAV_LINKS.map(({ labelKey, href }) => {
          const label = t(labelKey);
          const hash = href.replace("/#", "");
          const active = activeHash === hash;
          const isPulse = href === "/pulse-scan";
          return (
            <a
              key={href}
              href={href}
              className={[
                "font-brand text-[15px] font-normal no-underline transition-colors duration-200",
                "relative",
                active
                  ? "text-[var(--foreground)] after:absolute after:bottom-[-4px] after:left-0 after:right-0 after:h-[2px] after:rounded-[1px] after:bg-[var(--primary)]"
                  : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]",
              ].join(" ")}
            >
              <span className="inline-flex items-center gap-2">
                {label}
                {isPulse ? (
                  <span
                    className="hidden sm:inline-flex h-2 w-2 rounded-full bg-[var(--primary)] opacity-90 animate-pulse shadow-[0_0_10px_rgba(108,71,255,0.7)]"
                    aria-hidden
                  />
                ) : null}
              </span>
            </a>
          );
        })}
      </div>

      <div className="flex items-center gap-3">
        <MarketingThemeToggle />
        <details className="relative hidden lg:block group">
          <summary className="font-brand list-none cursor-pointer whitespace-nowrap px-[18px] py-2 rounded-lg border border-[var(--border)] bg-transparent text-[var(--muted-foreground)] text-[13px] font-medium transition-all duration-200 hover:border-[var(--border-focus)] hover:text-[var(--foreground)] [&::-webkit-details-marker]:hidden">
            {t("signIn")} <span aria-hidden className="ml-1 inline-block transition-transform group-open:rotate-180">▾</span>
          </summary>
          <div className="absolute right-0 mt-2 w-60 rounded-xl border border-[var(--border)] bg-[var(--background)] p-1.5 shadow-lg">
            {SIGN_IN_LINKS.map(({ labelKey, href, hint }) => (
              <a
                key={href}
                href={href}
                className="font-brand block rounded-lg px-3 py-2.5 no-underline hover:bg-[var(--background-secondary)]"
              >
                <span className="block text-[13px] font-semibold text-[var(--foreground)]">{t(labelKey)}</span>
                <span className="block text-[12px] text-[var(--subtle-foreground)]">{hint}</span>
              </a>
            ))}
          </div>
        </details>
        <Link
          href="/auth/signup"
          className="font-brand hidden lg:inline-block whitespace-nowrap relative overflow-hidden px-[22px] py-[9px] rounded-lg bg-[var(--primary)] text-white text-[13px] font-semibold no-underline transition-all duration-200 shadow-[0_0_20px_rgba(108,71,255,0.35)] hover:translate-y-[-1px] hover:shadow-[0_0_30px_rgba(108,71,255,0.55)]"
        >
          {t("startFreeArrow")}
        </Link>
        <button
          type="button"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
        >
          {mobileOpen ? (
            <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden absolute top-full left-0 right-0 bg-[var(--background)]/95 backdrop-blur-xl border-b border-[var(--border)] shadow-lg z-40">
          <div className="px-5 py-4 flex flex-col gap-1">
            {NAV_LINKS.map(({ labelKey, href }) => (
              <a
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className="font-brand text-[15px] text-[var(--muted-foreground)] py-2.5 no-underline hover:text-[var(--foreground)] transition-colors flex items-center justify-between gap-2"
              >
                {t(labelKey)}
                {href === "/pulse-scan" ? (
                  <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-[var(--primary)]/15 text-[var(--primary)]">
                    {t("freeBadge")}
                  </span>
                ) : null}
              </a>
            ))}
            <hr className="border-[var(--border)] my-2" />
            <div className="flex flex-col gap-2 py-1">
              {SIGN_IN_LINKS.map(({ labelKey, href }) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMobileOpen(false)}
                  className="font-brand text-center py-2.5 text-[13px] font-medium text-[var(--muted-foreground)] rounded-lg border border-[var(--border)] no-underline"
                >
                  {t(labelKey)}
                </a>
              ))}
              <Link
                href="/auth/signup"
                onClick={() => setMobileOpen(false)}
                className="font-brand flex-1 text-center py-2.5 text-[13px] font-semibold text-white bg-[var(--primary)] rounded-lg no-underline shadow-[0_0_20px_rgba(108,71,255,0.35)]"
              >
                {t("startFree")}
              </Link>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
