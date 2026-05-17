import type { Metadata } from "next";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Sabuji collects, uses, and protects your data. Read our privacy policy covering account data, connected platforms, analytics, and your rights.",
  alternates: { canonical: `${CANONICAL_SITE_ORIGIN}/privacy` },
  openGraph: { url: `${CANONICAL_SITE_ORIGIN}/privacy` },
};

export default function PrivacyPage() {
  return (
    <div className="mkt-container" style={{ paddingTop: 100, paddingBottom: 60 }}>
      <h1 style={{ fontSize: 32, fontWeight: 700, marginBottom: 24, color: "var(--foreground)" }}>
        Privacy Policy
      </h1>
      <div style={{ maxWidth: 720, lineHeight: 1.8, color: "var(--muted-foreground)", fontSize: 15 }}>
        <p style={{ marginBottom: 16 }}>
          <strong>Last updated:</strong> April 2026
        </p>

        <h2 style={{ fontSize: 20, fontWeight: 600, color: "var(--foreground)", marginTop: 32, marginBottom: 12 }}>
          1. Information We Collect
        </h2>
        <p style={{ marginBottom: 16 }}>
          We collect information you provide when creating an account (name, email, business details),
          data from social media platforms you connect, and standard analytics data (page views, device info).
        </p>

        <h2 style={{ fontSize: 20, fontWeight: 600, color: "var(--foreground)", marginTop: 32, marginBottom: 12 }}>
          2. How We Use Your Information
        </h2>
        <p style={{ marginBottom: 16 }}>
          Your data is used to provide digital presence analytics, generate content strategies,
          benchmark your brand against industry standards, and improve our services.
        </p>

        <h2 style={{ fontSize: 20, fontWeight: 600, color: "var(--foreground)", marginTop: 32, marginBottom: 12 }}>
          3. Data Sharing
        </h2>
        <p style={{ marginBottom: 16 }}>
          We do not sell your personal data. We may share anonymized, aggregated benchmark data.
          Third-party integrations (social platforms, AI providers) receive only the data necessary
          for their function.
        </p>

        <h2 style={{ fontSize: 20, fontWeight: 600, color: "var(--foreground)", marginTop: 32, marginBottom: 12 }}>
          4. Data Security
        </h2>
        <p style={{ marginBottom: 16 }}>
          We use industry-standard encryption, secure infrastructure, and access controls to protect
          your data. API keys are encrypted at rest.
        </p>

        <h2 style={{ fontSize: 20, fontWeight: 600, color: "var(--foreground)", marginTop: 32, marginBottom: 12 }}>
          5. Your Rights
        </h2>
        <p style={{ marginBottom: 16 }}>
          You may export or delete your data at any time from your Settings page. Contact us at
          privacy@sabujipro.com for any data-related requests.
        </p>

        <h2 style={{ fontSize: 20, fontWeight: 600, color: "var(--foreground)", marginTop: 32, marginBottom: 12 }}>
          6. Contact
        </h2>
        <p>
          For privacy questions, contact us at <strong>privacy@sabujipro.com</strong>.
        </p>
      </div>
    </div>
  );
}
