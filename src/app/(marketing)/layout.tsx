import type { Metadata } from "next";
import { SiteNav } from "@/components/marketing/SiteNav";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { PulseChatbot } from "@/components/marketing/PulseChatbot";
import { MarketingThemeProvider } from "@/components/ui/MarketingThemeProvider";
import "./marketing.css";

export const metadata: Metadata = {
  title: {
    default: "Sabuji — The intelligent Growth OS for Modern Brands",
    template: "%s — Sabuji",
  },
  description:
    "Every market has a pulse. Sabuji knows it. AI-powered growth intelligence for modern brands — strategy, content, campaigns, and analytics.",
};

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <MarketingThemeProvider defaultTheme="dark" storageKey="sabuji-theme">
      <div className="marketing-theme" suppressHydrationWarning>
        <SiteNav />
        <main>{children}</main>
        <SiteFooter />
        <PulseChatbot />
      </div>
    </MarketingThemeProvider>
  );
}
