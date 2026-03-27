import type { Metadata } from "next";
import { getMarketingCmsContent } from "@/lib/cms/marketing.server";
import { MarketingStubPage } from "@/components/marketing/MarketingStubPage";

export const metadata: Metadata = {
  title: "Content Studio",
};

export default async function ContentStudioPage() {
  const cms = await getMarketingCmsContent();
  const page = cms.pages["content-studio"];
  return <MarketingStubPage eyebrow={page.eyebrow} heading={page.heading} description={page.description} />;
}
