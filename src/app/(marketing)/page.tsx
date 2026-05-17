import type { Metadata } from "next";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";
import { getMarketingCmsContent } from "@/lib/cms/marketing.server";
import { MarketingHomePage } from "@/components/marketing/MarketingHomePage";

export const metadata: Metadata = {
  alternates: { canonical: CANONICAL_SITE_ORIGIN },
  openGraph: { url: CANONICAL_SITE_ORIGIN },
};

/** Always merge CMS file + defaults at request time so admin/API updates are not stuck behind static cache. */
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cms = await getMarketingCmsContent();
  return <MarketingHomePage content={cms.homepage} />;
}
