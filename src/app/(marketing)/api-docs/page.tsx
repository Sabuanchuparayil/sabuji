import type { Metadata } from "next";
import { getMarketingCmsContent } from "@/lib/cms/marketing.server";
import { MarketingStubPage } from "@/components/marketing/MarketingStubPage";

export const metadata: Metadata = {
  title: "API Documentation",
};

export default async function ApiDocsPage() {
  const cms = await getMarketingCmsContent();
  const page = cms.pages["api-docs"];
  return <MarketingStubPage eyebrow={page.eyebrow} heading={page.heading} description={page.description} />;
}
