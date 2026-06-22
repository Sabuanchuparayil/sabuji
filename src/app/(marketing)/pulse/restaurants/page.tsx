import type { Metadata } from "next";
import { INDUSTRY_PULSE_CONFIGS } from "@/lib/industry-pulse-configs";
import { IndustryPulseLanding } from "@/components/marketing/IndustryPulseLanding";

const config = INDUSTRY_PULSE_CONFIGS.restaurants;

export const metadata: Metadata = {
  title: config.seoTitle,
  description: config.seoDescription,
  openGraph: { title: config.seoTitle, description: config.seoDescription },
};

export default function PulseRestaurantsPage() {
  return <IndustryPulseLanding config={config} />;
}
