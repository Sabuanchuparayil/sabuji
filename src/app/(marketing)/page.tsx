import { getMarketingCmsContent } from "@/lib/cms/marketing.server";
import { MarketingHomePage } from "@/components/marketing/MarketingHomePage";

export default async function HomePage() {
  const cms = await getMarketingCmsContent();
  return <MarketingHomePage content={cms.homepage} />;
}
