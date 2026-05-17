import type { Metadata } from "next";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Sabuji terms of service — usage rights, acceptable use, intellectual property, and liability for the AI-powered digital presence platform.",
  alternates: { canonical: `${CANONICAL_SITE_ORIGIN}/terms` },
  openGraph: { url: `${CANONICAL_SITE_ORIGIN}/terms` },
};

export default function TermsPage() {
  return (
    <div className="mkt-container" style={{ paddingTop: 100, paddingBottom: 60 }}>
      <h1 style={{ fontSize: 32, fontWeight: 700, marginBottom: 24, color: "var(--foreground)" }}>
        Terms of Service
      </h1>
      <div style={{ maxWidth: 720, lineHeight: 1.8, color: "var(--muted-foreground)", fontSize: 15 }}>
        <p style={{ marginBottom: 16 }}>
          <strong>Last updated:</strong> April 2026
        </p>

        <h2 style={{ fontSize: 20, fontWeight: 600, color: "var(--foreground)", marginTop: 32, marginBottom: 12 }}>
          1. Acceptance
        </h2>
        <p style={{ marginBottom: 16 }}>
          By accessing and using Sabuji, you agree to these Terms of Service and our Privacy Policy.
          If you do not agree, please do not use our services.
        </p>

        <h2 style={{ fontSize: 20, fontWeight: 600, color: "var(--foreground)", marginTop: 32, marginBottom: 12 }}>
          2. Services
        </h2>
        <p style={{ marginBottom: 16 }}>
          Sabuji provides digital presence analysis, social media management tools, content strategy
          generation, and competitive intelligence for businesses and agencies.
        </p>

        <h2 style={{ fontSize: 20, fontWeight: 600, color: "var(--foreground)", marginTop: 32, marginBottom: 12 }}>
          3. Account Responsibilities
        </h2>
        <p style={{ marginBottom: 16 }}>
          You are responsible for maintaining the confidentiality of your credentials and for all
          activities under your account. Notify us immediately of any unauthorized use.
        </p>

        <h2 style={{ fontSize: 20, fontWeight: 600, color: "var(--foreground)", marginTop: 32, marginBottom: 12 }}>
          4. Acceptable Use
        </h2>
        <p style={{ marginBottom: 16 }}>
          You agree not to misuse our services, including but not limited to: scraping, unauthorized
          access, distributing malware, or violating any applicable laws.
        </p>

        <h2 style={{ fontSize: 20, fontWeight: 600, color: "var(--foreground)", marginTop: 32, marginBottom: 12 }}>
          5. Intellectual Property
        </h2>
        <p style={{ marginBottom: 16 }}>
          Content you create using our tools remains yours. Our platform, branding, and technology
          remain the property of Sabuji.
        </p>

        <h2 style={{ fontSize: 20, fontWeight: 600, color: "var(--foreground)", marginTop: 32, marginBottom: 12 }}>
          6. Limitation of Liability
        </h2>
        <p style={{ marginBottom: 16 }}>
          Our services are provided &quot;as is.&quot; We are not liable for any indirect, incidental,
          or consequential damages arising from your use of the platform.
        </p>

        <h2 style={{ fontSize: 20, fontWeight: 600, color: "var(--foreground)", marginTop: 32, marginBottom: 12 }}>
          7. Contact
        </h2>
        <p>
          For questions about these terms, contact us at <strong>legal@sabujipro.com</strong>.
        </p>
      </div>
    </div>
  );
}
