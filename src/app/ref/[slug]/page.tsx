"use client";

import { useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { gtagEvent } from "@/lib/analytics/gtag";
import { launchOfferSignupUrl } from "@/lib/launch-offer";

/** Client-side referral redirect with GA4 attribution event. */
export default function ReferralRedirectPage() {
  const router = useRouter();
  const params = useParams();
  const slug = typeof params.slug === "string" ? params.slug : "";

  useEffect(() => {
    if (!slug) {
      router.replace("/auth/signup");
      return;
    }
    gtagEvent("referral_link_click", { referrer_slug: slug });
    router.replace(launchOfferSignupUrl({ ref: slug }));
  }, [slug, router]);

  return (
    <div className="min-h-[40vh] flex items-center justify-center text-slate-500">
      Redirecting…
    </div>
  );
}
