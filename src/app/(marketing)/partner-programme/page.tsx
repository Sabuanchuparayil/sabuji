import type { Metadata } from "next";
import { getMarketingCmsContent } from "@/lib/cms/marketing.server";
import { MarketingStubPage } from "@/components/marketing/MarketingStubPage";

export const metadata: Metadata = {
  title: "Partner Programme",
};

export default async function PartnerProgrammePage() {
  const cms = await getMarketingCmsContent();
  const page = cms.pages["partner-programme"];
  return <MarketingStubPage eyebrow={page.eyebrow} heading={page.heading} description={page.description} />;
}
