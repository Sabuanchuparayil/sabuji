import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";

export const metadata: Metadata = {
  title: "Free Pulse Check",
  description:
    "Scan any website URL in seconds and get your digital presence score, strengths, and gaps across SEO, social, and brand completeness.",
  alternates: { canonical: `${CANONICAL_SITE_ORIGIN}/pulse-scan` },
  openGraph: {
    title: "Free Pulse Check — Sabuji",
    description:
      "AI-powered Presence Score (0–100). See how well your digital footprint stacks up versus competitors.",
    url: `${CANONICAL_SITE_ORIGIN}/pulse-scan`,
  },
};

export default function PulseScanLayout({ children }: { children: ReactNode }) {
  return children;
}
