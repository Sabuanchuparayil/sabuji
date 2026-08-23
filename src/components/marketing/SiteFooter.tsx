"use client";

import Link from "next/link";
import { SabujiLogo } from "@/components/ui/SabujiLogo";
import { useLocale } from "@/components/providers/LocaleProvider";
import { LOCALE_NAMES, type SupportedLocale, SUPPORTED_LOCALES } from "@/lib/i18n";
import { supportMailtoHref } from "@/lib/support-mailto";

export function SiteFooter() {
  const { locale, setLocale, t } = useLocale();
  const footerLinks = {
    [t("product")]: [
      { label: t("navHowItWorks"), href: "/#pulse" },
      { label: t("navFeatures"), href: "/#features" },
      { label: t("navPricing"), href: "/pricing" },
      { label: t("navPulse"), href: "/pulse-scan" },
      { label: t("navRegions"), href: "/#regions" },
    ],
    [t("company")]: [
      { label: t("signIn"), href: "/auth/login" },
      { label: t("startFree"), href: "/auth/signup" },
      { label: t("support"), href: supportMailtoHref() },
    ],
  } as const;

  return (
    <footer
      style={{
        background: "var(--background-secondary)",
        borderTop: "1px solid var(--border)",
        padding: "56px 0 30px",
      }}
    >
      <div className="mkt-container">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-9 mb-11">
          <div>
            <Link href="/" className="flex items-center gap-2.5 no-underline mb-2.5">
              <SabujiLogo size={26} id="ft" withHalo={false} />
              <span
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: "19px",
                  fontWeight: 700,
                  color: "var(--foreground)",
                }}
              >
                Sabuji
              </span>
            </Link>
            <p
              style={{
                fontSize: "14px",
                color: "var(--subtle-foreground)",
                lineHeight: 1.6,
                marginBottom: "18px",
              }}
            >
              {t("tagline")}
            </p>
            <div
              className="flex flex-wrap gap-2 gap-y-3.5 items-center"
              role="group"
              aria-label="Language"
            >
              {SUPPORTED_LOCALES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLocale(code as SupportedLocale)}
                  aria-pressed={locale === code}
                  title={LOCALE_NAMES[code]?.name ?? code}
                  style={{
                    background:
                      locale === code ? "var(--primary-soft, rgba(108,71,255,0.14))" : "none",
                    border: locale === code ? "1px solid var(--border-focus)" : "1px solid transparent",
                    borderRadius: "999px",
                    color: locale === code ? "var(--foreground)" : "var(--subtle-foreground)",
                    fontSize: "13px",
                    cursor: "pointer",
                    fontFamily: "var(--font-body)",
                    padding: "4px 10px",
                    transition: "color .2s, background .2s, border-color .2s",
                  }}
                >
                  {LOCALE_NAMES[code]?.nativeName ?? code}
                </button>
              ))}
            </div>
          </div>

          {Object.entries(footerLinks).map(([title, links]) => (
            <div key={title}>
              <div
                className="font-brand"
                style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "var(--muted-foreground)",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  marginBottom: "14px",
                }}
              >
                {title}
              </div>
              <div className="flex flex-col gap-2.5">
                {links.map(({ label, href }) => {
                  const isAnchor = href.startsWith("/#");
                  const isMailto = href.startsWith("mailto:");
                  const Tag = isAnchor || isMailto ? "a" : Link;
                  return (
                    <Tag
                      key={label}
                      href={href}
                      style={{
                        fontSize: "14px",
                        color: "var(--subtle-foreground)",
                        textDecoration: "none",
                        transition: "color .2s",
                      }}
                      className="font-brand hover:!text-[var(--muted-foreground)]"
                    >
                      {label}
                    </Tag>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div
          className="pt-8 border-t flex flex-col sm:flex-row sm:justify-between gap-4"
          style={{ borderTopColor: "var(--border)", color: "var(--muted-foreground)", fontSize: "13px" }}
        >
          <p>&copy; {new Date().getFullYear()} Sabuji. {t("rights")}</p>
          <div className="flex gap-4">
            <Link href="/privacy" className="no-underline font-brand hover:text-[var(--foreground)]">
              {t("privacy")}
            </Link>
            <Link href="/terms" className="no-underline font-brand hover:text-[var(--foreground)]">
              {t("terms")}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
