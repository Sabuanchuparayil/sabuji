import Link from "next/link";
import { BUSINESS_TRIAL_DAYS } from "@/lib/business-product";

const CHOICES = [
  {
    id: "agency",
    eyebrow: "Sabuji for agencies",
    title: "I run marketing for clients",
    desc: "A workspace for every client brand, with approvals, client reporting and white-label on Enterprise.",
    points: ["Client workspaces", "Shared AI credits", "Free Launch plan"],
    href: "/pricing",
    cta: "See agency plans",
  },
  {
    id: "business",
    eyebrow: "Sabuji Social OS",
    title: "I market my own business",
    desc: "Plan and write your posts, find new customers and answer messages, all in one app.",
    points: ["Posts, leads and inbox", "Regional pricing", `${BUSINESS_TRIAL_DAYS}-day free trial, no card`],
    href: "/business",
    cta: "See the business product",
  },
] as const;

export function AudienceChooser() {
  return (
    <section id="choose" aria-labelledby="choose-heading" style={{ padding: "56px 0", background: "var(--background)" }}>
      <div className="mkt-container">
        <h2
          id="choose-heading"
          className="text-center"
          style={{ fontFamily: "var(--font-display)", fontSize: "clamp(26px, 3vw, 36px)", fontWeight: 800, letterSpacing: "-1px", color: "var(--foreground)" }}
        >
          Which Sabuji is for you?
        </h2>
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
          {CHOICES.map((choice) => (
            <Link
              key={choice.id}
              href={choice.href}
              className="group block rounded-2xl p-7 no-underline transition-all duration-200 hover:-translate-y-0.5"
              style={{ border: "1px solid var(--border)", background: "var(--background-card)" }}
            >
              <p className="text-[12px] font-semibold uppercase tracking-[0.12em]" style={{ color: "var(--primary)" }}>
                {choice.eyebrow}
              </p>
              <p className="mt-2 text-[22px] font-bold" style={{ color: "var(--foreground)", fontFamily: "var(--font-display)" }}>
                {choice.title}
              </p>
              <p className="mt-2 text-[15px] leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
                {choice.desc}
              </p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {choice.points.map((point) => (
                  <li
                    key={point}
                    className="rounded-full px-3 py-1 text-[12px]"
                    style={{ border: "1px solid var(--border)", color: "var(--muted-foreground)" }}
                  >
                    {point}
                  </li>
                ))}
              </ul>
              <span className="mt-5 inline-block text-[14px] font-semibold" style={{ color: "var(--primary)" }}>
                {choice.cta} →
              </span>
            </Link>
          ))}
        </div>
        <p className="mt-6 text-center text-[14px]" style={{ color: "var(--muted-foreground)" }}>
          Not sure?{" "}
          <Link href="/compare" className="font-medium no-underline" style={{ color: "var(--primary)" }}>
            Compare both and answer three quick questions →
          </Link>
        </p>
      </div>
    </section>
  );
}
