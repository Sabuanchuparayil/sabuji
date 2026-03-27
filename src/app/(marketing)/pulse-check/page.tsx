import type { Metadata } from "next";
import { getMarketingCmsContent } from "@/lib/cms/marketing.server";
import { MarketingStubPage } from "@/components/marketing/MarketingStubPage";

export const metadata: Metadata = {
  title: "Pulse Check",
};

export default async function PulseCheckPage() {
  const cms = await getMarketingCmsContent();
  const page = cms.pages["pulse-check"];
  return <MarketingStubPage eyebrow={page.eyebrow} heading={page.heading} description={page.description} />;
}
