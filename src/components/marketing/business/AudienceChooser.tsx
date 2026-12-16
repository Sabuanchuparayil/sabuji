import Link from "next/link";

export function AudienceChooser() {
  return (
    <section id="choose" aria-labelledby="choose-heading" className="scroll-mt-24" style={{ padding: "56px 0", background: "var(--background)" }}>
      <div className="mkt-container">
        <h2
          id="choose-heading"
          className="text-center"
          style={{ fontFamily: "var(--font-display)", fontSize: "clamp(26px, 3vw, 36px)", fontWeight: 800, letterSpacing: "-1px", color: "var(--foreground)" }}
        >
          Do you manage other people&apos;s brands?
        </h2>
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
          <Link
            href="/pricing"
            className="group block rounded-2xl p-7 no-underline transition-all duration-200 hover:-translate-y-0.5"
            style={{ border: "1px solid var(--border)", background: "var(--background-card)" }}
          >
            <p className="text-[22px] font-bold" style={{ color: "var(--foreground)", fontFamily: "var(--font-display)" }}>
              Yes
            </p>
            <p className="mt-2 text-[15px] leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
              See agency plans for client workspaces, approvals, and shared credits.
            </p>
            <span className="mt-5 inline-block text-[14px] font-semibold" style={{ color: "var(--primary)" }}>
              See agency plans →
            </span>
          </Link>
          <Link
            href="/business"
            className="group block rounded-2xl p-7 no-underline transition-all duration-200 hover:-translate-y-0.5"
            style={{ border: "1px solid var(--border)", background: "var(--background-card)" }}
          >
            <p className="text-[22px] font-bold" style={{ color: "var(--foreground)", fontFamily: "var(--font-display)" }}>
              No
            </p>
            <p className="mt-2 text-[15px] leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
              See Sabuji Social OS for planning and writing posts for your own business.
            </p>
            <span className="mt-5 inline-block text-[14px] font-semibold" style={{ color: "var(--primary)" }}>
              See the business product →
            </span>
          </Link>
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
