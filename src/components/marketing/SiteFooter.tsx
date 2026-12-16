"use client";

import Link from "next/link";
import { SabujiLogo } from "@/components/ui/SabujiLogo";
import { useLocale } from "@/components/providers/LocaleProvider";
import { LOCALE_NAMES, type SupportedLocale, SUPPORTED_LOCALES } from "@/lib/i18n";
import { supportMailtoHref } from "@/lib/support-mailto";
import {
  BUSINESS_LOGIN_URL,
  BUSINESS_PULSE_URL,
  businessSignupUrl,
} from "@/lib/business-product";

type FooterLink = { label: string; href: string };
type FooterColumn = { title: string; accent: string; links: FooterLink[] };

/** Same-site pages use client navigation; anchors, mailto and the business app are plain links. */
const isPlainLink = (href: string): boolean =>
  href.startsWith("/#") || href.startsWith("mailto:") || href.startsWith("http");

function FooterLinkItem({ label, href }: FooterLink) {
  const className =
    "mkt-footer-link font-brand inline-flex items-center gap-1.5 text-[14px] no-underline";
  if (isPlainLink(href)) {
    return (
      <a href={href} className={className}>
        {label}
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {label}
    </Link>
  );
}

export function SiteFooter() {
  const { locale, setLocale, t } = useLocale();

  const columns: FooterColumn[] = [
    {
      title: t("footerForAgencies"),
      accent: "var(--primary)",
      links: [
        { label: t("navFeatures"), href: "/#features" },
        { label: t("navHowItWorks"), href: "/#pulse" },
        { label: t("navPricing"), href: "/pricing" },
        { label: t("navPulse"), href: "/pulse-scan" },
        { label: t("startFree"), href: "/auth/signup" },
        { label: t("signInAgency"), href: "/auth/login" },
      ],
    },
    {
      title: t("footerForBusinesses"),
      accent: "var(--brand-sky)",
      links: [
        { label: "Sabuji Social OS", href: "/business" },
        { label: t("footerBusinessPricing"), href: "/business/pricing" },
        { label: t("navPulse"), href: BUSINESS_PULSE_URL },
        { label: t("footerStartTrial"), href: businessSignupUrl() },
        { label: t("signInBusiness"), href: BUSINESS_LOGIN_URL },
      ],
    },
    {
      title: t("company"),
      accent: "var(--primary-alt)",
      links: [
        { label: t("footerCompare"), href: "/compare" },
        { label: t("navRegions"), href: "/#regions" },
        { label: t("support"), href: supportMailtoHref() },
        { label: t("privacy"), href: "/privacy" },
        { label: t("terms"), href: "/terms" },
        { label: t("footerDataDeletion"), href: "/data-deletion" },
      ],
    },
  ];

  return (
    <footer className="mkt-footer relative overflow-hidden">
      <div aria-hidden className="mkt-footer-glow" />
      <div className="mkt-container relative">
        <div className="mkt-footer-cta mb-14 flex flex-col gap-5 rounded-2xl p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <p
              className="mb-1.5 text-[20px] font-bold leading-snug sm:text-[22px]"
              style={{ fontFamily: "var(--font-display)", color: "var(--foreground)" }}
            >
              {t("footerCtaTitle")}
            </p>
            <p className="text-[14px] leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
              {t("footerCtaBody")}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link
              href="/compare"
              className="font-brand inline-flex items-center rounded-xl px-5 py-2.5 text-[14px] font-semibold text-white no-underline shadow-md transition-transform hover:-translate-y-0.5"
              style={{ background: "linear-gradient(135deg, var(--primary), var(--brand-mid))" }}
            >
              {t("footerCtaButton")} →
            </Link>
            <Link
              href="/business"
              className="mkt-footer-ghost font-brand inline-flex items-center rounded-xl px-5 py-2.5 text-[14px] font-semibold no-underline"
            >
              {t("navBusiness")}
            </Link>
          </div>
        </div>

        <div className="mb-12 grid grid-cols-2 gap-x-8 gap-y-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="mb-3 flex items-center gap-2.5 no-underline">
              <SabujiLogo size={30} id="ft" withHalo={false} />
              <span
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: "21px",
                  fontWeight: 700,
                  color: "var(--foreground)",
                }}
              >
                Sabuji
              </span>
            </Link>
            <p
              className="mb-5 max-w-sm text-[14px] leading-relaxed"
              style={{ color: "var(--muted-foreground)" }}
            >
              {t("tagline")}
            </p>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Language">
              {SUPPORTED_LOCALES.map((code) => {
                const active = locale === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLocale(code as SupportedLocale)}
                    aria-pressed={active}
                    title={LOCALE_NAMES[code]?.name ?? code}
                    className={`mkt-footer-locale font-brand rounded-full px-3 py-1 text-[13px] ${active ? "is-active" : ""}`}
                  >
                    {LOCALE_NAMES[code]?.nativeName ?? code}
                  </button>
                );
              })}
            </div>
          </div>

          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <p
                className="font-brand mb-4 flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.08em]"
                style={{ color: "var(--foreground)" }}
              >
                <span
                  aria-hidden
                  className="inline-block h-1.5 w-1.5 rounded-full"
                  style={{ background: column.accent }}
                />
                {column.title}
              </p>
              <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <FooterLinkItem {...link} />
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div
          className="flex flex-col gap-3 border-t pt-7 text-[13px] sm:flex-row sm:items-center sm:justify-between"
          style={{ borderTopColor: "var(--border)", color: "var(--subtle-foreground)" }}
        >
          <p className="m-0">
            &copy; {new Date().getFullYear()} Sabuji. {t("rights")}
          </p>
          <p className="m-0 font-brand">sabujipro.com · app.sabujipro.com</p>
        </div>
      </div>
    </footer>
  );
}
