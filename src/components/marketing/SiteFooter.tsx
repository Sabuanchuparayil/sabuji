import Link from "next/link";
import { SabujiLogo } from "@/components/ui/SabujiLogo";

const FOOTER_LINKS = {
  Product: [
    { label: "Pulse Check", href: "/pulse-check" },
    { label: "Strategy Engine", href: "/strategy-engine" },
    { label: "Content Studio", href: "/content-studio" },
    { label: "Marketplace", href: "/marketplace" },
    { label: "Analytics", href: "/analytics" },
    { label: "Pricing", href: "/pricing" },
  ],
  Solutions: [
    { label: "For Agencies", href: "/partner-programme" },
    { label: "For SMEs & Retailers", href: "#" },
    { label: "For Enterprise", href: "#" },
    { label: "For D2C Brands", href: "#" },
    { label: "For Marketplaces", href: "#" },
  ],
  Company: [
    { label: "About Futureglob", href: "/about" },
    { label: "Partner programme", href: "/partner-programme" },
    { label: "API docs", href: "/api-docs" },
    { label: "Sign in", href: "/auth/login" },
  ],
} as const;

const LANGUAGES = [
  { code: "EN", label: "English" },
  { code: "عربي", label: "Arabic" },
  { code: "हिंदी", label: "Hindi" },
  { code: "اردو", label: "Urdu" },
  { code: "বাংলা", label: "Bengali" },
] as const;

export function SiteFooter() {
  return (
    <footer
      style={{
        background: "var(--background-secondary)",
        borderTop: "1px solid var(--border)",
        padding: "56px 0 30px",
      }}
    >
      <div className="mkt-container">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-9 mb-11">
          <div>
            <Link
              href="/"
              className="flex items-center gap-2.5 no-underline mb-2.5"
            >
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
              Every market has a pulse. Sabuji knows it.
            </p>
            <div className="flex gap-3.5">
              {LANGUAGES.map(({ code, label }) => (
                <button
                  key={code}
                  aria-label={`Switch to ${label}`}
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--subtle-foreground)",
                    fontSize: "13px",
                    cursor: "pointer",
                    fontFamily: "var(--font-body)",
                    padding: 0,
                    transition: "color .2s",
                  }}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>

          {Object.entries(FOOTER_LINKS).map(([title, links]) => (
            <div key={title}>
              <div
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
                {links.map(({ label, href }) => (
                  <Link
                    key={label}
                    href={href}
                    style={{
                      fontSize: "14px",
                      color: "var(--subtle-foreground)",
                      textDecoration: "none",
                      transition: "color .2s",
                    }}
                    className="hover:!text-[var(--muted-foreground)]"
                  >
                    {label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between pt-6 border-t border-[var(--border)] text-[13px] text-[var(--subtle-foreground)] gap-4">
          <span>© 2026 Futureglob · All rights reserved</span>
          <div className="flex gap-4">
            {["Privacy", "Terms"].map((item) => (
              <Link
                key={item}
                href="#"
                style={{
                  color: "var(--subtle-foreground)",
                  textDecoration: "none",
                  fontSize: "13px",
                }}
              >
                {item}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
