import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";

/** SEO + sharing for redirect entry point */
export const metadata: Metadata = {
  title: "Sign in redirect",
  alternates: { canonical: `${CANONICAL_SITE_ORIGIN}/signin` },
};

export default function SigninMarketingLayout({ children }: { children: ReactNode }) {
  return children;
}
