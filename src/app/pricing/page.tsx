import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { PricingContent } from "./PricingContent";
import { getServerBranding } from "@/lib/server-branding";

export async function generateMetadata(): Promise<Metadata> {
  const b = await getServerBranding();
  return {
    title: `Plans & Pricing — ${b.name}`,
    description: `Plans and pricing for ${b.name}. Self-service subscriptions, no long-term contracts.`,
  };
}

export default async function PricingPage() {
  const brand = await getServerBranding();
  const logoSrc = brand.logoUrl?.trim() || "/sabuji-icon.svg";

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50">
      <header className="border-b border-slate-200/80 bg-white/70 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/" prefetch={false} className="flex items-center gap-2.5">
            <img src={logoSrc} alt={brand.name} className="h-9 w-9 rounded-xl shadow-sm object-contain" />
            <span className="text-xl font-extrabold bg-gradient-to-r from-indigo-700 to-violet-600 bg-clip-text text-transparent font-brand">
              {brand.name}
            </span>
          </Link>
          <nav className="flex items-center gap-6 text-sm text-slate-600 font-medium">
            <Link href="/#pulse-check" prefetch={false} className="hover:text-slate-900 transition-colors">How It Works</Link>
            <Link href="/#features" prefetch={false} className="hover:text-slate-900 transition-colors">Features</Link>
            <Link href="/auth/login" className="hover:text-slate-900 transition-colors">Sign in</Link>
            <Link href="/auth/signup" className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 transition-colors shadow-sm">
              Start free
            </Link>
          </nav>
        </div>
      </header>

      <section className="max-w-5xl mx-auto px-6 py-16">
        <div className="text-center mb-12">
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Plans &amp; Pricing</h1>
          <p className="text-slate-600">
            Choose the plan that fits your growth. Self-service subscriptions, no long-term contracts.
          </p>
        </div>
        <Suspense fallback={<div className="text-center py-16 text-slate-500">Loading plans…</div>}>
          <PricingContent />
        </Suspense>
      </section>

      <footer className="border-t border-slate-200/80 bg-slate-50 py-6">
        <div className="max-w-5xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <Link href="/" prefetch={false} className="flex items-center gap-2">
            <img src={logoSrc} alt={brand.name} className="h-6 w-6 rounded-lg opacity-70 object-contain" />
            <span className="text-sm font-bold text-slate-400 font-brand">{brand.name}</span>
          </Link>
          <div className="flex items-center gap-6 text-sm text-slate-400">
            <Link href="/#features" prefetch={false} className="hover:text-slate-600 transition-colors">Features</Link>
            <Link href="/portal/login" className="hover:text-slate-600 transition-colors">Brand Portal</Link>
            <span>&copy; {new Date().getFullYear()} {brand.name}</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
