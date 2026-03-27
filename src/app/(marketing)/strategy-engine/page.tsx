import type { Metadata } from "next";
import { getMarketingCmsContent } from "@/lib/cms/marketing.server";
import { MarketingStubPage } from "@/components/marketing/MarketingStubPage";

export const metadata: Metadata = {
  title: "Strategy Engine",
};

export default async function StrategyEnginePage() {
  const cms = await getMarketingCmsContent();
  const page = cms.pages["strategy-engine"];
  return <MarketingStubPage eyebrow={page.eyebrow} heading={page.heading} description={page.description} />;
}
