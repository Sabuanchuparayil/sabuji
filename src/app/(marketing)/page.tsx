import { getMarketingCmsContent } from "@/lib/cms/marketing.server";
import { MarketingHomePage } from "@/components/marketing/MarketingHomePage";

/** Always merge CMS file + defaults at request time so admin/API updates are not stuck behind static cache. */
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cms = await getMarketingCmsContent();
  return <MarketingHomePage content={cms.homepage} />;
}
