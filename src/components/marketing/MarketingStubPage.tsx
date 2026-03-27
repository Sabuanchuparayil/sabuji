"use client";

export function MarketingStubPage({
  eyebrow,
  heading,
  description,
}: {
  eyebrow: string;
  heading: string;
  description: string;
}) {
  return (
    <section
      style={{
        minHeight: "100vh",
        paddingTop: 120,
        paddingBottom: 80,
        background: "var(--background)",
      }}
    >
      <div className="mkt-container" style={{ textAlign: "center" }}>
        <div
          className="inline-flex items-center gap-2 mb-5"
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
          {eyebrow}
        </div>
        <h1
          style={{
            fontFamily: "var(--font-display)",
            fontSize: "clamp(34px, 5vw, 54px)",
            fontWeight: 800,
            letterSpacing: "-1.5px",
            color: "var(--foreground)",
            lineHeight: 1.1,
            marginBottom: 20,
          }}
        >
          {heading}
        </h1>
        <p
          style={{
            fontSize: 17,
            color: "var(--muted-foreground)",
            maxWidth: 540,
            margin: "0 auto",
          }}
        >
          {description}
        </p>
      </div>
    </section>
  );
}
