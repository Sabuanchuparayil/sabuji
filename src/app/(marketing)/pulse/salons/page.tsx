import type { Metadata } from "next";
import { INDUSTRY_PULSE_CONFIGS } from "@/lib/industry-pulse-configs";
import { IndustryPulseLanding } from "@/components/marketing/IndustryPulseLanding";

const config = INDUSTRY_PULSE_CONFIGS.salons;

export const metadata: Metadata = {
  title: config.seoTitle,
  description: config.seoDescription,
  openGraph: { title: config.seoTitle, description: config.seoDescription },
};

export default function PulseSalonsPage() {
  return <IndustryPulseLanding config={config} />;
}
