import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Free Digital Pulse Check",
  description:
    "Scan any website in 30 seconds and get a Presence Score (0-100) with SEO, social coverage, and brand completeness breakdown — no signup required.",
};

export default function PulseScanLayout({ children }: { children: React.ReactNode }) {
  return children;
}
