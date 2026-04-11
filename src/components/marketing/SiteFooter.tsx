import Link from "next/link";
import { SabujiLogo } from "@/components/ui/SabujiLogo";

const FOOTER_LINKS = {
  Product: [
    { label: "How It Works", href: "/#pulse" },
    { label: "Features", href: "/#features" },
    { label: "Pricing", href: "/#pricing" },
    { label: "Free Pulse Check", href: "/pulse-scan" },
    { label: "Regions", href: "/#regions" },
  ],
  Company: [
    { label: "Sign in", href: "/auth/login" },
    { label: "Start free", href: "/auth/signup" },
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-9 mb-11">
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
                  const Tag = isAnchor ? "a" : Link;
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

        {/* z-[995] above Pulse chatbot / float CTAs (z-990–991), below SiteNav (z-999) so Privacy/Terms stay clickable */}
        <div className="relative z-[995] flex flex-col sm:flex-row items-center justify-between pt-6 border-t border-[var(--border)] text-[13px] text-[var(--subtle-foreground)] gap-4 bg-[var(--background-secondary)]">
          <span>© {new Date().getFullYear()} Sabuji · All rights reserved</span>
          <div className="flex gap-4">
            {[
              { label: "Privacy", href: "/privacy" },
              { label: "Terms", href: "/terms" },
              { label: "Data deletion", href: "/data-deletion" },
            ].map((item) => (
              <Link
                key={item.label}
                href={item.href}
                style={{
                  color: "var(--subtle-foreground)",
                  textDecoration: "none",
                  fontSize: "13px",
                }}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
