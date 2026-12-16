import Link from "next/link";

type Audience = "agency" | "business";

const OPTIONS: { id: Audience; label: string; href: string }[] = [
  { id: "agency", label: "For my clients", href: "/pricing" },
  { id: "business", label: "For my own business", href: "/business/pricing" },
];

/** Pricing toggle between the two products; each side is its own page so both stay indexable. */
export function AudienceSwitch({ active }: { active: Audience }) {
  return (
    <nav aria-label="Choose pricing" className="flex justify-center mb-10">
      <div
        className="inline-flex rounded-full p-1"
        style={{ border: "1px solid var(--border)", background: "var(--background-card)" }}
      >
        {OPTIONS.map((option) => {
          const isActive = option.id === active;
          return (
            <Link
              key={option.id}
              href={option.href}
              aria-current={isActive ? "page" : undefined}
              className="font-brand rounded-full px-5 py-2 text-[13px] font-semibold no-underline transition-colors"
              style={
                isActive
                  ? { background: "var(--primary)", color: "#fff" }
                  : { color: "var(--muted-foreground)" }
              }
            >
              {option.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
