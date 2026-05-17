import Link from "next/link";

import type { Metadata } from "next";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";

export const metadata: Metadata = {
  title: "User data deletion — Sabuji",
  description:
    "How to delete your Sabuji account and data. Use this URL for Meta (Facebook) app Data Deletion Instructions.",
  alternates: { canonical: `${CANONICAL_SITE_ORIGIN}/data-deletion` },
  openGraph: { url: `${CANONICAL_SITE_ORIGIN}/data-deletion` },
};

/**
 * Public page required by Meta Developer settings: **User data deletion** → *Data deletion instructions URL*.
 * Use: `${CANONICAL_SITE_ORIGIN}/data-deletion`
 */
export default function DataDeletionPage() {
  return (
    <div className="mkt-container" style={{ paddingTop: 100, paddingBottom: 60 }}>
      <h1 style={{ fontSize: 32, fontWeight: 700, marginBottom: 24, color: "var(--foreground)" }}>
        User data deletion
      </h1>
      <div style={{ maxWidth: 720, lineHeight: 1.8, color: "var(--muted-foreground)", fontSize: 15 }}>
        <p style={{ marginBottom: 16 }}>
          If you signed in to Sabuji with Facebook, Google, or email, you can remove the data we hold about you by
          deleting your Sabuji account. This page describes how, including for Meta app review and user support.
        </p>

        <h2 style={{ fontSize: 20, fontWeight: 600, color: "var(--foreground)", marginTop: 32, marginBottom: 12 }}>
          1. Delete your account while signed in (recommended)
        </h2>
        <ol style={{ marginBottom: 16, paddingLeft: 20, listStyleType: "decimal" }}>
          <li style={{ marginBottom: 8 }}>
            Sign in at{" "}
            <Link href="/auth/login" className="text-sky-400 underline">
              {CANONICAL_SITE_ORIGIN}/auth/login
            </Link>
            .
          </li>
          <li style={{ marginBottom: 8 }}>
            Open{" "}
            <Link href="/dashboard/settings" className="text-sky-400 underline">
              Settings
            </Link>{" "}
            from your dashboard.
          </li>
          <li style={{ marginBottom: 8 }}>
            Under <strong>Delete account</strong>, follow the steps (confirm with your password). This permanently deletes
            your account and associated data in line with our{" "}
            <Link href="/privacy" className="text-sky-400 underline">
              Privacy Policy
            </Link>
            .
          </li>
        </ol>

        <h2 style={{ fontSize: 20, fontWeight: 600, color: "var(--foreground)", marginTop: 32, marginBottom: 12 }}>
          2. Cannot sign in?
        </h2>
        <p style={{ marginBottom: 16 }}>
          Email{" "}
          <a href="mailto:privacy@sabujipro.com" className="text-sky-400 underline">
            privacy@sabujipro.com
          </a>{" "}
          from the email address associated with your account. Include “Data deletion request” in the subject and, if
          possible, the email you used for Sabuji or Facebook. We will verify ownership and process your request within a
          reasonable time.
        </p>

        <h2 style={{ fontSize: 20, fontWeight: 600, color: "var(--foreground)", marginTop: 32, marginBottom: 12 }}>
          3. Meta (Facebook) apps
        </h2>
        <p style={{ marginBottom: 16 }}>
          For Meta Developer Console, use this page as your <strong>Data deletion instructions URL</strong>:
        </p>
        <p
          style={{
            marginBottom: 16,
            padding: "12px 14px",
            borderRadius: 8,
            background: "var(--background-tertiary)",
            border: "1px solid var(--border)",
            fontFamily: "var(--font-mono)",
            fontSize: 13,
            wordBreak: "break-all",
            color: "var(--foreground)",
          }}
        >
          {CANONICAL_SITE_ORIGIN}/data-deletion
        </p>
        <p style={{ marginBottom: 16 }}>
          Deleting your Sabuji account removes our copy of profile and usage data tied to that login. Disconnecting
          Facebook inside Meta’s settings does not delete data already stored in Sabuji; use the steps above.
        </p>
      </div>
    </div>
  );
}
